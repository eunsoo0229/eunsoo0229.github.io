// AI Visualizing Mitt — 콤보 세트 (셋업·콤보 묶음). No network, in-memory localStorage.
//   node .devtools/test-mitt-combo-sets.mjs
// Checks: playlist order (sequence / random per round, no repeat at the round seam), shuffle keeps items,
// validation, save/update/delete + sanitising stored data, item options (book setup vs combo, tactics, DB),
// deleted originals resolve to null (skipped), and the training-history entry.
import path from 'node:path';
import { createServer } from 'vite';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const store = new Map();
globalThis.window = globalThis;
globalThis.Worker = class { postMessage() {} terminate() {} addEventListener() {} };
const et = new EventTarget();
Object.assign(globalThis, { addEventListener: (...a) => et.addEventListener(...a), removeEventListener: (...a) => et.removeEventListener(...a), dispatchEvent: (e) => et.dispatchEvent(e) });
if (typeof globalThis.CustomEvent === 'undefined') globalThis.CustomEvent = class extends Event { constructor(t, o) { super(t); this.detail = o?.detail; } };
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; }, clear: () => store.clear() };

let fails = 0;
let n = 0;
const check = (name, ok, detail = '') => {
  n++;
  if (!ok) {
    fails++;
    console.log('FAIL —', name, detail !== '' ? JSON.stringify(detail).slice(0, 300) : '');
  }
};
/** Deterministic random source. */
const seeded = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

