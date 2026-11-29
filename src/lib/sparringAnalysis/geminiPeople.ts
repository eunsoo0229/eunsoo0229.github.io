import { askGeminiForJson } from '../fighterStyle/geminiJson';
import type { AiErrorCode, AiImagePart } from '../ai/types';
import type { PoseFrame, PoseLandmarkName } from '../poseAnalysis/types';
import { ALL_LANDMARK_NAMES } from '../poseAnalysis/landmarks';
import { centroidOf } from './personTracker';

// 사람 찾기를 Gemini 에 맡긴다 (사용자 선택: 스파링 분석은 로컬이 아니어도 됨).
// 기기 내 MediaPipe 다중 인물 감지는 두 선수가 붙어 있으면(클린치·그래플링) 거의 항상 1명만 찾는다.
// Gemini 는 각 프레임에서 사람마다 박스만 돌려주고, 관절 좌표는 그 박스를 잘라 낸 이미지에서
// 기기 내 포즈 모델이 한 명씩 찾는다 (top-down 방식) — Gemini 가 관절을 지어내지 않는다.

/** Normalized 0–1 box in full-frame coordinates. */
export interface PersonBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  /** Gemini's short visible description, e.g. "검은 상의·흰 하의" — display only. */
  desc?: string;
}

export type PeopleBoxesOutcome = { ok: true; frames: PersonBox[][] } | { ok: false; code: AiErrorCode | 'PARSE_ERROR' | 'NO_FRAMES'; message: string };

/** Frames per Gemini request — several requests in one analysis count as ONE daily use (provider.ts burst). */
export const PEOPLE_BATCH = 12;
const MAX_PEOPLE = 4;

interface RawPerson {
  box_2d: unknown;
  desc?: unknown;
}
interface RawFrame {
  frameIndex: unknown;
  people: unknown;
}

function isRawResponse(data: unknown): data is RawFrame[] {
  return Array.isArray(data) && data.every((d) => !!d && typeof d === 'object' && typeof (d as RawFrame).frameIndex === 'number' && Array.isArray((d as RawFrame).people));
}

