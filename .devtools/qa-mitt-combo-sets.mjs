// QA: AI Visualizing Mitt — 콤보 세트. Headless Chrome against a local Vite server. No AI, no Supabase, no sign-up:
// the set uses 추천 콤보 (기술 DB, bundled) plus one combo-book combo and one tactic seeded into localStorage.
//   npx vite --port 5199 --strictPort &   then   node .devtools/qa-mitt-combo-sets.mjs
// Builds a set in the UI (order, reps, rounds, rest, reorder, remove), plays it in sequence order to the end,
// checks random order + reshuffle, deleted originals are skipped, edit/delete, and the training-history record.
import { chromium } from 'playwright-core';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:5199';
const OUT = process.env.OUT || '/tmp';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (n, p, d = '') => {
  if (!p) fails++;
  console.log(`${p ? 'PASS' : 'FAIL'} — ${n}${d !== '' ? ' :: ' + String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 300) : ''}`);
};

const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const now = new Date().toISOString();
  // A combo-book combo and a 상황별 전술 셋업 (same storage shape the app writes).
  await page.addInitScript((now) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('martialdex:combos', JSON.stringify([{ id: 'qa-combo-1', userId: null, name: 'QA 원투', description: '', techniqueIds: ['boxing__jab', 'boxing__cross'], createdAt: now, updatedAt: now }]));
    localStorage.setItem('martialdex:tactics', JSON.stringify([{ id: 'qa-tactic-1', userId: null, name: 'QA 압박 대응', situation: '상대가 전진 압박', techniqueIds: ['boxing__jab', 'boxing__cross'], feedback: null, feedbackGeneratedAt: null, createdAt: now, updatedAt: now }]));
  }, now);
  await page.goto(`${BASE}/#/coach/mitt?tab=sets`);
  await page.waitForSelector('[data-testid="mitt-sets"]', { timeout: 30000 });
  check('?tab=sets opens the 콤보 세트 tab', await page.locator('[data-testid="mitt-tab-sets"][aria-selected="true"]').count() === 1);

  // ---- build a set
  await page.click('[data-testid="mitt-set-new"]');
  await page.waitForSelector('[data-testid="mitt-set-editor"]');
  const keysOk = await page.evaluate(() => [localStorage.getItem('martialdex:combos'), localStorage.getItem('martialdex:tactics')].every(Boolean));
  const mineOpts = await page.locator('[data-testid="mitt-set-option"]').evaluateAll((els) => els.map((e) => ({ ref: e.dataset.ref, kind: e.dataset.kind })));
  check('picker lists my combo and my tactic', keysOk && mineOpts.some((o) => o.ref === 'qa-combo-1' && o.kind === 'combo') && mineOpts.some((o) => o.ref === 'tactic:qa-tactic-1' && o.kind === 'setup'), mineOpts);
  await page.click('[data-testid="mitt-set-filter-setup"]');
  const setupOnly = await page.locator('[data-testid="mitt-set-option"]').evaluateAll((els) => els.map((e) => e.dataset.kind));
  check('셋업만 filter shows only setups', setupOnly.length > 0 && setupOnly.every((k) => k === 'setup'), setupOnly);
  await page.click('[data-testid="mitt-set-filter-all"]');
  await page.click('[data-testid="mitt-set-option"][data-ref="qa-combo-1"] [data-testid="mitt-set-add"]');
  await page.click('[data-testid="mitt-set-option"][data-ref="tactic:qa-tactic-1"] [data-testid="mitt-set-add"]');
  await page.click('[data-testid="mitt-set-filter-db"]');
  await page.fill('[data-testid="mitt-set-search"]', 'jab');
  const dbRefs = await page.locator('[data-testid="mitt-set-option"]').evaluateAll((els) => els.map((e) => e.dataset.ref));
  check('추천 콤보 search finds DB combos', dbRefs.length >= 2 && dbRefs.every((r) => r.startsWith('db:')), dbRefs.slice(0, 5));
  await page.locator('[data-testid="mitt-set-option"] [data-testid="mitt-set-add"]').nth(0).click();
  await page.locator('[data-testid="mitt-set-option"] [data-testid="mitt-set-add"]').nth(1).click();
  // save without a name → error
  await page.click('[data-testid="mitt-set-save"]');
  check('save without a name is blocked with a message', (await page.locator('[data-testid="mitt-set-error"]').innerText()).includes('이름'));
  await page.fill('[data-testid="mitt-set-name"]', 'QA 라운드');
  let order = await page.locator('[data-testid="mitt-set-item"]').evaluateAll((els) => els.map((e) => e.dataset.ref));
  check('4 items in the order added', order.length === 4 && order[0] === 'qa-combo-1' && order[1] === 'tactic:qa-tactic-1', order);
  await page.locator('[data-testid="mitt-set-item-down"]').nth(0).click(); // combo ↓ → tactic first
  await page.locator('[data-testid="mitt-set-item-remove"]').nth(3).click(); // drop the last DB combo
  order = await page.locator('[data-testid="mitt-set-item"]').evaluateAll((els) => els.map((e) => e.dataset.ref));
  check('reorder + remove applied', order.length === 3 && order[0] === 'tactic:qa-tactic-1' && order[1] === 'qa-combo-1' && order[2].startsWith('db:'), order);
  await page.fill('[data-testid="mitt-set-reps"]', '1');
  await page.fill('[data-testid="mitt-set-rest"]', '0');
  await page.click('[data-testid="mitt-set-save"]');
  await page.waitForSelector('[data-testid="mitt-set-row"]');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('martialdex:mitt-combo-sets')));
  check('saved to martialdex:mitt-combo-sets with settings', stored.length === 1 && stored[0].name === 'QA 라운드' && stored[0].repsPerCombo === 1 && stored[0].restSec === 0 && stored[0].order === 'sequence' && stored[0].items.join() === order.join(), stored);
  check('row summarises the set', (await page.locator('[data-testid="mitt-set-row"]').innerText()).includes('3개 · 정한 순서대로 · 콤보마다 1회'));

  // ---- play in sequence order to the end
  await page.click('[data-testid="mitt-set-start"]');
  await page.waitForSelector('[data-testid="mitt-set-session"]');
  const queue = await page.locator('[data-testid="mitt-set-queue-item"]').evaluateAll((els) => els.map((e) => e.dataset.itemIndex));
  check('sequence queue = saved order', queue.join() === '0,1,2', queue);
  check('first combo is the tactic', (await page.locator('[data-testid="mitt-set-current"] h3').innerText()).includes('QA 압박 대응'));
  await page.screenshot({ path: path.join(OUT, 'mitt-set-session.png'), fullPage: true });
  const t0 = Date.now();
  await page.waitForSelector('[data-testid="mitt-set-summary"]', { timeout: 120000 });
  check('plays all 3 combos and reaches the summary on its own', (await page.locator('[data-testid="mitt-set-played"]').innerText()) === '3', `${Math.round((Date.now() - t0) / 1000)}s`);
  await page.click('[data-testid="mitt-set-save-record"]');
  await page.waitForSelector('[data-testid="mitt-set-saved"]');
  const hist = await page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!/history/i.test(k)) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        const list = Array.isArray(v) ? v : v?.entries;
        const e = list?.find?.((x) => x?.visualMitt?.comboName?.startsWith('콤보 세트'));
        if (e) return e;
      } catch {}
    }
    return null;
  });
  check('training history has the set entry', hist?.visualMitt?.comboName === '콤보 세트 · QA 라운드' && hist.completed === true, hist?.visualMitt);
  await page.screenshot({ path: path.join(OUT, 'mitt-set-summary.png'), fullPage: true });

  // ---- edit → random order, 2 rounds
  await page.locator('button:has-text("세트 목록으로")').click();
  await page.waitForSelector('[data-testid="mitt-set-row"]');
  await page.click('[data-testid="mitt-set-edit"]');
  await page.click('[data-testid="mitt-set-order-random"]');
  await page.fill('[data-testid="mitt-set-rounds"]', '2');
  await page.click('[data-testid="mitt-set-save"]');
  await page.waitForSelector('[data-testid="mitt-set-row"]');
  const afterEdit = await page.evaluate(() => JSON.parse(localStorage.getItem('martialdex:mitt-combo-sets')));
  check('edit updates the same set', afterEdit.length === 1 && afterEdit[0].id === stored[0].id && afterEdit[0].order === 'random' && afterEdit[0].rounds === 2, afterEdit);
  // random queues differ across reshuffles; every round has each item once; no back-to-back repeat
  await page.click('[data-testid="mitt-set-start"]');
  await page.waitForSelector('[data-testid="mitt-set-session"][data-order="random"]');
  const seen = new Set();
  let roundsOk = true;
  let noRepeat = true;
  for (let i = 0; i < 12; i++) {
    const q = await page.locator('[data-testid="mitt-set-queue-item"]').evaluateAll((els) => els.map((e) => e.dataset.itemIndex));
    seen.add(q.join());
    if (q.length !== 6 || q.slice(0, 3).sort().join() !== '0,1,2' || q.slice(3).sort().join() !== '0,1,2') roundsOk = false;
    for (let k = 1; k < q.length; k++) if (q[k] === q[k - 1]) noRepeat = false;
    await page.click('[data-testid="mitt-set-reshuffle"]');
  }
  check('random: 2 rounds × 3 items, each round complete', roundsOk);
  check('random: reshuffle changes the order', seen.size > 1, [...seen]);
  check('random: no combo twice in a row', noRepeat);
  await page.click('[data-testid="mitt-set-next"]');
  check('다음 콤보 moves on', (await page.locator('[data-testid="mitt-set-current"]').getAttribute('data-pos')) === '1');
  await page.click('[data-testid="mitt-set-end"]');
  check('세트 종료 shows the summary', await page.locator('[data-testid="mitt-set-summary"]').count() === 1);
  await page.locator('button:has-text("세트 목록으로")').click();

  // ---- a deleted original is skipped, not crashing
  await page.evaluate(() => localStorage.setItem('martialdex:tactics', '[]'));
  await page.reload();
  await page.waitForSelector('[data-testid="mitt-set-row"]', { timeout: 30000 });
  check('row reports the deleted item', (await page.locator('[data-testid="mitt-set-row"]').innerText()).includes('건너뜀'));
  await page.click('[data-testid="mitt-set-start"]');
  await page.waitForSelector('[data-testid="mitt-set-session"]');
  const q2 = await page.locator('[data-testid="mitt-set-queue-item"]').count();
  check('session skips the deleted tactic (2 items × 2 rounds)', q2 === 4, q2);
  check('session warns about the skipped item', (await page.locator('[data-testid="mitt-set-session"]').innerText()).includes('1개는 건너뜁니다'));
  await page.click('[data-testid="mitt-set-end"]');
  await page.locator('button:has-text("세트 목록으로")').click();

  // ---- delete the set
  page.once('dialog', (d) => d.accept());
  await page.click('[data-testid="mitt-set-delete"]');
  await sleep(200);
  const left = await page.evaluate(() => ({ sets: JSON.parse(localStorage.getItem('martialdex:mitt-combo-sets')).length, combos: JSON.parse(localStorage.getItem('martialdex:combos')).length }));
  check('delete removes the set but keeps the combo-book original', left.sets === 0 && left.combos === 1, left);

  // ---- mobile width: no horizontal overflow
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-testid="mitt-set-new"]');
  await page.waitForSelector('[data-testid="mitt-set-editor"]');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: path.join(OUT, 'mitt-set-editor-mobile.png'), fullPage: true });
  check('editor fits a 390px phone (no horizontal scroll)', overflow <= 1, overflow);
  check('no page errors', errors.length === 0, errors);
} finally {
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
