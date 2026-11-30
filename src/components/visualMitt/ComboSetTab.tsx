import Icon from '../Icon';
import { useMemo, useState } from 'react';
import { MITT_ROLE_LABEL } from '../../lib/visualMitt/combos';
import {
  deleteComboSet,
  listSetItemOptions,
  resolveSetItem,
  saveComboSet,
  SET_LIMITS,
  SET_ORDER_LABEL,
  useComboSets,
  validateComboSet,
  type ComboSet,
  type ComboSetInput,
  type SetItemOption,
  type SetOrder,
} from '../../lib/visualMitt/comboSets';

// 콤보 세트 탭 — 셋업·콤보를 골라 나만의 세트를 만들고, 순서(정한 순서 / 랜덤)·반복·라운드·휴식을 정해
// 미트 훈련으로 바로 시작한다.

const GROUP_LABEL: Record<SetItemOption['group'], string> = { book: '내 콤보 북', tactic: '상황별 전술 셋업', db: '추천 콤보 (기술 DB)' };
const KIND_LABEL = { setup: '셋업', combo: '콤보' } as const;
type Filter = 'all' | 'setup' | 'combo' | 'db';

const EMPTY: ComboSetInput = { name: '', items: [], order: 'sequence', repsPerCombo: 3, rounds: 1, restSec: 5 };

export default function ComboSetTab({ onStart }: { onStart: (setId: string) => void }) {
  const sets = useComboSets();
  const [editing, setEditing] = useState<{ id?: string; draft: ComboSetInput } | null>(null);

  if (editing) {
    return <ComboSetEditor initial={editing.draft} id={editing.id} onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />;
  }
  return (
    <div className="stack gap-1" data-testid="mitt-sets">
      <p className="video-status-message">
        셋업·콤보 여러 개를 묶어 나만의 콤보 세트를 만들고, 미트 훈련에서 정한 순서대로 또는 랜덤 순서로 연달아 칩니다.
      </p>
      <div className="modal-actions modal-actions--start">
        <button className="btn btn-primary" onClick={() => setEditing({ draft: { ...EMPTY } })} data-testid="mitt-set-new">
          <Icon name="plus" /> 새 콤보 세트
        </button>
      </div>
      {sets.length === 0 ? (
        <p className="video-status-message">아직 만든 콤보 세트가 없습니다.</p>
      ) : (
        sets.map((s) => <SetRow key={s.id} set={s} onStart={() => onStart(s.id)} onEdit={() => setEditing({ id: s.id, draft: { name: s.name, items: s.items, order: s.order, repsPerCombo: s.repsPerCombo, rounds: s.rounds, restSec: s.restSec } })} />)
      )}
    </div>
  );
}

function SetRow({ set, onStart, onEdit }: { set: ComboSet; onStart: () => void; onEdit: () => void }) {
  const resolved = set.items.map((ref) => resolveSetItem(ref));
  const playable = resolved.filter(Boolean).length;
  const missing = set.items.length - playable;
  return (
    <div className="technique-row" data-testid="mitt-set-row" data-set-id={set.id}>
      <div className="technique-row__main">
        <div className="technique-row__name">{set.name}</div>
        <div className="technique-row__sub">
          {playable}개 · {SET_ORDER_LABEL[set.order]} · 콤보마다 {set.repsPerCombo}회 · {set.rounds}라운드 · 휴식 {set.restSec}초
          {missing > 0 ? ` · 원본이 지워졌거나 칠 수 없는 항목 ${missing}개는 건너뜀` : ''}
        </div>
        <div className="technique-row__sub">{resolved.filter(Boolean).map((c) => c!.name).slice(0, 6).join(' / ')}{playable > 6 ? ` 외 ${playable - 6}개` : ''}</div>
      </div>
      <div className="technique-row__right">
        <button className="btn btn-primary btn-sm" disabled={playable === 0} onClick={onStart} data-testid="mitt-set-start">
          시작
        </button>
        <button className="btn btn-ghost btn-sm" onClick={onEdit} data-testid="mitt-set-edit">
          편집
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => window.confirm(`"${set.name}" 세트를 삭제할까요? (담긴 셋업·콤보 원본은 지워지지 않습니다)`) && deleteComboSet(set.id)}
          data-testid="mitt-set-delete"
          aria-label="세트 삭제"
        >
          <Icon name="trash" />
        </button>
      </div>
    </div>
  );
}

