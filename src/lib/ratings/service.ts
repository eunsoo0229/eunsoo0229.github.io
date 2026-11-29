import { useEffect, useState } from 'react';
import { supabase } from '../supabase/client';
import { targetId, type RatingSummary, type RatingTarget } from './target';

// 기술·콤보·셋업 별점·리뷰 (migration 0068 technique_ratings / technique_rating_summary).
// Reads work signed out (anyone can see averages and reviews); writes need a session and only touch the user's own
// row — the server fills nickname / author / timestamps and RLS + column grants enforce the rest.
// Nothing here is cached locally beyond the page session, and nothing is invented: no rating → no badge.

export { ratingTarget, targetId, type RatingTarget, type RatingTargetType, type RatingSummary } from './target';
export interface Review {
  id: string;
  userId: string;
  nickname: string;
  rating: number;
  body: string;
  createdAt: string;
  updatedAt: string;
}
export type RatingsResult<T> = { ok: true; data: T } | { ok: false; code: 'NOT_CONFIGURED' | 'NOT_SIGNED_IN' | 'UNAVAILABLE' | 'ERROR'; message: string };

export const REVIEW_MAX = 1000;

// ---- summaries: one batched request for every badge on screen
const summaries = new Map<string, RatingSummary | null>();
/** when each summary was last fetched — cards re-check on every new render (stale-while-revalidate), so ratings
 *  other people add show up on the next search instead of only after an app reload */
const fetchedAt = new Map<string, number>();
const REVALIDATE_MS = 2000;
const pending = new Map<string, RatingTarget>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;
/** bumps whenever any summary value changes — the recommendation cache keys on it */
let version = 0;
let unavailable = false;
/** the last summary request failed (offline, server error) — cleared by the next successful one */
let lastFailed = false;
const EVENT = 'martialdex:ratings-changed';

