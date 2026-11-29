import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth/AuthProvider';
import { REVIEW_MAX, deleteReview, listReviews, ratingsAvailable, saveReview, useRatingSummary, type RatingTarget, type Review } from '../../lib/ratings/service';
import '../../styles/ratings.css';

/** "★ 4.5 (12)" beside a title. Shows nothing while loading, when unavailable, or when nobody has rated yet. */
export function RatingBadge({ target }: { target: RatingTarget | null }) {
  const s = useRatingSummary(target);
  if (!target || !s) return null;
  return (
    <span className="rt-badge" data-testid="rt-badge" title={`평균 별점 ${s.avg.toFixed(1)} · 평가 ${s.count}개`} aria-label={`평균 별점 ${s.avg.toFixed(1)}점, 평가 ${s.count}개`}>
      <span aria-hidden="true">★</span> {s.avg.toFixed(1)} <span className="rt-badge__count">({s.count})</span>
    </span>
  );
}

function Stars({ value, onChange, size = 'md' }: { value: number; onChange?: (n: number) => void; size?: 'sm' | 'md' }) {
  if (!onChange)
    return (
      <span className={`rt-stars rt-stars--${size}`} aria-label={`별 ${value}개`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} aria-hidden="true" className={n <= value ? 'is-on' : ''}>
            ★
          </span>
        ))}
      </span>
    );
  return (
    <span className={`rt-stars rt-stars--${size} rt-stars--input`} role="radiogroup" aria-label="별점">
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`별 ${n}개`} className={n <= value ? 'is-on' : ''} onClick={() => onChange(n)} data-testid={`rt-star-${n}`}>
          ★
        </button>
      ))}
    </span>
  );
}

/** Rate + review panel (opens inside a card). Reviews are public — the form says so. */
export function ReviewPanel({ target, title }: { target: RatingTarget; title: string }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [stars, setStars] = useState(0);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const mine = reviews?.find((r) => r.userId === user?.id) ?? null;

  async function load() {
    const r = await listReviews(target);
    if (r.ok) {
      setReviews(r.data);
      setLoadErr(null);
      const m = r.data.find((x) => x.userId === user?.id);
      if (m) {
        setStars(m.rating);
        setBody(m.body);
      }
    } else setLoadErr(r.message);
  }
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.type, target.key, user?.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!stars) {
      setMsg({ tone: 'warn', text: '별점을 먼저 골라 주세요.' });
      return;
    }
    setBusy(true);
    const r = await saveReview(target, stars, body);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: 'warn', text: r.message });
    setMsg({ tone: 'ok', text: mine ? '리뷰를 고쳤습니다.' : '평점을 남겼습니다.' });
    void load();
  }
  async function remove() {
    if (!mine) return;
    setBusy(true);
    const r = await deleteReview(target, mine.id);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: 'warn', text: r.message });
    setStars(0);
    setBody('');
    setMsg({ tone: 'ok', text: '내 리뷰를 지웠습니다.' });
    void load();
  }

  if (!ratingsAvailable() || loadErr) {
    return (
      <div className="rt-panel" data-testid="rt-panel">
        <p className="rt-muted" data-testid="rt-unavailable">
          {loadErr ?? '평점 기능을 아직 사용할 수 없습니다.'}
        </p>
      </div>
    );
  }
  return (
    <div className="rt-panel" data-testid="rt-panel">
      {user ? (
        <form className="rt-form" onSubmit={submit}>
          <div className="rt-form__head">
            <span>{mine ? '내 평점 고치기' : `“${title}” 평가하기`}</span>
            <Stars value={stars} onChange={setStars} />
          </div>
          <label className="rt-sr" htmlFor={`rt-body-${target.type}-${target.key}`}>
            리뷰
          </label>
          <textarea
            id={`rt-body-${target.type}-${target.key}`}
            className="rt-textarea"
            rows={3}
            maxLength={REVIEW_MAX}
            placeholder="써 보니 어땠나요? (선택 · 공개됩니다)"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            data-testid="rt-body"
          />
          <div className="rt-form__foot">
            <span className="rt-muted rt-small">
              {body.length}/{REVIEW_MAX} · 닉네임과 함께 모두에게 공개됩니다
            </span>
            <span className="rt-form__actions">
              {mine && (
                <button type="button" className="tf-btn" onClick={remove} disabled={busy} data-testid="rt-delete">
                  지우기
                </button>
              )}
              <button type="submit" className="tf-btn tf-btn--primary" disabled={busy} data-testid="rt-submit">
                {mine ? '고치기' : '남기기'}
              </button>
            </span>
          </div>
          {msg && (
            <p className={`rt-msg rt-msg--${msg.tone}`} role="status" data-testid="rt-msg">
              {msg.text}
            </p>
          )}
        </form>
      ) : (
        <p className="rt-muted" data-testid="rt-login">
          <Link to="/login">로그인</Link>하면 별점과 리뷰를 남길 수 있습니다.
        </p>
      )}
      <div className="rt-list" data-testid="rt-list">
        {reviews === null ? (
          <p className="rt-muted">리뷰를 불러오는 중…</p>
        ) : reviews.length === 0 ? (
          <p className="rt-muted">아직 리뷰가 없습니다.</p>
        ) : (
          reviews.map((r) => (
            <article key={r.id} className="rt-review" data-testid="rt-review">
              <header>
                <Stars value={r.rating} size="sm" />
                <strong>{r.nickname}</strong>
                {r.userId === user?.id && <span className="rt-mine">내 리뷰</span>}
                <time className="rt-muted rt-small" dateTime={r.updatedAt}>
                  {new Date(r.updatedAt).toLocaleDateString()}
                </time>
              </header>
              {r.body && <p>{r.body}</p>}
            </article>
          ))
        )}
      </div>
    </div>
  );
}

/** Toggle button + panel, for card footers. */
export function ReviewToggle({ target, title }: { target: RatingTarget | null; title: string }) {
  const [open, setOpen] = useState(false);
  if (!target) return null;
  return (
    <>
      <button type="button" className={`tf-btn${open ? ' is-on' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="rt-toggle" data-target={`${target.type}|${target.key}`}>
        ★ 평점·리뷰
      </button>
      {open && (
        <div className="rt-panel-wrap">
          <ReviewPanel target={target} title={title} />
        </div>
      )}
    </>
  );
}
