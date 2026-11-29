import type { PoseFrame } from '../poseAnalysis/types';
import { createMultiPoseLandmarker, type MultiPoseLandmarker } from '../poseAnalysis/poseEstimator';
import { AnalysisCancelledError, seekTo, type SampledFrame } from './frameSampler';
import { captureFrameAt } from './frameCapture';
import { grabFrame, measurePersonColors } from './attire';
import { askPeopleBoxes, assignCropPoses, cropRectFor, poseFromCrop, type PersonBox } from './geminiPeople';

// Gemini 가 사람마다 박스를 주고 → 박스를 잘라 기기 내 포즈 모델이 한 명씩 관절을 찾는다.
// Gemini 를 못 쓰면(사용량 한도·네트워크·키 없음) 민감도를 높인 기기 내 다중 인물 감지로 대신하고,
// 그 사실과 이유를 그대로 보고한다 (조용히 섞지 않는다).

export type PeopleDetector = 'gemini' | 'local';

export interface PeopleSamplingReport {
  detector: PeopleDetector;
  /** Why Gemini was not used (only when detector === 'local'). */
  fallbackReason?: string;
  /** Frames where Gemini's boxes produced at least one pose. */
  geminiFrames: number;
  /** Frames that had to use the on-device multi-person pass. */
  localFrames: number;
}

/** Gemini frame width — enough for reliable person boxes, small enough to keep the request light. */
const GEMINI_FRAME_WIDTH = 640;
/** Longest side of the crop handed to the pose model. */
const CROP_MAX_SIDE = 512;

/** Runs the single-person pose model on one box of the CURRENT video frame; landmarks come back in full-frame coordinates. */
function poseInBox(video: HTMLVideoElement, landmarker: MultiPoseLandmarker, box: PersonBox, canvas: HTMLCanvasElement): PoseFrame | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const crop = cropRectFor(box);
  const sw = crop.w * vw;
  const sh = crop.h * vh;
  const scale = Math.min(CROP_MAX_SIDE / Math.max(sw, sh), 2);
  canvas.width = Math.max(1, Math.round(sw * scale));
  canvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, crop.x * vw, crop.y * vh, sw, sh, 0, 0, canvas.width, canvas.height);
  const pose = landmarker.detect(canvas)[0];
  return pose ? poseFromCrop(pose, crop) : null;
}

/** Poses for every box in the current frame (one per person at most, see assignCropPoses). */
export function posesFromBoxes(video: HTMLVideoElement, landmarker: MultiPoseLandmarker, boxes: PersonBox[], canvas = document.createElement('canvas')): (PoseFrame | null)[] {
  return assignCropPoses(
    boxes,
    boxes.map((b) => poseInBox(video, landmarker, b, canvas))
  );
}

/** One frame of people for the "분석할 사람 지정" step: Gemini boxes (+ the pose inside each) or the local fallback. */
export async function detectPeopleAt(
  video: HTMLVideoElement,
  t: number,
  numPoses: number
): Promise<{ boxes: PersonBox[]; poses: (PoseFrame | null)[]; detector: PeopleDetector; fallbackReason?: string }> {
  const image = await captureFrameAt(video, t, GEMINI_FRAME_WIDTH);
  const r = image ? await askPeopleBoxes([image]) : ({ ok: false, message: '영상 장면을 캡처하지 못했습니다.' } as const);
  await seekTo(video, t);
  if (r.ok && r.frames[0]?.length) {
    const single = await createMultiPoseLandmarker(1, { sensitive: true });
    try {
      return { boxes: r.frames[0], poses: posesFromBoxes(video, single, r.frames[0]), detector: 'gemini' };
    } finally {
      single.close();
    }
  }
  const multi = await createMultiPoseLandmarker(numPoses, { sensitive: true });
  try {
    const poses = multi.detect(video);
    return { boxes: [], poses, detector: 'local', fallbackReason: r.ok ? 'Gemini가 이 장면에서 사람을 찾지 못했습니다.' : r.message };
  } finally {
    multi.close();
  }
}

/**
 * Samples every timestamp: Gemini boxes for all frames (batched — one daily use), then the pose inside each box.
 * Frames where Gemini saw nobody, or every crop failed, use the on-device multi-person pass instead.
 */
export async function samplePeopleFromVideo(
  video: HTMLVideoElement,
  timestamps: number[],
  numPoses: number,
  onProgress?: (done: number, total: number) => void,
  options: { measureColors?: boolean; signal?: AbortSignal; detector?: PeopleDetector } = {}
): Promise<{ samples: SampledFrame[]; report: PeopleSamplingReport }> {
  const n = timestamps.length;
  const total = n * 2;
  const wasPlaying = !video.paused;
  video.pause();
  const checkAbort = () => {
    if (options.signal?.aborted) throw new AnalysisCancelledError();
  };

  let boxesPerFrame: PersonBox[][] | null = null;
  let fallbackReason: string | undefined;
  try {
    if (options.detector !== 'local') {
      const images = [];
      for (let i = 0; i < n; i++) {
        checkAbort();
        const img = await captureFrameAt(video, timestamps[i], GEMINI_FRAME_WIDTH);
        if (!img) break;
        images.push(img);
        onProgress?.(i + 1, total);
      }
      checkAbort();
      if (images.length === n) {
        const r = await askPeopleBoxes(images);
        if (r.ok) boxesPerFrame = r.frames;
        else fallbackReason = r.message;
      } else fallbackReason = '영상 장면을 캡처하지 못했습니다.';
    } else fallbackReason = '기기 내 감지를 선택했습니다.';

    const single = boxesPerFrame ? await createMultiPoseLandmarker(1, { sensitive: true }) : null;
    const multi = await createMultiPoseLandmarker(numPoses, { sensitive: true });
    const canvas = document.createElement('canvas');
    const samples: SampledFrame[] = [];
    let geminiFrames = 0;
    let localFrames = 0;
    try {
      for (let i = 0; i < n; i++) {
        checkAbort();
        await seekTo(video, timestamps[i]);
        let poses: PoseFrame[] = [];
        const boxes = boxesPerFrame?.[i] ?? [];
        if (single && boxes.length) poses = posesFromBoxes(video, single, boxes, canvas).filter((p): p is PoseFrame => !!p);
        if (poses.length) geminiFrames++;
        else {
          poses = multi.detect(video);
          localFrames++;
        }
        const img = options.measureColors && poses.length ? grabFrame(video) : null;
        samples.push({ timestampSec: timestamps[i], poses, ...(img ? { colors: poses.map((p) => measurePersonColors(img, p)) } : {}) });
        onProgress?.(n + i + 1, total);
      }
    } finally {
      single?.close();
      multi.close();
    }
    return { samples, report: { detector: boxesPerFrame ? 'gemini' : 'local', ...(boxesPerFrame ? {} : { fallbackReason }), geminiFrames, localFrames } };
  } finally {
    if (wasPlaying) void video.play();
  }
}
