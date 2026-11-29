// QA: 스파링 분석 — 사람 찾기를 Gemini 박스 + 박스별 포즈로. Headless Chrome, NO real Gemini, no Supabase, no sign-up.
//   npx vite --port 5199 --strictPort &   then   node .devtools/qa-sparring-gemini-people.mjs
//   PHASE=frame   → saves the reference frame + what the on-device detector finds (to pick mock boxes)
//   (default)     → mock boxes from BOXES env (JSON [[ymin,xmin,ymax,xmax],...] 0–1000), runs detect + full analysis
// window.martialdex.askAi is stubbed in the page: people-box requests get the mock boxes; every other AI request
// (technique/coaching) gets a QUOTA error, which those stages already treat as "skip". Real MediaPipe runs on NOTORIOUS.mp4.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const APP = '/Users/swcho/Documents/MARTIALDEX';
const VIDEO = path.join(APP, 'NOTORIOUS.mp4');
const BASE = process.env.BASE || 'http://localhost:5199';
const OUT = process.env.OUT || '/tmp';
const PHASE = process.env.PHASE || 'full';
const BOXES = process.env.BOXES ? JSON.parse(process.env.BOXES) : [];
const MODE = process.env.MOCK || 'boxes'; // 'boxes' | 'quota' (Gemini unavailable → local fallback)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (n, p, d = '') => {
  if (!p) fails++;
  console.log(`${p ? 'PASS' : 'FAIL'} — ${n}${d !== '' ? ' :: ' + String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : ''}`);
};

