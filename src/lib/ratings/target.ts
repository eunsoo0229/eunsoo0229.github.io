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

// ---- explicit sort orders (정렬 옵션)
export type RatingSort = 'recommended' | 'reviews' | 'rating';
export const RATING_SORT_LABEL: Record<RatingSort, string> = { recommended: '추천순', reviews: '리뷰 많은 순', rating: '평점 높은 순' };
/** Only this many of the best-matching candidates are re-sorted — "most reviewed" must not surface unrelated items. */
export const RATING_SORT_POOL = 60;

/** Shrunk average used for "평점 높은 순" (one 5★ review does not beat forty 4.8★ reviews). */
export function shrunkAverage(s: RatingSummary): number {
  return (RATING_PRIOR_MEAN * RATING_PRIOR_WEIGHT + s.avg * s.count) / (RATING_PRIOR_WEIGHT + s.count);
}

/**
 * Re-sorts `list` (already in recommendation order) by reviews / rating. Rated items first; unrated items keep their
 * recommendation order after them. Only the first `pool` items take part; the rest follow unchanged.
 */
export function sortByRatings<T>(list: T[], mode: RatingSort, summaryOf: (item: T) => RatingSummary | null | undefined, pool = RATING_SORT_POOL): T[] {
  if (mode === 'recommended') return list;
  const head = list.slice(0, pool).map((item, i) => ({ item, i, s: summaryOf(item) || null }));
  head.sort((x, y) => {
    if (!!x.s !== !!y.s) return x.s ? -1 : 1;
    if (x.s && y.s) {
      const d = mode === 'reviews' ? y.s.count - x.s.count || shrunkAverage(y.s) - shrunkAverage(x.s) : shrunkAverage(y.s) - shrunkAverage(x.s) || y.s.count - x.s.count;
      if (d) return d;
    }
    return x.i - y.i; // ties and unrated: recommendation order
  });
  return [...head.map((h) => h.item), ...list.slice(pool)];
}
