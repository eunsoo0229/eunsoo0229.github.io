import { canonicalTechniqueId } from '../techniqueCanonical';

// Pure rating helpers (no network) — shared by the ratings service, the badges and the recommendation engine.

export type RatingTargetType = 'technique' | 'combo' | 'setup';
export interface RatingTarget {
  type: RatingTargetType;
  key: string;
}
export interface RatingSummary {
  avg: number;
  count: number;
}
/** Synchronous lookup the engine ranks with: undefined = not fetched, null = nobody rated it. */
export type RatingLookup = (t: RatingTarget) => RatingSummary | null | undefined;

const KEY_PART = /^[A-Za-z0-9_.:-]{1,120}$/;

/** The rating target for a technique, or for an ordered sequence of techniques (all steps must be real DB ids). */
export function ratingTarget(kind: 'technique' | 'combo' | 'setup' | 'alternative', ids: (string | null)[]): RatingTarget | null {
  if (!ids.length || ids.some((x) => !x)) return null;
  const parts = (ids as string[]).map((id) => canonicalTechniqueId(id));
  if (parts.some((p) => !KEY_PART.test(p))) return null;
  if (kind === 'technique' || kind === 'alternative' || parts.length === 1) return parts.length === 1 ? { type: 'technique', key: parts[0] } : null;
  if (parts.length > 12) return null;
  return { type: kind === 'setup' ? 'setup' : 'combo', key: parts.join('>') };
}

export const targetId = (t: RatingTarget) => `${t.type}|${t.key}`;

// ---- how much ratings move the ranking
/** Prior: an unknown item is assumed average (3★) with the weight of 5 reviews — few reviews barely move it. */
export const RATING_PRIOR_MEAN = 3;
export const RATING_PRIOR_WEIGHT = 5;
/** The most ratings can add to / take from a 0–100 recommendation score. */
export const RATING_MAX_ADJUST = 8;

export interface RatingAdjust {
  avg: number;
  count: number;
  /** Bayesian (shrunk-toward-3★) average the adjustment is computed from */
  shrunk: number;
  /** points added to the 0–100 score, −RATING_MAX_ADJUST…+RATING_MAX_ADJUST */
  delta: number;
}

/** Score adjustment for a summary; null when nobody rated it (unrated items are neither boosted nor penalised). */
export function ratingAdjust(s: RatingSummary | null | undefined): RatingAdjust | null {
  if (!s || !(s.count > 0) || !(s.avg >= 1 && s.avg <= 5)) return null;
  const shrunk = (RATING_PRIOR_MEAN * RATING_PRIOR_WEIGHT + s.avg * s.count) / (RATING_PRIOR_WEIGHT + s.count);
  const delta = Math.round((RATING_MAX_ADJUST * (shrunk - RATING_PRIOR_MEAN)) / (5 - RATING_PRIOR_MEAN));
  return { avg: s.avg, count: s.count, shrunk: Math.round(shrunk * 100) / 100, delta: Math.max(-RATING_MAX_ADJUST, Math.min(RATING_MAX_ADJUST, delta)) };
}

export function ratingReason(r: RatingAdjust): string {
  const sign = r.delta > 0 ? `+${r.delta}` : String(r.delta);
  return `사용자 평점 ★${r.avg.toFixed(1)} (${r.count}명)${r.delta ? ` → 순위 점수 ${sign}` : ' — 평가 수가 적거나 보통이라 순위 변화 없음'}`;
}