const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(
    ({ boxes, mode }) => {
      window.__aiCalls = [];
      window.martialdex = {
        askAi: async (req) => {
          const isPeople = String(req.systemInstruction || '').includes('box_2d');
          const n = (req.imageParts || []).length;
          window.__aiCalls.push({ isPeople, images: n, engine: req.engine });
          if (!isPeople || mode === 'quota') return { ok: false, code: 'RATE_LIMIT', message: 'Gemini 사용량 한도(테스트 모의)' };
          return { ok: true, text: JSON.stringify(Array.from({ length: n }, (_, i) => ({ frameIndex: i, people: boxes.map((b, k) => ({ box_2d: b, desc: k ? '상대' : '' })) }))) };
        },
      };
    },
    { boxes: BOXES, mode: MODE }
  );
  await page.goto(`${BASE}/#/sparring`);
  await page.waitForLoadState('load');
  await sleep(1500);
  await page.locator('button:has-text("스파링 분석 시작")').first().click();
  await page.locator('button.choice-card:has-text("MMA")').click();
  await page.locator('[data-testid="sport-next"]').click();
  await sleep(300);
  await page.setInputFiles('input[type="file"]', VIDEO);
  await page.waitForSelector('button:has-text("분석할 사람 지정")', { timeout: 30000 });
  await page.waitForFunction(() => document.body.innerText.includes('영상 길이'), null, { timeout: 20000 });

  if (PHASE === 'frame') {
    // Same reference time the page uses (middle of the clip); count what the on-device multi-person pass finds there.
    const info = await page.evaluate(async () => {
      const v = document.querySelector('video');
      const t = v.duration / 2;
      await new Promise((r) => {
        v.addEventListener('seeked', r, { once: true });
        v.currentTime = t;
      });
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      return { t, w: v.videoWidth, h: v.videoHeight, jpg: c.toDataURL('image/jpeg', 0.85) };
    });
    fs.writeFileSync(path.join(OUT, 'notorious-mid.jpg'), Buffer.from(info.jpg.split(',')[1], 'base64'));
    console.log(JSON.stringify({ t: info.t, w: info.w, h: info.h, frame: path.join(OUT, 'notorious-mid.jpg') }));
  }

  // ---- person detect step (mock Gemini boxes, or quota → local fallback)
  await page.evaluate(async () => {
    const v = document.querySelector('video');
    await new Promise((r) => {
      v.addEventListener('seeked', r, { once: true });
      v.currentTime = v.duration / 2;
    });
  });
  await page.locator('button:has-text("분석할 사람 지정")').click();
  await page.waitForFunction(() => /이 사람이 나입니다|사람을 찾지 못했습니다/.test(document.body.innerText), null, { timeout: 60000 });
  const markers = await page.locator('.person-picker-marker').allInnerTexts();
  const notice = await page.locator('[data-testid="people-detector"]').innerText().catch(() => '');
  const calls = await page.evaluate(() => window.__aiCalls);
  console.log('markers:', JSON.stringify(markers), '| notice:', notice, '| ai calls:', JSON.stringify(calls));
  await page.screenshot({ path: path.join(OUT, `sparring-people-${MODE}-${PHASE}.png`) });
  if (PHASE === 'frame') process.exit(0);

  const fit = await page.evaluate(() => {
    const v = document.querySelector('video');
    const o = document.querySelector('[data-testid="person-picker-overlay"]');
    if (!v || !o) return null;
    const vr = v.getBoundingClientRect();
    const or = o.getBoundingClientRect();
    const s = Math.min(vr.width / v.videoWidth, vr.height / v.videoHeight);
    const w = v.videoWidth * s;
    const h = v.videoHeight * s;
    return { dx: Math.abs(or.left - (vr.left + (vr.width - w) / 2)), dy: Math.abs(or.top - (vr.top + (vr.height - h) / 2)), dw: Math.abs(or.width - w), dh: Math.abs(or.height - h) };
  });
  check('overlay: covers exactly the displayed (letterboxed) picture', fit && fit.dx < 2 && fit.dy < 2 && fit.dw < 2 && fit.dh < 2, fit);
  if (MODE === 'boxes') {
    // askAi is only reached on the Gemini path (the default 설정 > AI 엔진 is local) — so this also proves engine:'gemini' was forced.
    check('detect: one Gemini request with exactly 1 frame', calls.length === 1 && calls[0].isPeople && calls[0].images === 1, calls);
    check(`detect: one marker per mocked person (${BOXES.length})`, markers.length === BOXES.length, markers);
    check('detect: notice says Gemini found them', notice.includes(`Gemini가 이 장면에서 ${BOXES.length}명`), notice);
    check('detect: Gemini desc shown in the label', markers.some((m) => m.includes('상대')), markers);
    const poseMarks = await page.evaluate(() => [...document.querySelectorAll('[data-testid="attire-measured"] li')].map((li) => li.innerText));
    console.log('measured colours:', JSON.stringify(poseMarks));
  } else {
    check('fallback: Gemini failure surfaced, not silent', notice.includes('Gemini를 쓰지 못해 기기 내 감지') && notice.includes('한도'), notice);
  }

  if (markers.length === 0) throw new Error('no person to select');
  // ---- full analysis on person A
  await page.locator('[data-testid="person-picker-list"] button').first().click();
  check('picker list: overlapped person A selectable', (await page.locator('[data-testid="person-picker-list"] button').first().getAttribute('aria-pressed')) === 'true');
  await page.locator('button:has-text("이 사람이 나입니다")').click();
  await sleep(300);
  await page.locator('button:has-text("분석 시작")').first().click();
  await page.waitForFunction(() => !document.body.innerText.includes('분석 중…'), null, { timeout: 600000 });
  await sleep(500);
  const session = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!/sparring/i.test(k)) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        const list = Array.isArray(v) ? v : v?.sessions;
        if (Array.isArray(list) && list[0]?.identification) return list[list.length - 1].identification ? { id: list[list.length - 1].identification, lim: list[list.length - 1].limitations } : null;
      } catch {}
    }
    return null;
  });
  const allCalls = await page.evaluate(() => window.__aiCalls);
  const peopleCalls = allCalls.filter((c) => c.isPeople);
  console.log('session identification:', JSON.stringify(session?.id?.peopleDetection), '| limitations:', JSON.stringify(session?.lim?.map((l) => l.code)));
  console.log('people calls:', JSON.stringify(peopleCalls));
  await page.screenshot({ path: path.join(OUT, `sparring-result-${MODE}.png`), fullPage: true });
  const pd = session?.id?.peopleDetection;
  check('analysis: result screen reached, no error', !(await page.locator('text=영상 분석 중 문제가 발생했습니다').count()));
  check('analysis: session records how people were found', !!pd, session);
  if (MODE === 'boxes') {
    check('analysis: detector = gemini', pd?.detector === 'gemini', pd);
    check('analysis: Gemini frames batched ≤12 per request', peopleCalls.slice(1).every((c) => c.images <= 12) && peopleCalls.length >= 2, peopleCalls);
    check('analysis: some frames got poses from Gemini boxes', pd?.geminiFrames > 0, pd);
    check('analysis: no local-fallback limitation', !session?.lim?.some((l) => l.code === 'people_detection_local'), session?.lim);
  } else {
    check('analysis: detector = local with reason', pd?.detector === 'local' && /한도/.test(pd?.fallbackReason || ''), pd);
    check('analysis: local-fallback limitation shown', session?.lim?.some((l) => l.code === 'people_detection_local'), session?.lim);
  }
  check('no page errors', errors.length === 0, errors);
} finally {
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
