import Icon from '../Icon';
import { useEffect, useMemo, useRef, useState } from 'react';
import MittRunner from './MittRunner';
import type { Stance } from './MittStage';
import { isTtsSupported, speak, stopSpeaking } from '../../lib/voice/tts';
import { buildPlaylist, recordComboSetSession, resolveSetItem, SET_ORDER_LABEL, type ComboSet, type PlayItem } from '../../lib/visualMitt/comboSets';

// 콤보 세트 실행 — 세트의 셋업·콤보를 차례로(또는 섞어서) 미트 엔진(MittRunner)으로 친다.
// 콤보마다 `repsPerCombo` 회 반복하고, 다음 콤보 전에는 휴식 시간만큼 카운트다운한다(첫 콤보는 5초 준비).
// 진행·완료는 사용자가 한 것을 그대로 기록할 뿐, 동작을 측정하지 않는다.

const STANCE_LABEL: Record<Stance, string> = { orthodox: '오소독스', southpaw: '사우스포' };

export default function ComboSetSession({ set, mode, initialStance, onExit }: { set: ComboSet; mode: 'voice' | 'text'; initialStance: Stance; onExit: () => void }) {
  const voice = mode === 'voice' && isTtsSupported();
  const items = useMemo(
    () =>
      set.items
        .map((ref, itemIndex) => ({ itemIndex, combo: resolveSetItem(ref) }))
        .filter((x): x is { itemIndex: number; combo: NonNullable<typeof x.combo> } => !!x.combo),
    [set]
  );
  const skippedCount = set.items.length - items.length;
  const [playlist, setPlaylist] = useState<PlayItem[]>(() => buildPlaylist(items, set.order, set.rounds));
  const [pos, setPos] = useState(0);
  const [stance, setStance] = useState<Stance>(initialStance);
  const [played, setPlayed] = useState<PlayItem[]>([]);
  const [stalled, setStalled] = useState(false); // the current combo was stopped before all reps
  const [ended, setEnded] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [run, setRun] = useState(0); // remount key for restarting the current combo
  const startedAt = useRef(Date.now());
  const current = playlist[pos];

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    if (!voice || ended || !current) return;
    speak(`${pos === 0 ? '첫' : '다음'} 콤보, ${current.combo.name}.`, { interrupt: true });
  }, [pos, run, voice, ended, current]);

  function finish(playedNow = played.length) {
    setEnded(true);
    stopSpeaking();
    if (voice) speak(`세트를 마쳤습니다. ${playedNow}개 콤보를 끝까지 쳤습니다.`);
  }

  function next(playedNow = played.length) {
    setStalled(false);
    if (pos + 1 >= playlist.length) finish(playedNow);
    else setPos(pos + 1);
  }

  if (!items.length) {
    return (
      <div className="card info-card" data-testid="mitt-set-session-empty">
        <p>이 세트에는 칠 수 있는 셋업·콤보가 없습니다 (원본이 지워졌을 수 있습니다).</p>
        <button className="btn btn-secondary" onClick={onExit}>
          돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="stack gap-1" data-testid="mitt-set-session" data-order={set.order}>
      <div className="section-title">
        <h2>
          <Icon name="glove" /> {set.name}
        </h2>
      </div>
      <p className="video-status-message" style={{ marginTop: -8 }}>
        콤보 세트 · {SET_ORDER_LABEL[set.order]} · 콤보마다 {set.repsPerCombo}회 · {set.rounds}라운드 · 휴식 {set.restSec}초 · {mode === 'voice' ? '음성 안내' : '글 안내'}
      </p>
      {skippedCount > 0 && <div className="ai-inline-warning">원본이 지워졌거나 칠 수 없는 항목 {skippedCount}개는 건너뜁니다.</div>}

      <div className="chip-row">
        {(['orthodox', 'southpaw'] as Stance[]).map((s) => (
          <button key={s} className={`chip ${stance === s ? 'active' : ''}`} onClick={() => setStance(s)} data-testid={`mitt-set-stance-${s}`}>
            {STANCE_LABEL[s]}
          </button>
        ))}
      </div>

      <ol className="mitt-set-queue" data-testid="mitt-set-queue">
        {playlist.map((p, i) => (
          <li key={`${p.round}-${i}`} className={i === pos && !ended ? 'mitt-set-queue__current' : i < pos || (ended && i <= pos) ? 'mitt-set-queue__done' : ''} data-testid="mitt-set-queue-item" data-current={i === pos && !ended ? 'true' : 'false'} data-item-index={p.itemIndex}>
            {set.rounds > 1 && i > 0 && playlist[i - 1].round !== p.round ? <span className="mitt-set-queue__round">{p.round}라운드</span> : null}
            {p.combo.name}
          </li>
        ))}
      </ol>

      {!ended && current && (
        <div className="card info-card" data-testid="mitt-set-current" data-pos={pos}>
          <h3 style={{ marginTop: 0 }}>
            {set.rounds > 1 ? `${current.round}/${set.rounds}라운드 · ` : ''}
            {pos + 1}/{playlist.length} · {current.combo.name}
          </h3>
          <p className="technique-row__sub" style={{ margin: '0 0 6px' }}>
            {current.combo.sourceLabel} · {current.combo.steps.map((s) => s.technique.name).join(' → ')}
          </p>
          <MittRunner
            key={`${pos}:${run}:${stance}`}
            combo={current.combo}
            repetitions={set.repsPerCombo}
            speed="normal"
            stance={stance}
            autoStart
            readySec={pos === 0 && run === 0 ? undefined : Math.max(2, set.restSec)}
            speakCallouts={voice}
            onLastRep={(i) => voice && !i.calledOut && speak('마지막 1회입니다.', { interrupt: false })}
            onDone={(r) => {
              if (r.finished) {
                setPlayed((list) => [...list, current]);
                next(played.length + 1);
              } else setStalled(true);
            }}
          />
          {stalled && <p className="video-status-message">이 콤보를 멈췄습니다. 다시 치거나 다음 콤보로 넘어가세요.</p>}
          <div className="modal-actions modal-actions--start" style={{ marginTop: 6 }}>
            <button className="btn btn-ghost btn-sm" disabled={pos === 0} onClick={() => { setStalled(false); setPos(pos - 1); }} data-testid="mitt-set-prev">
              <Icon name="prev" /> 이전 콤보
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => { setStalled(false); setRun((x) => x + 1); }} data-testid="mitt-set-restart">
              <Icon name="refresh" /> 이 콤보 다시
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => next()} data-testid="mitt-set-next">
              <Icon name="next" /> 다음 콤보
            </button>
            {set.order === 'random' && pos === 0 && played.length === 0 && (
              <button className="btn btn-ghost btn-sm" onClick={() => { setPlaylist(buildPlaylist(items, set.order, set.rounds)); setRun((x) => x + 1); }} data-testid="mitt-set-reshuffle">
                <Icon name="repeat" /> 다시 섞기
              </button>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => finish()} data-testid="mitt-set-end">
              <Icon name="stop" /> 세트 종료
            </button>
          </div>
        </div>
      )}

      {ended && (
        <div className="card info-card" data-testid="mitt-set-summary">
          <h3 style={{ marginTop: 0 }}>
            <Icon name="celebrate" /> 세트 요약
          </h3>
          <p>
            {playlist.length}개 중 <strong data-testid="mitt-set-played">{played.length}</strong>개 콤보를 {set.repsPerCombo}회씩 끝까지 쳤습니다.
          </p>
          {saved ? (
            <p className="video-status-message" data-testid="mitt-set-saved">
              훈련 기록에 저장했습니다.
            </p>
          ) : (
            <button
              className="btn btn-primary"
              disabled={played.length === 0}
              onClick={() => {
                const minutes = Math.round((Date.now() - startedAt.current) / 60000);
                setSaved(recordComboSetSession({ set, played, stance, minutes, finished: played.length === playlist.length }).id);
              }}
              data-testid="mitt-set-save-record"
            >
              훈련 기록에 저장
            </button>
          )}
          <div className="modal-actions modal-actions--start">
            <button className="btn btn-secondary" onClick={() => { setPlaylist(buildPlaylist(items, set.order, set.rounds)); setPos(0); setPlayed([]); setEnded(false); setSaved(null); setRun((x) => x + 1); startedAt.current = Date.now(); }} data-testid="mitt-set-again">
              <Icon name="repeat" /> 한 번 더
            </button>
            <button className="btn btn-ghost" onClick={onExit}>
              세트 목록으로
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
