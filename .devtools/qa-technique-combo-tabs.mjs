// 기술 탭에 합쳐진 "단기술 / 셋업·콤보" 보기 — 실제 앱, 로그인 없음.
// shared_combos 의 Supabase REST 호출은 Playwright route 로 받는 메모리 대역이 답한다
// (qa-user-combos-ui.mjs 와 같은 방식 — 실제 계정을 만들지 않는다).
//
// 확인하는 것:
//   · 기술 탭에 보기 전환이 있고, 콤보 보기가 URL 에 남는다(?view=combos → 링크 공유 가능)
//   · 단기술 보기에는 기술 목록이, 콤보 보기에는 공유 콤보가 나온다
//   · 콤보를 누르면 상세가 열리고, 단계마다 3D·영상 자료가 함께 나온다 (글만 아님)
//   · 옛 주소 /user-combos 도 계속 동작한다
//   env -u ELECTRON_RUN_AS_NODE node .devtools/qa-technique-combo-tabs.mjs
// Vite dev 서버(:5173) 필요.
import { _electron as electron } from 'playwright-core';
import path from 'node:path';

const APP_DIR = '/Users/swcho/Documents/MARTIALDEX';
const electronBin = path.join(APP_DIR, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron');
const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass });
  const d = typeof detail === 'string' ? detail : JSON.stringify(detail);
  console.log(`${pass ? 'PASS' : 'FAIL'} — ${name}${d ? ` :: ${d.slice(0, 400)}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 대역 데이터 — 실제 기술 id 를 써야 단계 자료(3D·영상)가 붙는지 볼 수 있다
const COMBOS = [
  {
    id: 'c-jab-cross',
    author_id: 'u-1',
    kind: 'combo',
    name: '잽 - 크로스',
    purpose: '기본 연타로 거리를 잡는다',
    purpose_tags: ['pressure'],
    description: '가장 기본이 되는 두 방 연결입니다.',
    martial_art: 'boxing',
    steps: [
      { techniqueId: 'boxing__jab', name: 'Jab', martialArt: 'boxing', note: '어깨로 턱을 가린다' },
      { techniqueId: 'boxing__cross', name: 'Cross', martialArt: 'boxing' },
    ],
    technique_ids: ['boxing__jab', 'boxing__cross'],
    source_ref: null,
    like_count: 3,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const app = await electron.launch({ executablePath: electronBin, args: [APP_DIR], env: { ...process.env, MARTIALDEX_DEV_URL: 'http://localhost:5173', NODE_ENV: 'development' } });
const page = await app.firstWindow();
page.on('pageerror', (e) => console.log('  [pageerror]', String(e).slice(0, 200)));

// Supabase REST 대역 (로그인 없음 — 실제 계정을 만들지 않는다)
await page.route('**/rest/v1/shared_combos*', async (route) => {
  await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(COMBOS) });
});
await page.route('**/rest/v1/shared_combo_likes*', async (route) => {
  await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
});
await page.route('**/rest/v1/shared_combo_links*', async (route) => {
  await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
});

const go = async (hash) => {
  await page.evaluate((h) => { window.location.hash = h; }, hash);
  await sleep(1400);
};

// ---------------------------------------------------------------- A. 보기 전환
await go('#/techniques');
// 전체 기술 목록은 색인을 만드느라 첫 화면이 늦다 — 탭이 그려질 때까지 기다린다
await page.locator('[data-testid="technique-view-tabs"]').waitFor({ timeout: 20000 }).catch(() => {});
await sleep(1200);
const tabs = await page.locator('[data-testid="technique-view-tabs"]').count();
check('[A1] 기술 탭에 보기 전환이 있다', tabs === 1, `tabs=${tabs}`);
check('[A2] 기본은 단기술 보기', (await page.locator('[data-testid="technique-view-single"][aria-selected="true"]').count()) === 1);
const listBefore = await page.locator('[data-testid="technique-row"], .technique-row').count();
check('[A3] 단기술 보기에 기술 목록이 보인다', listBefore > 0, `rows=${listBefore}`);

await page.locator('[data-testid="technique-view-combos"]').click();
await sleep(1500);
check('[A4] 셋업·콤보 보기로 바뀐다', (await page.locator('[data-testid="technique-view-combos"][aria-selected="true"]').count()) === 1);
const url = await page.evaluate(() => window.location.hash);
check('[A5] 보기가 URL 에 남는다 (링크 공유 가능)', url.includes('view=combos'), url);
check('[A6] 공유 콤보 목록이 나온다', (await page.locator('[data-testid="user-combos-list"]').count()) === 1);
check('[A7] 콤보 카드가 보인다', (await page.getByText('잽 - 크로스').count()) > 0);

// 단기술로 되돌아오기
await page.locator('[data-testid="technique-view-single"]').click();
await sleep(1200);
check('[A8] 단기술로 되돌아온다', (await page.locator('[data-testid="user-combos-list"]').count()) === 0 && (await page.locator('[data-testid="technique-view-single"][aria-selected="true"]').count()) === 1);

// ---------------------------------------------------------------- B. 콤보 상세가 단기술처럼
await go('#/user-combos/c-jab-cross');
await sleep(2500);
check('[B1] 콤보 상세가 열린다', (await page.locator('[data-testid="shared-combo-detail"]').count()) === 1);
const steps = await page.locator('[data-testid="combo-step"]').count();
check('[B2] 단계가 보인다', steps === 2, `steps=${steps}`);
const media = await page.locator('[data-testid="combo-step-media"]').count();
check('[B3] 단계마다 자료 영역이 있다 (글만 아님)', media === 2, `media=${media}`);
const motion = await page.locator('[data-testid="combo-step-motion3d"]').count();
check('[B4] 단계에 3D 시연이 붙는다', motion >= 1, `motion3d=${motion}`);
const postures = await page.locator('[data-testid="combo-step-posture"]').count();
check('[B5] 자세 안내는 그대로 있다', postures >= 1, `posture=${postures}`);

// ---------------------------------------------------------------- C. 옛 주소 보존
await go('#/user-combos');
await sleep(1500);
check('[C1] 옛 주소도 계속 동작한다', (await page.locator('[data-testid="user-combos-list"]').count()) === 1);
check('[C2] 기술 탭으로 가는 길을 안내한다', (await page.getByText('기술 탭에서 보기').count()) > 0);

await app.close();
const failed = results.filter((r) => !r.pass).length;
console.log(`\n=== SUMMARY: ${results.length - failed}/${results.length} passed ===`);
process.exit(failed ? 1 : 0);