/** Gemini's native box format: [ymin, xmin, ymax, xmax] on a 0–1000 grid → normalized box; null when malformed/degenerate. */
export function parseBox2d(raw: unknown, desc?: unknown): PersonBox | null {
  if (!Array.isArray(raw) || raw.length !== 4 || raw.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return null;
  const [y0, x0, y1, x1] = (raw as number[]).map((v) => Math.max(0, Math.min(1000, v)) / 1000);
  const box: PersonBox = { minX: Math.min(x0, x1), minY: Math.min(y0, y1), maxX: Math.max(x0, x1), maxY: Math.max(y0, y1) };
  if (box.maxX - box.minX < 0.02 || box.maxY - box.minY < 0.04) return null;
  if (typeof desc === 'string' && desc.trim()) box.desc = desc.trim().slice(0, 40);
  return box;
}

/** Turns a validated response into one box list per input frame (missing frames → empty list, never invented). */
export function framesFromResponse(data: RawFrame[], frameCount: number): PersonBox[][] {
  const frames: PersonBox[][] = Array.from({ length: frameCount }, () => []);
  for (const f of data) {
    const i = f.frameIndex as number;
    if (!Number.isInteger(i) || i < 0 || i >= frameCount) continue;
    const boxes = (f.people as RawPerson[])
      .map((p) => (p && typeof p === 'object' ? parseBox2d(p.box_2d, p.desc) : null))
      .filter((b): b is PersonBox => !!b);
    frames[i] = boxes.slice(0, MAX_PEOPLE);
  }
  return frames;
}

const SYSTEM = [
  '스파링(격투기) 영상에서 뽑은 정지 이미지들이 순서대로 주어진다(0번부터 시작하는 인덱스).',
  '각 이미지에서 실제로 운동 중인 선수(사람)를 모두 찾아 사람마다 몸 전체를 감싸는 박스를 준다.',
  '- 두 사람이 붙어 있거나(클린치, 그래플링, 깔려 있음) 일부가 가려져도 사람마다 따로 박스를 준다.',
  '- 관중·심판·화면 가장자리에 잘린 작은 사람·포스터·거울에 비친 모습은 제외한다.',
  '- box_2d 는 [ymin, xmin, ymax, xmax] 형식, 이미지 크기를 0~1000으로 정규화한 정수다.',
  '- desc 는 그 사람의 보이는 복장을 한국어로 아주 짧게(예: "검은 상의·흰 하의", "파란 도복") — 확실하지 않으면 빈 문자열.',
  '- 사람이 없으면 people 을 빈 배열로 둔다. 추측으로 사람을 만들지 않는다.',
  '반드시 받은 이미지 개수와 같은 길이의 배열로, frameIndex 순서대로 응답한다.',
  '출력 형식: [{"frameIndex": number, "people": [{"box_2d": [ymin, xmin, ymax, xmax], "desc": string}]}]',
].join('\n');

/** Asks Gemini (explicitly, regardless of 설정 > AI 엔진) for per-person boxes in each image. */
export async function askPeopleBoxes(images: AiImagePart[]): Promise<PeopleBoxesOutcome> {
  if (!images.length) return { ok: false, code: 'NO_FRAMES', message: '영상 장면을 캡처하지 못했습니다.' };
  const frames: PersonBox[][] = [];
  for (let start = 0; start < images.length; start += PEOPLE_BATCH) {
    const batch = images.slice(start, start + PEOPLE_BATCH);
    const r = await askGeminiForJson<RawFrame[]>({
      systemInstruction: SYSTEM,
      contextText: `이미지 ${batch.length}장`,
      question: '각 이미지에서 선수마다 박스를 찾아줘.',
      validate: isRawResponse,
      imageParts: batch,
      engine: 'gemini',
      temperature: 0,
      thinkingLevel: 'minimal',
    });
    if (!r.ok) return { ok: false, code: r.code, message: r.message };
    frames.push(...framesFromResponse(r.data, batch.length));
  }
  return { ok: true, frames };
}

// ---- crop geometry (pure)

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The person box grown by `pad` of its size on every side (limbs often stick out of a tight box), clamped to the frame. */
export function cropRectFor(box: PersonBox, pad = 0.15): CropRect {
  const w = box.maxX - box.minX;
  const h = box.maxY - box.minY;
  const x0 = Math.max(0, box.minX - w * pad);
  const y0 = Math.max(0, box.minY - h * pad);
  const x1 = Math.min(1, box.maxX + w * pad);
  const y1 = Math.min(1, box.maxY + h * pad);
  return { x: x0, y: y0, w: Math.max(1e-6, x1 - x0), h: Math.max(1e-6, y1 - y0) };
}

/** Maps a pose found inside a crop (crop-normalized) back to full-frame normalized coordinates. */
export function poseFromCrop(pose: PoseFrame, crop: CropRect): PoseFrame {
  const out: PoseFrame = { timestampMs: pose.timestampMs };
  for (const name of ALL_LANDMARK_NAMES as PoseLandmarkName[]) {
    const p = pose[name];
    if (p) out[name] = { x: crop.x + p.x * crop.w, y: crop.y + p.y * crop.h, z: p.z, visibility: p.visibility };
  }
  return out;
}

const inBox = (c: { x: number; y: number }, b: PersonBox) => c.x >= b.minX && c.x <= b.maxX && c.y >= b.minY && c.y <= b.maxY;
const boxCenter = (b: PersonBox) => ({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 });

/**
 * One pose per box at most. When two people overlap, both crops can return the SAME person — a pose is only
 * kept for the box its torso actually sits in, and of two near-identical poses only the one whose box centre
 * is closer survives. Returns poses aligned to `boxes` (null = no reliable pose for that person).
 */
export function assignCropPoses(boxes: PersonBox[], poses: (PoseFrame | null)[]): (PoseFrame | null)[] {
  const out = poses.map((p, i) => {
    const c = p ? centroidOf(p) : null;
    return p && c && inBox(c, boxes[i]) ? p : null;
  });
  for (let i = 0; i < out.length; i++) {
    for (let j = i + 1; j < out.length; j++) {
      const a = out[i] && centroidOf(out[i]!);
      const b = out[j] && centroidOf(out[j]!);
      if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) > 0.04) continue;
      const da = Math.hypot(a.x - boxCenter(boxes[i]).x, a.y - boxCenter(boxes[i]).y);
      const db = Math.hypot(b.x - boxCenter(boxes[j]).x, b.y - boxCenter(boxes[j]).y);
      if (da <= db) out[j] = null;
      else out[i] = null;
    }
  }
  return out;
}

/** Centroid used to pick a person when no pose was found inside their box — slightly above the box centre (torso, not knees). */
export function boxTorso(box: PersonBox): { x: number; y: number } {
  return { x: (box.minX + box.maxX) / 2, y: box.minY + (box.maxY - box.minY) * 0.42 };
}
