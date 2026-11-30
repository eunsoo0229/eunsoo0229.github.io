import { useEffect, useState } from 'react';
import { listMyCombos } from '../combo/service';
import type { Combo } from '../combo/types';
import { listMyTactics } from '../tactic/service';
import type { Tactic } from '../tactic/types';
import { STORAGE_REPLACED_EVENT } from '../storageEvents';
import { recordTrainingSession } from '../trainingHistory/service';
import { comboFromBook, listDbCombos, reviewConnections, stepsForIds, type MittCombo } from './combos';

// 콤보 세트 — 사용자가 셋업·콤보 여러 개를 묶어 미트 훈련에서 연달아 치는 묶음.
// 세트는 항목의 id 만 저장한다 (기술 데이터를 복사하지 않는다): 콤보 북 콤보/셋업, 상황별 전술 셋업,
// 기술 DB 추천 콤보. 원본을 고치면 세트에도 그대로 반영되고, 원본이 지워진 항목은 건너뛴다(목록에 표시).
// 저장: localStorage `martialdex:mitt-combo-sets` — 계정 자동 동기화(cloudSync/autoState.ts)가
// martialdex:* 키를 그대로 올리므로 새 테이블·마이그레이션이 필요 없다.

export type SetOrder = 'sequence' | 'random';
export const SET_ORDER_LABEL: Record<SetOrder, string> = { sequence: '정한 순서대로', random: '랜덤 순서' };

export interface ComboSet {
  id: string;
  name: string;
  /** Item refs: a combo-book id, `tactic:<id>` (상황별 전술 셋업) or `db:<…>` (기술 DB 추천 콤보). */
  items: string[];
  order: SetOrder;
  /** Repetitions of each combo before moving to the next. */
  repsPerCombo: number;
  /** Full passes through the set (random order is reshuffled every round). */
  rounds: number;
  /** Rest between combos, seconds (0 = straight on). */
  restSec: number;
  createdAt: string;
  updatedAt: string;
}

export const SET_LIMITS = { maxItems: 30, reps: [1, 20], rounds: [1, 10], rest: [0, 60] } as const;
const KEY = 'martialdex:mitt-combo-sets';
const CHANGED = 'martialdex:mitt-combo-sets-changed';

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(v) ? v : lo)));

function sanitize(raw: unknown): ComboSet | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<ComboSet>;
  if (typeof s.id !== 'string' || typeof s.name !== 'string' || !Array.isArray(s.items)) return null;
  return {
    id: s.id,
    name: s.name.slice(0, 60),
    items: s.items.filter((x): x is string => typeof x === 'string' && !!x).slice(0, SET_LIMITS.maxItems),
    order: s.order === 'random' ? 'random' : 'sequence',
    repsPerCombo: clamp(s.repsPerCombo ?? 3, SET_LIMITS.reps),
    rounds: clamp(s.rounds ?? 1, SET_LIMITS.rounds),
    restSec: clamp(s.restSec ?? 5, SET_LIMITS.rest),
    createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date(0).toISOString(),
    updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date(0).toISOString(),
  };
}

export function listComboSets(): ComboSet[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.map(sanitize).filter((s): s is ComboSet => !!s) : [];
  } catch {
    return [];
  }
}

function writeAll(list: ComboSet[]): void {
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(CHANGED));
}

export function getComboSet(id: string): ComboSet | null {
  return listComboSets().find((s) => s.id === id) ?? null;
}

export type ComboSetInput = Pick<ComboSet, 'name' | 'items' | 'order' | 'repsPerCombo' | 'rounds' | 'restSec'>;

/** Problems that block saving (empty name, fewer than 2 items) — null when it can be saved. */
export function validateComboSet(input: ComboSetInput): string | null {
  if (!input.name.trim()) return '세트 이름을 입력해 주세요.';
  if (input.items.length < 2) return '셋업·콤보를 2개 이상 담아 주세요.';
  if (input.items.length > SET_LIMITS.maxItems) return `한 세트에는 최대 ${SET_LIMITS.maxItems}개까지 담을 수 있습니다.`;
  return null;
}