function emit() {
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** Missing table (migration not applied yet) / function → the feature is just hidden, never an error popup. */
function isMissing(err: { code?: string; message?: string } | null) {
  return !!err && (err.code === '42P01' || err.code === 'PGRST205' || err.code === 'PGRST202' || /does not exist|could not find the table/i.test(err.message ?? ''));
}

async function flush() {
  flushTimer = null;
  const run: Promise<void> = doFlush().finally(() => {
    if (flushing === run) flushing = null;
  });
  flushing = run;
  return run;
}

async function doFlush() {
  if (!supabase || unavailable || !pending.size) return;
  const batch = [...pending.values()];
  pending.clear();
  const keys = [...new Set(batch.map((t) => t.key))];
  for (let i = 0; i < keys.length; i += 40) {
    const chunk = keys.slice(i, i + 40);
    const { data, error } = await supabase.from('technique_rating_summary').select('target_type, target_key, rating_avg, rating_count').in('target_key', chunk);
    if (error) {
      if (isMissing(error)) unavailable = true;
      lastFailed = true;
      // leave them unknown (no badge) — a failed read is not "no ratings"
      for (const t of batch) if (chunk.includes(t.key)) summaries.delete(targetId(t));
      continue;
    }
    lastFailed = false;
    const found = new Map((data ?? []).map((r) => [`${r.target_type}|${r.target_key}`, { avg: Number(r.rating_avg), count: Number(r.rating_count) }]));
    for (const t of batch)
      if (chunk.includes(t.key)) {
        const next = found.get(targetId(t)) ?? null;
        const prev = summaries.get(targetId(t));
        if (prev === undefined ? next !== null : JSON.stringify(prev) !== JSON.stringify(next)) version++;
        summaries.set(targetId(t), next);
        fetchedAt.set(targetId(t), Date.now());
      }
  }
  emit();
}

function request(t: RatingTarget) {
  const id = targetId(t);
  if (pending.has(id) || Date.now() - (fetchedAt.get(id) ?? 0) < REVALIDATE_MS) return;
  pending.set(id, t);
  if (!flushTimer) flushTimer = setTimeout(() => void flush(), 30);
}

/** Synchronous read of what is already fetched (the ranking uses this; it never waits on the network). */
export function getSummary(t: RatingTarget): RatingSummary | null | undefined {
  return summaries.get(targetId(t));
}

export function ratingsVersion(): number {
  return version;
}

/** Fetches the summaries of many targets in batched requests and resolves when they are in (or failed). */
export async function fetchSummaries(targets: RatingTarget[]): Promise<void> {
  if (!supabase || unavailable) return;
  for (const t of targets) request(t);
  if (flushTimer) {
    clearTimeout(flushTimer);
    await flush();
  }
  // a flush already running may hold some of these targets (bounded: never spins on a settled promise)
  for (let i = 0; flushing && i < 5; i++) await flushing;
  if (pending.size) await flush();
}

/** Average + count for a target; undefined while loading or when unavailable, null when nobody rated it yet. */
export function useRatingSummary(t: RatingTarget | null): RatingSummary | null | undefined {
  const id = t ? targetId(t) : null;
  const [, tick] = useState(0);
  useEffect(() => {
    const on = () => tick((n) => n + 1);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  // every render re-checks (a new search often keeps the same card mounted); request() skips anything fetched in
  // the last REVALIDATE_MS, and its own update re-renders inside that window, so this cannot loop
  useEffect(() => {
    if (t) request(t);
  });
  return id ? summaries.get(id) : undefined;
}

export function ratingsAvailable(): boolean {
  return !!supabase && !unavailable;
}

/** Re-renders when ratings load or fail; false when they cannot be read right now. */
export function useRatingsReadable(): boolean {
  const [, tick] = useState(0);
  useEffect(() => {
    const on = () => tick((n) => n + 1);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return !!supabase && !unavailable && !lastFailed;
}

// ---- reviews
type Row = { id: string; user_id: string; nickname: string; rating: number; body: string; created_at: string; updated_at: string };
const toReview = (r: Row): Review => ({ id: r.id, userId: r.user_id, nickname: r.nickname, rating: r.rating, body: r.body, createdAt: r.created_at, updatedAt: r.updated_at });
const COLS = 'id, user_id, nickname, rating, body, created_at, updated_at';

function fail<T>(error: { code?: string; message?: string }): RatingsResult<T> {
  if (isMissing(error)) {
    unavailable = true;
    return { ok: false, code: 'UNAVAILABLE', message: '평점 기능을 아직 사용할 수 없습니다 (서버 준비 중).' };
  }
  return { ok: false, code: 'ERROR', message: `평점을 처리하지 못했습니다: ${error.message ?? '알 수 없는 오류'}` };
}

export async function listReviews(t: RatingTarget, limit = 30): Promise<RatingsResult<Review[]>> {
  if (!supabase) return { ok: false, code: 'NOT_CONFIGURED', message: '서버가 설정되지 않아 리뷰를 볼 수 없습니다.' };
  const { data, error } = await supabase.from('technique_ratings').select(COLS).eq('target_type', t.type).eq('target_key', t.key).order('updated_at', { ascending: false }).limit(limit);
  if (error) return fail(error);
  return { ok: true, data: (data as Row[]).map(toReview) };
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Writes (or rewrites) the signed-in user's own review. Only rating + body are ever sent. */
export async function saveReview(t: RatingTarget, rating: number, body: string): Promise<RatingsResult<Review>> {
  if (!supabase) return { ok: false, code: 'NOT_CONFIGURED', message: '서버가 설정되지 않아 평점을 남길 수 없습니다.' };
  const uid = await currentUserId();
  if (!uid) return { ok: false, code: 'NOT_SIGNED_IN', message: '로그인하면 평점을 남길 수 있습니다.' };
  const stars = Math.round(rating);
  if (!(stars >= 1 && stars <= 5)) return { ok: false, code: 'ERROR', message: '별점을 1–5개 중에서 골라 주세요.' };
  const text = body.trim().slice(0, REVIEW_MAX);
  const existing = await supabase.from('technique_ratings').select('id').eq('target_type', t.type).eq('target_key', t.key).eq('user_id', uid).maybeSingle();
  if (existing.error) return fail(existing.error);
  const res = existing.data
    ? await supabase.from('technique_ratings').update({ rating: stars, body: text }).eq('id', existing.data.id).select(COLS).single()
    : await supabase.from('technique_ratings').insert({ target_type: t.type, target_key: t.key, rating: stars, body: text }).select(COLS).single();
  if (res.error) return fail(res.error);
  fetchedAt.delete(targetId(t));
  request(t);
  return { ok: true, data: toReview(res.data as Row) };
}

export async function deleteReview(t: RatingTarget, id: string): Promise<RatingsResult<true>> {
  if (!supabase) return { ok: false, code: 'NOT_CONFIGURED', message: '서버가 설정되지 않았습니다.' };
  const { error } = await supabase.from('technique_ratings').delete().eq('id', id);
  if (error) return fail(error);
  fetchedAt.delete(targetId(t));
  request(t);
  return { ok: true, data: true };
}

/** For tests: forget cached summaries. */
export function resetRatingsCache() {
  summaries.clear();
  fetchedAt.clear();
  pending.clear();
  unavailable = false;
}
