// TACTICAL FINDER — users' ratings in the ranking. No network: ratings come from an in-memory lookup.
//   node .devtools/test-tactical-finder-ratings.mjs        (writes data/audit/tactical-finder-ratings-test.json)
// Checks the adjustment math (shrink toward 3★, ±8 cap), that ratings only RE-ORDER the candidates that already match
// (never add or drop one), that unrated items are untouched, the SETUP & COMBO tier rule, the cache and the targets.
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const store = new Map();
globalThis.window = globalThis;
globalThis.Worker = class { postMessage() {} terminate() {} addEventListener() {} };
const et = new EventTarget();
Object.assign(globalThis, { addEventListener: (...a) => et.addEventListener(...a), removeEventListener: (...a) => et.removeEventListener(...a), dispatchEvent: (e) => et.dispatchEvent(e) });
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  if (!ok) console.log('FAIL —', name, typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 300));
};
const QUERIES = [
  '상대가 압박할 때 거리를 유지하면서 카운터하고 싶어.',
  '상대가 계속 뒤로 빠질 때 공격을 연결하고 싶어.',
  '클린치 상황에서 유리한 공격 기회를 만들고 싶어.',
  '상대의 테이크다운 시도를 방어한 뒤 유리한 포지션을 만들고 싶어.',
  '복싱에서 바디를 공격하는 펀치',
  '주짓수 초보가 먼저 배울 탈출 기술',
  '킥복싱 펀치 후 로우킥으로 끝나는 콤보',
  '잽으로 미끼를 던지고 크로스를 맞히는 셋업',
  '레슬링 기본 테이크다운 기술을 알려줘',
  '가드를 단단히 지키는 상대를 공략하고 싶어',
];