/** Creates (no id) or updates a set; returns the saved set. Throws on invalid input (callers validate first). */
export function saveComboSet(input: ComboSetInput, id?: string): ComboSet {
  const problem = validateComboSet(input);
  if (problem) throw new Error(problem);
  const list = listComboSets();
  const now = new Date().toISOString();
  const prev = id ? list.find((s) => s.id === id) : undefined;
  const set = sanitize({ ...input, name: input.name.trim(), id: prev?.id ?? `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, createdAt: prev?.createdAt ?? now, updatedAt: now })!;
  writeAll(prev ? list.map((s) => (s.id === prev.id ? set : s)) : [set, ...list]);
  return set;
}

export function deleteComboSet(id: string): void {
  writeAll(listComboSets().filter((s) => s.id !== id));
}

/** Live list — follows saves in this tab, other tabs, and account sync replacing local data. */
export function useComboSets(): ComboSet[] {
  const [list, setList] = useState<ComboSet[]>(() => listComboSets());
  useEffect(() => {
    const refresh = () => setList(listComboSets());
    const onStorage = (e: StorageEvent) => (e.key === null || e.key === KEY) && refresh();
    window.addEventListener(CHANGED, refresh);
    window.addEventListener(STORAGE_REPLACED_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGED, refresh);
      window.removeEventListener(STORAGE_REPLACED_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return list;
}

// ---- items: what can go into a set

export type SetItemKind = 'setup' | 'combo';
export interface SetItemOption {
  ref: string;
  kind: SetItemKind;
  combo: MittCombo;
  /** Where it comes from, for the picker ("내 콤보 북", "상황별 전술 셋업", "추천 콤보"). */
  group: 'book' | 'tactic' | 'db';
}

export const tacticRef = (id: string) => `tactic:${id}`;

const isBookSetup = (c: Combo) => c.visualMittMeta?.type === 'setup' || c.sharedMeta?.kind === 'setup';

export function tacticToMitt(t: Tactic): MittCombo {
  const steps = stepsForIds(t.techniqueIds);
  const situation = t.situation.trim();
  return {
    id: tacticRef(t.id),
    name: t.name,
    source: 'saved',
    sourceLabel: `상황별 전술 셋업${situation ? ` · IF ${situation.slice(0, 40)}` : ''}`,
    steps,
    skipped: [],
    warnings: reviewConnections(steps),
  };
}

/** Everything the user can put in a set — only items with at least one step the mitt can draw. */
export function listSetItemOptions(): SetItemOption[] {
  const out: SetItemOption[] = [];
  for (const c of listMyCombos()) out.push({ ref: c.id, kind: isBookSetup(c) ? 'setup' : 'combo', combo: comboFromBook(c), group: 'book' });
  for (const t of listMyTactics()) out.push({ ref: tacticRef(t.id), kind: 'setup', combo: tacticToMitt(t), group: 'tactic' });
  for (const c of listDbCombos()) out.push({ ref: c.id, kind: 'combo', combo: c, group: 'db' });
  return out.filter((o) => o.combo.steps.length > 0);
}

/** The playable combo behind a ref — null when the original was deleted or nothing in it can be drawn. */
export function resolveSetItem(ref: string): MittCombo | null {
  let combo: MittCombo | null = null;
  if (ref.startsWith('tactic:')) {
    const t = listMyTactics().find((x) => x.id === ref.slice(7));
    combo = t ? tacticToMitt(t) : null;
  } else if (ref.startsWith('db:')) combo = listDbCombos().find((c) => c.id === ref) ?? null;
  else {
    const c = listMyCombos().find((x) => x.id === ref);
    combo = c ? comboFromBook(c) : null;
  }
  return combo && combo.steps.length ? combo : null;
}

// ---- playing order

export interface PlayItem {
  round: number;
  /** Index into the set's items (stable id for the UI). */
  itemIndex: number;
  combo: MittCombo;
}

/** Fisher–Yates with an injectable random source (tests). */
export function shuffle<T>(list: T[], random: () => number = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The full play order: every round plays each playable item once; random order reshuffles per round and never
 * starts a round with the item that ended the previous one (no back-to-back repeat at the seam).
 */
export function buildPlaylist(items: { itemIndex: number; combo: MittCombo }[], order: SetOrder, rounds: number, random: () => number = Math.random): PlayItem[] {
  const out: PlayItem[] = [];
  for (let r = 1; r <= rounds; r++) {
    let pass = order === 'random' ? shuffle(items, random) : [...items];
    const last = out[out.length - 1];
    if (order === 'random' && last && pass.length > 1 && pass[0].itemIndex === last.itemIndex) pass = [...pass.slice(1), pass[0]];
    out.push(...pass.map((p) => ({ round: r, itemIndex: p.itemIndex, combo: p.combo })));
  }
  return out;
}

/** One training-history entry for a set run (user-reported, like every mitt session). */
export function recordComboSetSession(input: { set: ComboSet; played: PlayItem[]; stance: 'orthodox' | 'southpaw'; minutes: number; finished: boolean }) {
  const steps = input.played.flatMap((p) => p.combo.steps.map((s) => s.techniqueId));
  const names = [...new Set(input.played.map((p) => p.combo.name))];
  return recordTrainingSession({
    curriculumId: null,
    dayNumber: null,
    techniqueIds: [...new Set(steps)],
    completed: input.finished,
    estimatedMinutes: Math.max(1, input.minutes),
    actualMinutes: Math.max(1, input.minutes),
    notes: `AI Visualizing Mitt · 콤보 세트 "${input.set.name}" (${SET_ORDER_LABEL[input.set.order]}) · ${input.played.length}개 콤보 × ${input.set.repsPerCombo}회 — ${names.slice(0, 8).join(', ')}${names.length > 8 ? ` 외 ${names.length - 8}개` : ''} (사용자 진행 기록 — 자세 측정 아님)`,
    source: 'visual_mitt',
    visualMitt: {
      comboId: null,
      comboName: `콤보 세트 · ${input.set.name}`,
      stepTechniqueIds: steps,
      completedSteps: steps.map((_, i) => i),
      repetitions: input.set.repsPerCombo,
      stance: input.stance,
      selfReported: true,
    },
  });
}