function NumberField({ label, value, range, unit, onChange, testId }: { label: string; value: number; range: readonly [number, number]; unit: string; onChange: (v: number) => void; testId: string }) {
  return (
    <label className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 12 }}>
      {label}
      <input
        type="number"
        className="select"
        style={{ width: 72 }}
        min={range[0]}
        max={range[1]}
        value={value}
        onChange={(e) => onChange(Math.max(range[0], Math.min(range[1], Math.round(Number(e.target.value) || range[0]))))}
        data-testid={testId}
      />
      {unit}
    </label>
  );
}

function ComboSetEditor({ initial, id, onCancel, onSaved }: { initial: ComboSetInput; id?: string; onCancel: () => void; onSaved: (s: ComboSet) => void }) {
  const [draft, setDraft] = useState<ComboSetInput>(initial);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const options = useMemo(() => listSetItemOptions(), []);
  const byRef = useMemo(() => new Map(options.map((o) => [o.ref, o])), [options]);
  const q = query.trim().toLowerCase();
  const shown = options.filter(
    (o) =>
      (filter === 'all' ? o.group !== 'db' : filter === 'db' ? o.group === 'db' : o.group !== 'db' && o.kind === filter) &&
      (!q || o.combo.name.toLowerCase().includes(q) || o.combo.steps.some((s) => [s.technique.name, s.technique.koreanName ?? ''].some((n) => n.toLowerCase().includes(q))))
  );
  const set = (patch: Partial<ComboSetInput>) => setDraft((d) => ({ ...d, ...patch }));
  const move = (i: number, d: -1 | 1) =>
    set({
      items: (() => {
        const n = [...draft.items];
        [n[i], n[i + d]] = [n[i + d], n[i]];
        return n;
      })(),
    });

  function save() {
    const problem = validateComboSet(draft);
    if (problem) return setError(problem);
    onSaved(saveComboSet(draft, id));
  }

  return (
    <div className="stack gap-1" data-testid="mitt-set-editor">
      <div className="card info-card">
        <h3 style={{ marginTop: 0 }}>{id ? '콤보 세트 편집' : '새 콤보 세트'}</h3>
        <input className="select" placeholder="세트 이름 (예: 압박 상대용 라운드)" value={draft.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} data-testid="mitt-set-name" />
        <div className="chip-row" style={{ marginTop: 8 }} role="radiogroup" aria-label="순서">
          {(['sequence', 'random'] as SetOrder[]).map((o) => (
            <button key={o} role="radio" aria-checked={draft.order === o} className={`chip ${draft.order === o ? 'active' : ''}`} onClick={() => set({ order: o })} data-testid={`mitt-set-order-${o}`}>
              <Icon name={o === 'random' ? 'repeat' : 'list'} /> {SET_ORDER_LABEL[o]}
            </button>
          ))}
        </div>
        <p className="technique-row__sub" style={{ margin: '4px 0 8px' }}>
          {draft.order === 'random' ? '라운드마다 순서를 새로 섞습니다 (같은 콤보가 라운드 경계에서 연속으로 나오지 않음).' : '아래 목록 순서대로 칩니다. 화살표로 순서를 바꿀 수 있습니다.'}
        </p>
        <div>
          <NumberField label="콤보마다 반복" value={draft.repsPerCombo} range={SET_LIMITS.reps} unit="회" onChange={(v) => set({ repsPerCombo: v })} testId="mitt-set-reps" />
          <NumberField label="라운드" value={draft.rounds} range={SET_LIMITS.rounds} unit="회" onChange={(v) => set({ rounds: v })} testId="mitt-set-rounds" />
          <NumberField label="콤보 사이 휴식" value={draft.restSec} range={SET_LIMITS.rest} unit="초" onChange={(v) => set({ restSec: v })} testId="mitt-set-rest" />
        </div>
      </div>

      <div className="card info-card" data-testid="mitt-set-selected">
        <h3 style={{ marginTop: 0 }}>담은 셋업·콤보 ({draft.items.length}/{SET_LIMITS.maxItems})</h3>
        {draft.items.length === 0 ? (
          <p className="video-status-message">아래 목록에서 ＋ 를 눌러 담으세요. 같은 콤보를 여러 번 담아도 됩니다.</p>
        ) : (
          <ol className="coach-class-steps">
            {draft.items.map((ref, i) => {
              const o = byRef.get(ref);
              const c = o?.combo ?? resolveSetItem(ref);
              return (
                <li key={`${ref}-${i}`} data-testid="mitt-set-item" data-ref={ref}>
                  {o && <span className="chip">{KIND_LABEL[o.kind]}</span>} {c ? c.name : <em>원본이 지워진 항목 (건너뜀)</em>}
                  <button className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="위로" data-testid="mitt-set-item-up">
                    <Icon name="chevron-up" />
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={i === draft.items.length - 1} onClick={() => move(i, 1)} aria-label="아래로" data-testid="mitt-set-item-down">
                    <Icon name="chevron-down" />
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => set({ items: draft.items.filter((_, j) => j !== i) })} aria-label="빼기" data-testid="mitt-set-item-remove">
                    <Icon name="close" />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {error && (
          <p className="ai-inline-warning" role="alert" data-testid="mitt-set-error">
            {error}
          </p>
        )}
        <div className="modal-actions modal-actions--start">
          <button className="btn btn-primary" onClick={save} data-testid="mitt-set-save">
            저장
          </button>
          <button className="btn btn-ghost" onClick={onCancel}>
            취소
          </button>
        </div>
      </div>

      <div className="card info-card" data-testid="mitt-set-picker">
        <div className="chip-row">
          {(
            [
              ['all', '내 셋업·콤보'],
              ['setup', '셋업만'],
              ['combo', '콤보만'],
              ['db', '추천 콤보 (기술 DB)'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)} data-testid={`mitt-set-filter-${k}`}>
              {label}
            </button>
          ))}
        </div>
        <input className="select filter-text-input" placeholder="이름·기술로 검색 (예: 잽, Double Leg)" value={query} onChange={(e) => setQuery(e.target.value)} data-testid="mitt-set-search" style={{ marginTop: 8 }} />
        <div className="stack gap-1" style={{ marginTop: 8, maxHeight: 360, overflow: 'auto' }}>
          {shown.length === 0 ? (
            <p className="video-status-message">
              {filter === 'db' ? '검색 결과가 없습니다.' : '담을 수 있는 셋업·콤보가 없습니다. 콤보 북·상황별 전술 셋업에서 먼저 만들거나 "추천 콤보"에서 고르세요.'}
            </p>
          ) : (
            shown.slice(0, 80).map((o) => (
              <div key={o.ref} className="technique-row" data-testid="mitt-set-option" data-ref={o.ref} data-kind={o.kind}>
                <div className="technique-row__main">
                  <div className="technique-row__name">
                    <span className="chip">{KIND_LABEL[o.kind]}</span> {o.combo.name}
                  </div>
                  <div className="technique-row__sub">
                    {GROUP_LABEL[o.group]} · {o.combo.steps.map((s) => MITT_ROLE_LABEL[s.role]).join(' → ')}
                  </div>
                </div>
                <div className="technique-row__right">
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={draft.items.length >= SET_LIMITS.maxItems}
                    onClick={() => {
                      setError(null);
                      set({ items: [...draft.items, o.ref] });
                    }}
                    data-testid="mitt-set-add"
                  >
                    ＋ 담기
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