const server = await createServer({ root: APP, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const T = await server.ssrLoadModule('/src/lib/ratings/target.ts');
  const R = await server.ssrLoadModule('/src/lib/tacticalFinder/recommend.ts');
  const A = await server.ssrLoadModule('/src/lib/tacticalFinder/analyze.ts');
  const L = await server.ssrLoadModule('/src/lib/tacticalFinder/libraryFinder.ts');

  // ---- A. adjustment math
  const adj = (avg, count) => T.ratingAdjust({ avg, count });
  check('A1 평가 없음/0개 → 조정 없음', T.ratingAdjust(null) === null && T.ratingAdjust(undefined) === null && adj(5, 0) === null);
  check('A2 잘못된 평균(0, 6, NaN) → 무시', adj(0, 3) === null && adj(6, 3) === null && adj(NaN, 3) === null);
  check('A3 별 5개 1명 → +1 (적은 평가는 거의 안 움직임)', adj(5, 1).delta === 1, adj(5, 1));
  check('A4 평균 4.8 · 10명 → +5', adj(4.8, 10).delta === 5, adj(4.8, 10));
  check('A5 평균 5.0 · 50명 → +7', adj(5, 50).delta === 7, adj(5, 50));
  check('A6 아무리 많아도 최대 +8', adj(5, 100000).delta === 8);
  check('A7 평균 1.0 · 30명 → −7, 최소 −8', adj(1, 30).delta === -7 && adj(1, 100000).delta === -8, adj(1, 30));
  check('A8 평균 3.0 → 0 (보통은 순위 변화 없음)', [1, 10, 1000].every((n) => adj(3, n).delta === 0));
  let mono = true;
  for (let n = 1; n <= 60; n += 7) for (let v = 1; v < 5; v += 0.5) if (adj(v + 0.5, n).delta < adj(v, n).delta) mono = false;
  for (let n = 1; n < 60; n++) if (adj(4.5, n + 1).delta < adj(4.5, n).delta) mono = false;
  check('A9 평균·평가 수가 오를수록 조정이 줄지 않음 (단조)', mono);

  // ---- B. engine
  const base = (q, extra = {}) => R.runEngine(A.analyze(q), { ...R.DEFAULT_FILTERS, personal: false, count: 1000, ratings: false, ...extra }, 0);
  const withR = (q, map, extra = {}) => R.runEngine(A.analyze(q), { ...R.DEFAULT_FILTERS, personal: false, count: 1000, ...extra }, 0, { ratings: (t) => map.get(`${t.type}|${t.key}`) ?? null });
  const keys = (r) => ['techniques', 'setups', 'combos'].map((s) => r[s].map((x) => x.key));
  const sorted = (list) => list.every((x, i) => !i || list[i - 1].score >= x.score);
  const tid = (rec) => { const t = R.recTarget(rec); return t ? `${t.type}|${t.key}` : null; };
  const rows = [];
  for (const q of QUERIES) {
    const b = base(q);
    const errs = [];
    // B1 nobody rated anything → identical to ratings off
    const none = withR(q, new Map());
    if (JSON.stringify(keys(none)) !== JSON.stringify(keys(b)) || none.techniques.some((x, i) => x.score !== b.techniques[i].score)) errs.push('평가 없음인데 순위가 바뀜');
    if (none.ratingsApplied !== 0) errs.push('평가 없음인데 ratingsApplied > 0');
    // B2 boost the 3rd technique, sink the 1st, a single 5★ on the 5th, and rate an unrelated technique
    const T3 = b.techniques[2], T1 = b.techniques[0], T5 = b.techniques[4];
    const map = new Map();
    if (T3) map.set(tid(T3), { avg: 5, count: 40 });
    if (T1) map.set(tid(T1), { avg: 1, count: 40 });
    if (T5) map.set(tid(T5), { avg: 5, count: 1 });
    const outsider = ['bjj__armbar', 'boxing__jab', 'wrestling__basic-double-leg', 'kickboxing__low-kick'].map((id) => `technique|${id}`).find((k) => !b.techniques.some((x) => tid(x) === k));
    if (outsider) map.set(outsider, { avg: 5, count: 500 });
    const c = b.combos[1];
    if (c && tid(c)) map.set(tid(c), { avg: 4.9, count: 25 });
    const r = withR(q, map);
    // membership: exactly the same candidates in every list
    for (const s of ['techniques', 'setups', 'combos']) {
      const x = new Set(b[s].map((y) => y.key));
      const y = new Set(r[s].map((z) => z.key));
      if (x.size !== y.size || [...x].some((k) => !y.has(k))) errs.push(`${s}: 후보 집합이 바뀜`);
      if (!sorted(r[s])) errs.push(`${s}: 점수 순서가 아님`);
      if (r[s].some((z) => z.score > 100 || z.score < 0)) errs.push(`${s}: 점수 범위 밖`);
    }
    if (outsider && r.techniques.some((x) => tid(x) === outsider)) errs.push('목적과 무관한 기술이 평점 때문에 추천됨');
    const find = (list, key) => list.find((x) => x.key === key);
    if (T3) {
      const n3 = find(r.techniques, T3.key);
      if (!n3 || n3.score !== Math.min(100, T3.score + 7) || n3.ratingAdj?.delta !== 7 || n3.baseScore !== T3.score) errs.push(`3위 +7 아님 (${T3.score}→${n3?.score})`);
      if (r.techniques.indexOf(n3) > b.techniques.indexOf(T3)) errs.push('높은 평점인데 순위가 내려감');
      if (!n3?.reasons.some((x) => /사용자 평점 ★5\.0 \(40명\) → 순위 점수 \+7/.test(x))) errs.push('평점 근거 문구 없음');
    }
    if (T1) {
      const n1 = find(r.techniques, T1.key);
      if (!n1 || n1.score !== Math.max(0, T1.score - 7)) errs.push(`1위 −7 아님 (${T1.score}→${n1?.score})`);
      if (r.techniques.indexOf(n1) < b.techniques.indexOf(T1)) errs.push('낮은 평점인데 순위가 올라감');
    }
    if (T5 && find(r.techniques, T5.key)?.score !== Math.min(100, T5.score + 1)) errs.push('별 5개 1명 → +1 아님');
    if (c && tid(c)) {
      const nc = find(r.combos, c.key);
      if (!nc?.ratingAdj || nc.score !== Math.min(100, c.score + nc.ratingAdj.delta)) errs.push('콤보(순서 키) 평점 미반영');
    }
    // unrated cards keep their score
    const rated = new Set(map.keys());
    if (r.techniques.some((x) => !rated.has(tid(x)) && x.score !== b.techniques.find((y) => y.key === x.key).score)) errs.push('평가 없는 카드 점수가 바뀜');
    // B3 the toggle off → exactly the base ranking even with ratings available
    const off = withR(q, map, { ratings: false });
    if (JSON.stringify(keys(off)) !== JSON.stringify(keys(b))) errs.push('평점 반영 끔인데 순위가 바뀜');
    // B4 the page fetches ratings for the cards it shows (and a margin below)
    const shown = R.runEngine(A.analyze(q), { ...R.DEFAULT_FILTERS, personal: false, count: 5 }, 0, { ratings: () => null });
    const tset = new Set((shown.ratingTargets ?? []).map((t) => `${t.type}|${t.key}`));
    const need = [...shown.techniques, ...shown.setups, ...shown.combos].map(tid).filter(Boolean);
    if (need.some((k) => !tset.has(k))) errs.push('보이는 카드의 평점 대상이 요청 목록에 없음');
    const moved = T3 ? b.techniques.indexOf(T3) - r.techniques.findIndex((x) => x.key === T3.key) : 0;
    rows.push({ query: q, ok: !errs.length, errors: errs, boostedMovedUp: moved, candidates: b.techniques.length });
    check(`B ${q}`, !errs.length, errs);
  }

  // ---- C. cache follows the ratings version
  const q = QUERIES[0];
  const lookupA = () => null;
  const c1 = R.findTactics(q, { personal: false }, 0, { ratings: lookupA, ratingsVersion: 1 });
  const top = c1.techniques[1];
  const m2 = new Map([[tid(top), { avg: 5, count: 200 }]]);
  const c2 = R.findTactics(q, { personal: false }, 0, { ratings: (t) => m2.get(`${t.type}|${t.key}`) ?? null, ratingsVersion: 1 });
  check('C1 같은 평점 버전 → 캐시 결과', c2.cached === true);
  const c3 = R.findTactics(q, { personal: false }, 0, { ratings: (t) => m2.get(`${t.type}|${t.key}`) ?? null, ratingsVersion: 2 });
  check('C2 평점 버전이 바뀌면 다시 계산 → 반영', c3.cached === false && c3.techniques.find((x) => x.key === top.key)?.ratingAdj?.delta === 8, c3.techniques.map((x) => [x.key, x.score]));
  const c4 = R.findTactics(q, { personal: false, ratings: false }, 0, { ratings: (t) => m2.get(`${t.type}|${t.key}`) ?? null, ratingsVersion: 3 });
  check('C3 평점 끔 → 조정 없음', c4.techniques.every((x) => !x.ratingAdj));

  // ---- D. SETUP & COMBO FINDER: ratings re-order inside a tier, never across tiers
  const lq = '더블렉을 위한 셋업';
  const lb = L.searchLibrary(lq);
  const all = [...lb.library];
  const byTier = (t) => all.filter((h) => h.tier === t);
  const tiers = [...new Set(all.map((h) => h.tier))].sort();
  const lowTier = tiers.at(-1);
  const victim = byTier(lowTier).filter((h) => T.ratingTarget(h.kind, h.steps.map((st) => st.techniqueId))).at(-1);
  const lmap = new Map();
  const lt = (h) => {
    const t = (h.steps.every((s) => s.techniqueId) && h.steps.length > 1) ? `${h.kind}|${h.steps.map((s) => s.techniqueId).join('>')}` : null;
    return t;
  };
  check('D0 라이브러리 결과에 여러 단계가 있음 (검증 가능)', tiers.length >= 2 && victim, { tiers, n: all.length });
  if (victim) {
    const vt = T.ratingTarget(victim.kind, victim.steps.map((s) => s.techniqueId));
    lmap.set(`${vt.type}|${vt.key}`, { avg: 5, count: 1000 });
    const lr = L.searchLibrary(lq, { ratings: (t) => lmap.get(`${t.type}|${t.key}`) ?? null });
    const after = lr.library;
    const vi = after.findIndex((h) => h.key === victim.key);
    check('D1 별점 최고라도 더 직접적인 단계보다 위로 안 감', after.slice(0, vi).every((h) => h.tier <= victim.tier) && after.slice(vi + 1).every((h) => h.tier >= victim.tier), after.map((h) => `${h.key}:t${h.tier}`).slice(0, 12));
    check('D2 같은 단계 안에서는 위로 올라감 + 근거 문구', vi <= all.findIndex((h) => h.key === victim.key) && after[vi].ratingAdj?.delta === 8 && after[vi].reasons.some((x) => /사용자 평점/.test(x)));
    check('D3 관련도 숫자(목적 일치)는 평점으로 바뀌지 않음', after[vi].relevance === victim.relevance);
    check('D4 같은 결과 집합', new Set(after.map((h) => h.key)).size === new Set(all.map((h) => h.key)).size && after.every((h) => all.some((x) => x.key === h.key)));
    check('D5 평점 요청 대상 목록 제공', (lr.ratingTargets ?? []).some((t) => t.key === vt.key));
  }

  // ---- E. 정렬 옵션 (리뷰 많은 순 / 평점 높은 순)
  {
    const items = Array.from({ length: 80 }, (_, i) => ({ id: `i${i}` }));
    const sm = new Map([
      ['i5', { avg: 4.8, count: 40 }],
      ['i9', { avg: 5, count: 1 }],
      ['i2', { avg: 3.5, count: 60 }],
      ['i7', { avg: 4.8, count: 40 }],
      ['i70', { avg: 5, count: 9999 }],
    ]);
    const of = (x) => sm.get(x.id) ?? null;
    const ids = (l) => l.map((x) => x.id);
    const rv = T.sortByRatings(items, 'reviews', of);
    const rt = T.sortByRatings(items, 'rating', of);
    check('E1 추천순 → 그대로', T.sortByRatings(items, 'recommended', of) === items);
    check('E2 리뷰 많은 순: 리뷰 수 → 같으면 평점 → 같으면 추천순', JSON.stringify(ids(rv).slice(0, 4)) === JSON.stringify(['i2', 'i5', 'i7', 'i9']), ids(rv).slice(0, 5));
    check('E3 평점 높은 순: 별 5개 1명은 4.8점 40명보다 아래 (당긴 평균)', JSON.stringify(ids(rt).slice(0, 4)) === JSON.stringify(['i5', 'i7', 'i2', 'i9']), ids(rt).slice(0, 5));
    check('E4 평가 없는 항목은 평가된 항목 뒤, 추천순 유지', JSON.stringify(ids(rv).slice(4, 8)) === JSON.stringify(['i0', 'i1', 'i3', 'i4']));
    check('E5 상위 60개 밖 항목은 리뷰가 많아도 끌어올리지 않음', ids(rv).indexOf('i70') === 70 && rv.length === 80);

    const q = QUERIES[0];
    const b = base(q);
    const cand = b.techniques;
    const em = new Map();
    const pick = (i) => cand[i] && tid(cand[i]);
    if (pick(4)) em.set(pick(4), { avg: 4.0, count: 50 });
    if (pick(1)) em.set(pick(1), { avg: 4.9, count: 20 });
    if (pick(6)) em.set(pick(6), { avg: 5.0, count: 2 });
    const far = cand.length > 75 ? pick(75) : null;
    if (far) em.set(far, { avg: 5, count: 500 });
    const lk = (t) => em.get(`${t.type}|${t.key}`) ?? null;
    const sr = withR(q, em, { sort: 'reviews', ratings: false });
    const sg = withR(q, em, { sort: 'rating', ratings: false });
    const top3 = (r) => r.techniques.slice(0, 3).map((x) => x.key);
    check('E6 엔진 리뷰 많은 순: 50명 → 20명 → 2명', JSON.stringify(top3(sr)) === JSON.stringify([cand[4].key, cand[1].key, cand[6].key]), top3(sr));
    check('E7 엔진 평점 높은 순: 4.9(20명) → 4.0(50명) → 5.0(2명)', JSON.stringify(top3(sg)) === JSON.stringify([cand[1].key, cand[4].key, cand[6].key]), top3(sg));
    const same = (x, y) => x.length === y.length && x.every((k) => y.includes(k));
    check('E8 정렬해도 후보 집합은 같음', ['techniques', 'setups', 'combos'].every((sct) => same(sr[sct].map((x) => x.key), b[sct].map((x) => x.key))));
    check('E9 평점 반영 끔 + 정렬 → 점수 조정은 없음', sr.techniques.every((x) => !x.ratingAdj));
    check('E10 정렬 안내 문구', sr.notices.some((n) => /리뷰 많은 순: 목적에 맞는 상위 60개 후보/.test(n.text)));
    if (far) check('E11 상위 60개 밖 후보는 리뷰 500개여도 앞으로 오지 않음', sr.techniques.findIndex((x) => tid(x) === far) >= 60);
    else check('E11 (후보 75개 미만 — 범위 밖 검사는 단위 테스트 E5로 대신)', true);
    const none = withR(q, new Map(), { sort: 'reviews' });
    check('E12 평가된 후보 없음 → 추천순 그대로 + 안내', JSON.stringify(none.techniques.map((x) => x.key)) === JSON.stringify(b.techniques.map((x) => x.key)) && none.notices.some((n) => /추천순과 같습니다/.test(n.text)));
    const shown = R.runEngine(A.analyze(q), { ...R.DEFAULT_FILTERS, personal: false, count: 5, sort: 'reviews' }, 0, { ratings: () => null });
    // (ratings are keyed by canonical id, so two cards of the same move share one target)
    const want60 = new Set(cand.slice(0, 60).map(tid).filter(Boolean));
    const got = new Set((shown.ratingTargets ?? []).map((t) => `${t.type}|${t.key}`));
    check('E13 정렬 중에는 상위 60개 후보 평점을 모두 요청', [...want60].every((k) => got.has(k)), { want: want60.size, got: got.size });
    const k1 = R.findTactics(q, { personal: false, ratings: false, sort: 'reviews' }, 0, { ratings: lk, ratingsVersion: 10 });
    const k2 = R.findTactics(q, { personal: false, ratings: false, sort: 'reviews' }, 0, { ratings: lk, ratingsVersion: 11 });
    check('E14 평점 반영 끔이어도 정렬 중엔 평점 버전이 바뀌면 다시 계산', k1.cached === false && k2.cached === false);

    const lr = L.searchLibrary('더블렉을 위한 셋업');
    const lib = lr.library;
    const lm = new Map();
    const ltid = (h) => { const t = T.ratingTarget(h.kind, h.steps.map((st) => st.techniqueId)); return t ? `${t.type}|${t.key}` : null; };
    const last = [...lib].reverse().find((h) => ltid(h));
    if (last) lm.set(ltid(last), { avg: 4.5, count: 30 });
    const ls = L.searchLibrary('더블렉을 위한 셋업', { ratings: (t) => lm.get(`${t.type}|${t.key}`) ?? null, sort: 'reviews', adjust: false });
    check('E15 SETUP & COMBO: 리뷰 많은 순이면 평가된 항목이 묶음 맨 앞', last && ls.library[0].key === last.key, ls.library.slice(0, 3).map((h) => h.key));
    check('E16 SETUP & COMBO: 정렬해도 같은 결과 집합 + 평점 반영 끔이면 조정 없음', same(ls.library.map((h) => h.key), lib.map((h) => h.key)) && ls.library.every((h) => !h.ratingAdj));
    check('E17 SETUP & COMBO: 정렬 안내 문구', ls.notices.some((n) => /리뷰 많은 순: 각 묶음 안에서/.test(n.text)));
  }

  const report = { generatedBy: '.devtools/test-tactical-finder-ratings.mjs', at: new Date().toISOString(), passed: results.filter((r) => r.ok).length, total: results.length, engine: rows, results };
  fs.writeFileSync(path.join(APP, 'data/audit/tactical-finder-ratings-test.json'), JSON.stringify(report, null, 1) + '\n');
  console.log(`boosted (+7) 3rd technique moved up by: ${rows.map((r) => r.boostedMovedUp).join(', ')}`);
  console.log(`\n${report.passed}/${report.total} passed`);
  process.exitCode = report.passed === report.total ? 0 : 1;
} finally {
  await server.close();
}