const server = await createServer({ root: APP, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const S = await server.ssrLoadModule('/src/lib/visualMitt/comboSets.ts');
  const combos = await server.ssrLoadModule('/src/lib/visualMitt/combos.ts');
  const comboSvc = await server.ssrLoadModule('/src/lib/combo/service.ts');
  const tacticSvc = await server.ssrLoadModule('/src/lib/tactic/service.ts');
  const history = await server.ssrLoadModule('/src/lib/trainingHistory/service.ts');

  // ---- playlist
  const fake = (k) => ({ itemIndex: k, combo: { id: `c${k}`, name: `C${k}`, steps: [{ techniqueId: `t${k}` }] } });
  const items = [0, 1, 2, 3, 4].map(fake);
  const seq = S.buildPlaylist(items, 'sequence', 2);
  check('sequence: rounds × items, in order', seq.map((p) => p.itemIndex).join() === '0,1,2,3,4,0,1,2,3,4', seq.map((p) => p.itemIndex));
  check('sequence: round numbers', seq.map((p) => p.round).join() === '1,1,1,1,1,2,2,2,2,2');
  let differs = false;
  let seamRepeat = false;
  for (let seed = 1; seed < 400; seed++) {
    const r = S.buildPlaylist(items, 'random', 3, seeded(seed));
    for (let round = 1; round <= 3; round++) {
      const pass = r.filter((p) => p.round === round).map((p) => p.itemIndex).sort().join();
      if (pass !== '0,1,2,3,4') check(`random seed ${seed}: each round plays every item once`, false, r);
    }
    for (let i = 1; i < r.length; i++) if (r[i].itemIndex === r[i - 1].itemIndex) seamRepeat = true;
    if (r.slice(0, 5).map((p) => p.itemIndex).join() !== '0,1,2,3,4') differs = true;
  }
  check('random: order actually changes', differs);
  check('random: never the same item twice in a row (round seam)', !seamRepeat);
  check('random: single item still plays every round', S.buildPlaylist([fake(0)], 'random', 3).length === 3);
  const sh = S.shuffle([1, 2, 3, 4, 5, 6], seeded(7));
  check('shuffle keeps every element', [...sh].sort().join() === '1,2,3,4,5,6' && sh.length === 6, sh);
  const src = [1, 2, 3];
  S.shuffle(src, seeded(3));
  check('shuffle does not mutate input', src.join() === '1,2,3');

  // ---- validation
  const base = { name: '라운드 A', items: ['a', 'b'], order: 'sequence', repsPerCombo: 3, rounds: 1, restSec: 5 };
  check('valid set → null', S.validateComboSet(base) === null);
  check('empty name rejected', !!S.validateComboSet({ ...base, name: '  ' }));
  check('one item rejected', !!S.validateComboSet({ ...base, items: ['a'] }));
  check('31 items rejected', !!S.validateComboSet({ ...base, items: Array.from({ length: 31 }, (_, i) => `x${i}`) }));
  let threw = false;
  try {
    S.saveComboSet({ ...base, items: [] });
  } catch {
    threw = true;
  }
  check('saving an invalid set throws (nothing stored)', threw && S.listComboSets().length === 0);

  // ---- real items: combo book (setup + combo), tactic, DB
  const dbList = combos.listDbCombos();
  check('DB has combos to offer', dbList.length > 5, dbList.length);
  const jab = 'boxing__jab';
  const cross = combos.listVisualizableTechniques().find((t) => /cross/i.test(t.name) && t.id !== jab)?.id;
  check('fixture techniques exist', !!cross && !!combos.singleCombo(jab), cross);
  const bookCombo = combos.saveMittCombo('내 원투', [jab, cross], 'orthodox');
  const bookSetup = combos.saveMittCombo('잽 페인트 셋업', [jab, cross], 'orthodox', { type: 'setup', purpose: '가드 열기' });
  const tactic = tacticSvc.createTactic({ name: '압박 상대', situation: '상대가 전진 압박', techniqueIds: [jab, cross] });
  const opts = S.listSetItemOptions();
  const o = (ref) => opts.find((x) => x.ref === ref);
  check('book combo offered as 콤보', o(bookCombo.id)?.kind === 'combo' && o(bookCombo.id)?.group === 'book', o(bookCombo.id));
  check('book setup offered as 셋업', o(bookSetup.id)?.kind === 'setup', o(bookSetup.id));
  check('tactic offered as 셋업 with situation', o(S.tacticRef(tactic.id))?.kind === 'setup' && o(S.tacticRef(tactic.id))?.combo.sourceLabel.includes('상대가 전진 압박'), o(S.tacticRef(tactic.id))?.combo.sourceLabel);
  check('DB combos offered', opts.some((x) => x.group === 'db' && x.ref === dbList[0].id));
  check('every option has drawable steps', opts.every((x) => x.combo.steps.length > 0));

  // ---- save / update / delete
  const saved = S.saveComboSet({ ...base, name: '  라운드 A  ', items: [bookCombo.id, S.tacticRef(tactic.id), dbList[0].id, bookSetup.id], order: 'random', repsPerCombo: 2, rounds: 3, restSec: 0 });
  check('save trims name and keeps order/settings', saved.name === '라운드 A' && saved.order === 'random' && saved.items.length === 4 && saved.restSec === 0 && saved.rounds === 3, saved);
  check('listed after save', S.listComboSets().length === 1 && S.getComboSet(saved.id)?.id === saved.id);
  const upd = S.saveComboSet({ ...base, name: '라운드 B', items: [dbList[0].id, bookCombo.id] }, saved.id);
  check('update keeps id and createdAt', upd.id === saved.id && upd.createdAt === saved.createdAt && S.listComboSets().length === 1 && S.getComboSet(saved.id).name === '라운드 B');
  check('stored under a martialdex: key (account auto-sync)', [...store.keys()].includes('martialdex:mitt-combo-sets'));
  let events = 0;
  window.addEventListener('martialdex:mitt-combo-sets-changed', () => events++);
  const second = S.saveComboSet({ ...base, name: '둘째' });
  S.deleteComboSet(second.id);
  check('delete removes only that set', S.listComboSets().length === 1 && !S.getComboSet(second.id));
  check('change event fired on save and delete', events === 2, events);

  // ---- sanitising stored data (hand-edited / older / synced from another version)
  store.set('martialdex:mitt-combo-sets', JSON.stringify([{ id: 'x', name: 'n', items: ['a', 5, null, 'b'], order: 'weird', repsPerCombo: 999, rounds: -3, restSec: 'z' }, { nope: 1 }, 'bad']));
  const [clean, ...rest] = S.listComboSets();
  check('sanitise: bad entries dropped', rest.length === 0 && clean?.id === 'x');
  check('sanitise: non-string items dropped, values clamped', clean.items.join() === 'a,b' && clean.order === 'sequence' && clean.repsPerCombo === 20 && clean.rounds === 1 && clean.restSec === 0, clean);
  store.set('martialdex:mitt-combo-sets', '{not json');
  check('sanitise: corrupt JSON → empty list, no throw', S.listComboSets().length === 0);

  // ---- deleted originals
  check('resolve book combo', S.resolveSetItem(bookCombo.id)?.name === '내 원투');
  check('resolve tactic', S.resolveSetItem(S.tacticRef(tactic.id))?.name === '압박 상대');
  check('resolve DB combo', S.resolveSetItem(dbList[0].id)?.id === dbList[0].id);
  comboSvc.deleteCombo(bookCombo.id);
  tacticSvc.deleteTactic(tactic.id);
  check('deleted combo → null (skipped)', S.resolveSetItem(bookCombo.id) === null);
  check('deleted tactic → null (skipped)', S.resolveSetItem(S.tacticRef(tactic.id)) === null);
  check('unknown ref → null', S.resolveSetItem('db:nope') === null && S.resolveSetItem('missing') === null);

  // ---- training history
  const set = { ...base, id: 'set-1', items: [bookSetup.id, dbList[0].id], createdAt: '', updatedAt: '' };
  const played = [
    { round: 1, itemIndex: 0, combo: S.resolveSetItem(bookSetup.id) },
    { round: 1, itemIndex: 1, combo: dbList[0] },
  ];
  const entry = S.recordComboSetSession({ set, played, stance: 'southpaw', minutes: 0, finished: true });
  const got = history.listTrainingHistory?.() ?? [];
  const found = got.find?.((e) => e.id === entry.id) ?? entry;
  check('history: source visual_mitt, set name, stance', found.source === 'visual_mitt' && found.visualMitt?.comboName === '콤보 세트 · 라운드 A' && found.visualMitt?.stance === 'southpaw', found.visualMitt);
  check('history: every played step listed, techniques de-duplicated', found.visualMitt.stepTechniqueIds.length === played.reduce((a, p) => a + p.combo.steps.length, 0) && new Set(found.techniqueIds).size === found.techniqueIds.length, found.techniqueIds);
  check('history: minutes at least 1, user-reported', found.actualMinutes >= 1 && found.visualMitt.selfReported === true && /자세 측정 아님/.test(found.notes));
} finally {
  await server.close();
}
console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
