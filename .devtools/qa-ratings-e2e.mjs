// 별점·리뷰 E2E — the real app screens (headless Chrome, no window, muted) against the LOCAL test backend
// (.devtools/lib/pglite-supabase.mjs: PGlite + every migration incl. 0068 + real RLS). Production Supabase and
// Gemini are never called: every request that is not the local app or the local backend is blocked.
//   PGLITE_DIR=<scratch>/node_modules node .devtools/qa-ratings-e2e.mjs
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { startPgliteSupabase } from './lib/pglite-supabase.mjs';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHOTS = process.env.SHOT_DIR ?? null;
if (!process.env.PGLITE_DIR) {
  console.log('NOT TESTED — set PGLITE_DIR');
  process.exit(2);
}
const U = (n) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const users = [
  { id: U(11), email: 'ra@test.local', password: 'pw', nickname: '평가자A' },
  { id: U(12), email: 'rb@test.local', password: 'pw', nickname: '평가자B' },
  { id: U(13), email: 'rc@test.local', password: 'pw', nickname: '평가자C' },
];
const [A, B, C] = users;
let pass = 0;
let fail = 0;
const check = (n, ok, d) => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${n}${d !== undefined ? ' :: ' + JSON.stringify(d).slice(0, 260) : ''}`);
};

const sb = await startPgliteSupabase({ pgliteDir: process.env.PGLITE_DIR, port: 54398, users, appDir: APP });
check('0068이 테스트 백엔드에 적용됨', !sb.failedMigrations.some((m) => m.includes('0068')), sb.failedMigrations.filter((m) => m.includes('0068')));
process.env.VITE_SUPABASE_URL = sb.url;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'local-test-anon-key';
const vite = await createServer({ root: APP, configFile: path.join(APP, 'vite.config.ts'), server: { port: 5198, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', clearScreen: false });
await vite.listen();
const BASE = 'http://127.0.0.1:5198/#';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio'] });
const pageErrors = [];
const blocked = new Set();
async function ctxFor(user, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, bypassCSP: true });
  await ctx.route((url) => !/^(http:\/\/(127\.0\.0\.1:5198|localhost:54398)|data:|blob:)/.test(url.href), (r) => {
    blocked.add(new URL(r.request().url()).host);
    return r.abort();
  });
  if (user) await ctx.addInitScript(([k, v]) => localStorage.getItem(k) || localStorage.setItem(k, v), ['sb-localhost-auth-token', JSON.stringify(sb.session(user))]);
  // a [TEST] combo in this throwaway profile, for the SETUP & COMBO tab
  await ctx.addInitScript(() => {
    if (localStorage.getItem('martialdex:combos')) return;
    const now = '2026-11-29T00:00:00.000Z';
    localStorage.setItem('martialdex:combos', JSON.stringify([{ id: 'qa-r1', userId: null, name: '[TEST] 잽 더블렉', description: '', techniqueIds: ['kickboxing__jab', 'wrestling__basic-double-leg'], createdAt: now, updatedAt: now }]));
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`${user?.nickname ?? 'anon'}: ${e.message}`));
  // render errors caught by the app's error boundary only reach the console
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|net::ERR|realtime\/v1\/websocket/.test(m.text()) && pageErrors.push(`${user?.nickname ?? 'anon'} console: ${m.text().slice(0, 240)}`));
  return { ctx, page };
}
async function search(page, q = '상대가 압박할 때 카운터') {
  await page.goto(`${BASE}/tactical-finder`);
  await page.getByTestId('tactical-finder').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
  const modal = page.locator('.modal-overlay');
  if (await modal.count()) await modal.getByRole('button', { name: /나중에|닫기|취소/ }).first().click().catch(() => {});
  if ((await page.getByTestId('tf-tab-technique').getAttribute('aria-selected')) !== 'true') await page.getByTestId('tf-tab-technique').click();
  await page.getByTestId('tf-input').fill(q);
  await page.getByTestId('tf-submit').click();
  await page.getByTestId('tf-results').waitFor();
  await page.waitForTimeout(500);
}
const firstCard = (page) => page.getByTestId('tf-sec-technique').getByTestId('tf-card').first();

try {
  // ---- visitor: no ratings yet → no badge; the toggle offers only reading + a login link
  const anon = await ctxFor(null);
  await search(anon.page);
  const target = await firstCard(anon.page).getByTestId('rt-toggle').getAttribute('data-target');
  check('추천 카드마다 평점 대상(기술 id) 연결', /^technique\|[A-Za-z0-9_.:-]+$/.test(target ?? ''), target);
  check('평점이 없으면 배지를 꾸며 내지 않음', (await firstCard(anon.page).getByTestId('rt-badge').count()) === 0);
  const [type, key] = target.split('|');

  // two existing reviews (5, 4) seeded straight into the test DB
  await sb.sql(`insert into public.technique_ratings (target_type, target_key, user_id, rating, body) values ($1, $2, $3, 5, '거리 재기에 좋아요'), ($1, $2, $4, 4, '')`, [type, key, B.id, C.id]);
  // other people's new ratings appear on the next search (summaries re-check after 2 s)
  await anon.page.waitForTimeout(2500);
  await search(anon.page);
  const badge = firstCard(anon.page).locator('.tf-card__title').getByTestId('rt-badge');
  check('제목 옆에 "★ 4.5 (2)" — 상세를 열기 전 카드에서', (await badge.count()) === 1 && /★\s*4\.5\s*\(2\)/.test(await badge.innerText()), await badge.innerText().catch(() => ''));
  await firstCard(anon.page).getByTestId('rt-toggle').click();
  await anon.page.getByTestId('rt-list').waitFor();
  await anon.page.waitForTimeout(400);
  const anonReviews = await anon.page.getByTestId('rt-review').allInnerTexts();
  check('방문자: 리뷰 목록 보기 (닉네임·별점·글)', anonReviews.length === 2 && anonReviews.some((t) => t.includes('평가자B') && t.includes('거리 재기에 좋아요')), anonReviews);
  check('방문자: 작성 폼 없음 + 로그인 안내', (await anon.page.getByTestId('rt-login').count()) === 1 && (await anon.page.getByTestId('rt-submit').count()) === 0);

  // ---- signed in: write → badge recalculates; edit; delete
  const a = await ctxFor(A);
  await search(a.page);
  await firstCard(a.page).getByTestId('rt-toggle').click();
  await a.page.getByTestId('rt-submit').waitFor();
  await a.page.getByTestId('rt-submit').click();
  check('별점 없이 남기기 → 안내', /별점을 먼저/.test(await a.page.getByTestId('rt-msg').innerText()));
  await a.page.getByTestId('rt-star-3').click();
  await a.page.getByTestId('rt-body').fill('압박해 오는 상대에게 타이밍 잡기 어렵지만 연습하면 좋음');
  await a.page.getByTestId('rt-submit').click();
  await a.page.getByText('평점을 남겼습니다.').waitFor({ timeout: 10000 });
  await a.page.waitForTimeout(600);
  const b2 = await firstCard(a.page).getByTestId('rt-badge').innerText();
  check('리뷰 작성 → 배지 즉시 재계산 (5+4+3 → ★ 4.0 (3))', /4\.0\s*\(3\)/.test(b2), b2);
  const mineRow = (await sb.sql(`select nickname, rating, body from public.technique_ratings where user_id = $1`, [A.id])).rows[0];
  check('저장된 행: 닉네임은 서버가 채움(평가자A), 별 3, 글', mineRow?.nickname === '평가자A' && mineRow.rating === 3 && /타이밍/.test(mineRow.body), mineRow);
  check('내 리뷰 표시', (await a.page.getByTestId('rt-review').filter({ hasText: '내 리뷰' }).count()) === 1);
  await a.page.getByTestId('rt-star-1').click();
  await a.page.getByTestId('rt-submit').click();
  await a.page.getByText('리뷰를 고쳤습니다.').waitFor({ timeout: 10000 });
  await a.page.waitForTimeout(600);
  const cnt = (await sb.sql(`select count(*)::int n from public.technique_ratings where user_id = $1`, [A.id])).rows[0].n;
  check('다시 남기면 새 리뷰가 아니라 고침 (한 사람 한 개, 3.3 (3))', cnt === 1 && /3\.3\s*\(3\)/.test(await firstCard(a.page).getByTestId('rt-badge').innerText()), { cnt });
  await a.page.reload();
  await search(a.page);
  await firstCard(a.page).getByTestId('rt-toggle').click();
  await a.page.getByTestId('rt-delete').waitFor({ timeout: 10000 });
  check('다시 열면 내 별점·글이 채워져 있음', (await a.page.getByTestId('rt-body').inputValue()).includes('타이밍') && (await a.page.getByTestId('rt-star-1').getAttribute('aria-checked')) === 'true');
  await a.page.getByTestId('rt-delete').click();
  await a.page.getByText('내 리뷰를 지웠습니다.').waitFor({ timeout: 10000 });
  await a.page.waitForTimeout(600);
  check('내 리뷰 지우기 → ★ 4.5 (2)로 복귀', /4\.5\s*\(2\)/.test(await firstCard(a.page).getByTestId('rt-badge').innerText()));
  if (SHOTS) await a.page.screenshot({ path: path.join(SHOTS, 'ratings-desktop.png') });

  // ---- combo: the ordered step ids are the target; the badge sits beside the combo title
  await a.page.getByTestId('tf-tab-combo').click();
  await a.page.getByTestId('tf-mode-app').click();
  await a.page.getByTestId('tf-combo-input').fill('더블렉을 위한 셋업');
  await a.page.getByTestId('tf-combo-submit').click();
  await a.page.getByTestId('tf-lib-results').waitFor();
  const hit = a.page.locator('[data-testid="tf-hit"][data-key="combo:qa-r1"]');
  const ct = await hit.getByTestId('rt-toggle').getAttribute('data-target');
  check('콤보 대상 = 순서대로 이은 기술 id', /^combo\|[^>]+>[^>]+$/.test(ct ?? ''), ct);
  await sb.sql(`insert into public.technique_ratings (target_type, target_key, user_id, rating) values ('combo', $1, $2, 4)`, [ct.split('|')[1], B.id]);
  await a.page.waitForTimeout(2500);
  await a.page.getByTestId('tf-combo-submit').click();
  await a.page.waitForTimeout(800);
  check('MY COMBOS 카드 제목 옆 ★ 4.0 (1)', /4\.0\s*\(1\)/.test(await hit.getByTestId('rt-badge').innerText().catch(() => '')));

  // ---- ratings in the ranking: 30 test users rate the 3rd card 5★ → it moves up; "평점 반영" off → original order
  const order = async (page) => page.getByTestId('tf-sec-technique').getByTestId('tf-card').evaluateAll((els) => els.map((e) => e.dataset.key));
  const scores = async (page) => page.getByTestId('tf-sec-technique').locator('.tf-score__num').allInnerTexts();
  await search(a.page);
  if (await a.page.getByTestId('tf-ratings').isChecked()) await a.page.getByTestId('tf-ratings').uncheck();
  await a.page.waitForTimeout(600);
  const offOrder = await order(a.page);
  const third = a.page.getByTestId('tf-sec-technique').getByTestId('tf-card').nth(2);
  const thirdKey = await third.getAttribute('data-key');
  const thirdTarget = (await third.getByTestId('rt-toggle').getAttribute('data-target')).split('|');
  const fake = Array.from({ length: 30 }, (_, i) => `00000000-0000-4000-9000-${String(i + 1).padStart(12, '0')}`);
  for (const id of fake) await sb.sql('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3) on conflict do nothing', [id, `${id.slice(-4)}@test.local`, '{"nickname":"테스트"}']);
  for (const id of fake) await sb.sql('insert into public.technique_ratings (target_type, target_key, user_id, rating) values ($1, $2, $3, 5)', [thirdTarget[0], thirdTarget[1], id]);
  await a.page.waitForTimeout(2500);
  await a.page.getByTestId('tf-ratings').check();
  await a.page.waitForTimeout(1500);
  const onOrder = await order(a.page);
  const onScores = (await scores(a.page)).map(Number);
  check('평점 반영: 30명 별 5개 받은 3위 카드가 위로 이동', onOrder.indexOf(thirdKey) >= 0 && onOrder.indexOf(thirdKey) < offOrder.indexOf(thirdKey), { offOrder, onOrder });
  check('평점 반영: 화면 순서 = 점수 순서', onScores.every((x, i) => !i || onScores[i - 1] >= x), onScores);
  const moved = a.page.locator(`[data-testid="tf-card"][data-key="${thirdKey}"]`);
  await moved.getByTestId('tf-score').locator('summary').click();
  const line = await moved.getByTestId('tf-score-rating').innerText().catch(() => '');
  check('점수 내역에 "사용자 평점 ★5.0 (30명) … + 7"', /★5\.0 \(30명\)/.test(line) && /\+\s*7/.test(line), line);
  check('추천 이유에 평점 근거', /사용자 평점 ★5\.0 \(30명\) → 순위 점수 \+7/.test(await moved.getByTestId('tf-reasons').innerText()));
  check('하단에 평점 반영 표시', /평점 반영: 카드 \d+개/.test(await a.page.getByTestId('tf-timing').innerText()));
  await a.page.getByTestId('tf-ratings').uncheck();
  await a.page.waitForTimeout(600);
  check('평점 반영 끔 → 원래 순서 그대로', JSON.stringify(await order(a.page)) === JSON.stringify(offOrder));
  const pref = await a.page.evaluate(() => JSON.parse(localStorage.getItem('martialdex:tactical-prefs') || '{}').ratings);
  check('끔 설정이 저장됨 (다음에도 유지)', pref === false, pref);
  await a.page.getByTestId('tf-ratings').check();

  // ---- 정렬 옵션: 4th card gets 40 reviews averaging 3.5 (most reviews, middling score)
  const fourthKey = offOrder[3];
  const fourthTarget = (await a.page.locator(`[data-testid="tf-card"][data-key="${fourthKey}"]`).getByTestId('rt-toggle').getAttribute('data-target')).split('|');
  const fake2 = Array.from({ length: 40 }, (_, i) => `00000000-0000-4000-9100-${String(i + 1).padStart(12, '0')}`);
  for (const id of fake2) await sb.sql('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3) on conflict do nothing', [id, `${id.slice(-4)}b@test.local`, '{"nickname":"테스트"}']);
  for (const [i, id] of fake2.entries()) await sb.sql('insert into public.technique_ratings (target_type, target_key, user_id, rating) values ($1, $2, $3, $4)', [fourthTarget[0], fourthTarget[1], id, i % 2 ? 4 : 3]);
  const checkHookKey = offOrder[0];
  await a.page.waitForTimeout(2500);
  await a.page.getByTestId('tf-sort-reviews').click();
  await a.page.waitForTimeout(1500);
  const byReviews = (await order(a.page)).slice(0, 3);
  check('리뷰 많은 순: 40명 → 30명 → 2명', JSON.stringify(byReviews) === JSON.stringify([fourthKey, thirdKey, checkHookKey]), byReviews);
  check('정렬 안내 문구 표시', /리뷰 많은 순: 목적에 맞는 상위 60개 후보/.test((await a.page.getByTestId('tf-notice').allInnerTexts()).join(' ')));
  await a.page.getByTestId('tf-sort-rating').click();
  await a.page.waitForTimeout(800);
  const byRating = (await order(a.page)).slice(0, 3);
  check('평점 높은 순: ★5.0(30명) → ★3.5(40명) → ★4.5(2명) (평가 수 적으면 3점 쪽으로 당김)', JSON.stringify(byRating) === JSON.stringify([thirdKey, fourthKey, checkHookKey]), byRating);
  check('정렬 선택이 저장됨', (await a.page.evaluate(() => JSON.parse(localStorage.getItem('martialdex:tactical-prefs') || '{}').sort)) === 'rating');
  await a.page.getByTestId('tf-sort-recommended').click();
  await a.page.waitForTimeout(800);
  const recScores = (await scores(a.page)).map(Number);
  check('추천순으로 돌아오면 점수 순서', recScores.every((x, i) => !i || recScores[i - 1] >= x), recScores);
  // combo tab has the same control
  await a.page.getByTestId('tf-tab-combo').click();
  await a.page.getByTestId('tf-combo-input').fill('더블렉을 위한 셋업');
  await a.page.getByTestId('tf-combo-submit').click();
  await a.page.getByTestId('tf-lib-results').waitFor();
  await a.page.getByTestId('tf-combo-sort-reviews').click();
  await a.page.waitForTimeout(1200);
  const firstMine = await a.page.getByTestId('tf-sec-my-combos').getByTestId('tf-hit').first().getAttribute('data-key').catch(() => null);
  check('SETUP & COMBO 탭 정렬: 평가된 콤보가 묶음 맨 앞 + 안내', firstMine === 'combo:qa-r1' && /리뷰 많은 순: 각 묶음 안에서/.test((await a.page.getByTestId('tf-notice').allInnerTexts()).join(' ')), firstMine);
  await a.page.getByTestId('tf-combo-sort-recommended').click();
  await a.page.getByTestId('tf-tab-technique').click();

  // ---- phone width: badge + open panel fit without sideways scroll
  const m = await ctxFor(A, { width: 390, height: 844 });
  await search(m.page);
  await firstCard(m.page).getByTestId('rt-toggle').click();
  await m.page.getByTestId('rt-submit').waitFor();
  const sw = await m.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('390px: 배지·리뷰 패널 가로 스크롤 없음', sw <= 1, sw);
  const starBox = await m.page.getByTestId('rt-star-5').boundingBox();
  check('390px: 별 버튼 터치 크기 ≥ 32px', starBox && starBox.width >= 32 && starBox.height >= 32, starBox);
  if (SHOTS) await m.page.screenshot({ path: path.join(SHOTS, 'ratings-mobile.png') });

  // ---- server not migrated yet (before 0068 is applied to prod): the feature hides itself, no errors
  await sb.sql('drop view public.technique_rating_summary');
  await sb.sql('drop table public.technique_ratings cascade');
  const late = await ctxFor(null);
  await search(late.page);
  check('0068 미적용 서버: 배지 없음', (await firstCard(late.page).getByTestId('rt-badge').count()) === 0);
  await firstCard(late.page).getByTestId('rt-toggle').click();
  await late.page.getByTestId('rt-unavailable').waitFor({ timeout: 10000 });
  check('0068 미적용 서버: "아직 사용할 수 없습니다" 안내', /사용할 수 없습니다/.test(await late.page.getByTestId('rt-unavailable').innerText()));
  check('페이지 오류 없음', pageErrors.length === 0, pageErrors.slice(0, 3));
  console.log(`  (차단한 외부 요청 호스트: ${[...blocked].join(', ') || '없음'})`);
} catch (e) {
  console.log('ERROR', e.message.split('\n')[0], '| page errors:', JSON.stringify(pageErrors.slice(0, 5)));
  fail++;
} finally {
  await browser.close();
  await vite.close();
  await sb.close?.();
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
