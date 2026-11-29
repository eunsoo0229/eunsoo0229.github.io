// 스파링 분석 — Gemini 사람 박스 + 박스별 포즈. No network, no model: pure helpers only.
//   node .devtools/test-sparring-people.mjs
// Checks Gemini box parsing (0–1000 [ymin,xmin,ymax,xmax]), malformed/missing frames, crop padding/clamping,
// crop → full-frame landmark mapping, and the overlap rule (two crops returning the same person keep one).
import path from 'node:path';
import { createServer } from 'vite';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
globalThis.window = globalThis;
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: () => null, length: 0 };

let fails = 0;
let n = 0;
const check = (name, ok, detail = '') => {
  n++;
  if (!ok) {
    fails++;
    console.log('FAIL —', name, detail ? JSON.stringify(detail).slice(0, 300) : '');
  }
};
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const server = await createServer({ root: APP, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const g = await server.ssrLoadModule('/src/lib/sparringAnalysis/geminiPeople.ts');

  // ---- parseBox2d
  const b = g.parseBox2d([100, 200, 900, 500], ' 검은 상의 ');
  check('box: y/x order and 0–1000 scale', b && near(b.minX, 0.2) && near(b.minY, 0.1) && near(b.maxX, 0.5) && near(b.maxY, 0.9), b);
  check('box: desc trimmed', b?.desc === '검은 상의', b);
  const sw = g.parseBox2d([900, 500, 100, 200]);
  check('box: swapped corners normalised', sw && near(sw.minX, 0.2) && near(sw.maxY, 0.9), sw);
  const cl = g.parseBox2d([-50, -10, 1200, 1100]);
  check('box: clamped to frame', cl && cl.minX === 0 && cl.minY === 0 && cl.maxX === 1 && cl.maxY === 1, cl);
  check('box: wrong length → null', g.parseBox2d([1, 2, 3]) === null);
  check('box: non-number → null', g.parseBox2d([1, 2, 'x', 4]) === null);
  check('box: degenerate (tiny) → null', g.parseBox2d([500, 500, 510, 505]) === null);
  check('box: no desc when empty', g.parseBox2d([0, 0, 500, 500], '  ')?.desc === undefined);

  // ---- framesFromResponse
  const frames = g.framesFromResponse(
    [
      { frameIndex: 0, people: [{ box_2d: [0, 0, 1000, 400] }, { box_2d: [0, 500, 1000, 900], desc: '흰 도복' }] },
      { frameIndex: 2, people: [{ box_2d: 'bad' }, { box_2d: [0, 0, 1000, 400] }] },
      { frameIndex: 7, people: [{ box_2d: [0, 0, 1000, 400] }] },
      { frameIndex: 1.5, people: [{ box_2d: [0, 0, 1000, 400] }] },
    ],
    3
  );
  check('frames: one list per input frame', frames.length === 3);
  check('frames: two people in frame 0', frames[0].length === 2 && frames[0][1].desc === '흰 도복', frames[0]);
  check('frames: missing frame stays empty (not invented)', frames[1].length === 0);
  check('frames: malformed person dropped, valid kept', frames[2].length === 1);
  const many = g.framesFromResponse([{ frameIndex: 0, people: Array.from({ length: 9 }, () => ({ box_2d: [0, 0, 1000, 400] })) }], 1);
  check('frames: capped at 4 people', many[0].length === 4);

  // ---- cropRectFor
  const c = g.cropRectFor({ minX: 0.4, minY: 0.2, maxX: 0.6, maxY: 0.8 });
  check('crop: 15% pad each side', near(c.x, 0.37) && near(c.y, 0.11) && near(c.w, 0.26) && near(c.h, 0.78), c);
  const ce = g.cropRectFor({ minX: 0, minY: 0, maxX: 0.5, maxY: 1 });
  check('crop: clamped at frame edges', ce.x === 0 && ce.y === 0 && near(ce.x + ce.w, 0.575) && near(ce.h, 1), ce);

  // ---- poseFromCrop
  const pose = { timestampMs: 0, nose: { x: 0.5, y: 0.1, z: 0, visibility: 0.9 }, leftHip: { x: 0, y: 1, z: 0.2, visibility: 0.5 } };
  const mapped = g.poseFromCrop(pose, { x: 0.2, y: 0.1, w: 0.4, h: 0.8 });
  check('map: point inside crop → frame coords', near(mapped.nose.x, 0.4) && near(mapped.nose.y, 0.18) && mapped.nose.visibility === 0.9, mapped.nose);
  check('map: crop corner → crop origin/extent', near(mapped.leftHip.x, 0.2) && near(mapped.leftHip.y, 0.9) && mapped.leftHip.z === 0.2, mapped.leftHip);
  check('map: absent landmarks stay absent', mapped.rightKnee === undefined);

  // ---- assignCropPoses
  const torso = (x, y) => ({
    timestampMs: 0,
    leftShoulder: { x: x - 0.03, y: y - 0.1, z: 0, visibility: 1 },
    rightShoulder: { x: x + 0.03, y: y - 0.1, z: 0, visibility: 1 },
    leftHip: { x: x - 0.03, y: y + 0.1, z: 0, visibility: 1 },
    rightHip: { x: x + 0.03, y: y + 0.1, z: 0, visibility: 1 },
  });
  const boxA = { minX: 0.1, minY: 0.1, maxX: 0.5, maxY: 0.9 };
  const boxB = { minX: 0.4, minY: 0.1, maxX: 0.8, maxY: 0.9 };
  const two = g.assignCropPoses([boxA, boxB], [torso(0.3, 0.5), torso(0.62, 0.5)]);
  check('assign: two separate people both kept', two[0] && two[1]);
  const dup = g.assignCropPoses([boxA, boxB], [torso(0.42, 0.5), torso(0.43, 0.5)]);
  check('assign: same person from both crops → one kept', (dup[0] ? 1 : 0) + (dup[1] ? 1 : 0) === 1, dup.map((p) => !!p));
  check('assign: kept for the box whose centre is closer', !!dup[0] && !dup[1], dup.map((p) => !!p));
  const outside = g.assignCropPoses([boxA], [torso(0.75, 0.5)]);
  check('assign: pose whose torso is outside its box rejected', outside[0] === null);
  check('assign: missing pose stays null', g.assignCropPoses([boxA], [null])[0] === null);

  // ---- boxTorso
  const t = g.boxTorso({ minX: 0.2, minY: 0, maxX: 0.4, maxY: 1 });
  check('torso: horizontal centre, above vertical centre', near(t.x, 0.3) && near(t.y, 0.42), t);
} finally {
  await server.close();
}
console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
