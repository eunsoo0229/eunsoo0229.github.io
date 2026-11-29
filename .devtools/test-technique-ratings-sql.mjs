// Migration 0068 (기술·콤보·셋업 별점·리뷰) — runs the REAL SQL in PGlite with a minimal stand-in for Supabase's auth
// schema (auth.users, auth.uid() from a session setting, anon / authenticated roles) and the 0001 profiles table, then
// checks RLS, column grants, constraints, the nickname trigger and the summary view as two users and a visitor.
//   (cd <scratch> && npm i @electric-sql/pglite@0.2.17)
//   PGLITE_DIR=<scratch>/node_modules node .devtools/test-technique-ratings-sql.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const APP = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = process.env.PGLITE_DIR;
if (!dir) {
  console.log('NOT TESTED — set PGLITE_DIR to a node_modules folder containing @electric-sql/pglite');
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(path.join(dir, '@electric-sql/pglite/dist/index.js')).href);
const db = new PGlite();
const results = [];
const check = (name, pass, detail = '') => (results.push(pass), console.log((pass ? 'PASS' : 'FAIL') + ' — ' + name + (detail !== '' ? ' :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 260) : '')));

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';
const U3 = '33333333-3333-3333-3333-333333333333';
try {
  await db.exec(fs.readFileSync(path.join(APP, 'supabase/migrations/0001_profiles.sql'), 'utf8'));
  await db.exec(`grant select, insert, update, delete on public.profiles to authenticated;`);
  await db.exec(`insert into auth.users values ('${U1}', 'a@x.test', '{"nickname":"알파"}'), ('${U2}', 'b@x.test', '{"nickname":"브라보"}'), ('${U3}', 'c@x.test', null);`);
  await db.exec(`delete from public.profiles where user_id = '${U3}';`); // a user without a profile row
  await db.exec(fs.readFileSync(path.join(APP, 'supabase/migrations/0068_technique_ratings.sql'), 'utf8'));
  check('[0] 0001 + 0068 실행', true);
  await db.exec(fs.readFileSync(path.join(APP, 'supabase/migrations/0068_technique_ratings.sql'), 'utf8'));
  check('[0b] 0068을 다시 실행해도 안전', true);
} catch (e) {
  check('[0] 마이그레이션 실행', false, e.message);
  process.exit(1);
}

async function as(role, uid, query) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${role};`);
  try {
    const r = await db.query(query);
    return { ok: true, rows: r.rows };
  } catch (e) {
    return { ok: false, error: e.message };
  } finally {
    await db.exec('reset role;');
  }
}
const ins = (type, key, rating, body = '', extra = '') => `insert into public.technique_ratings (target_type, target_key, rating, body${extra ? ', ' + extra.split('=')[0] : ''}) values ('${type}', '${key}', ${rating}, '${body}'${extra ? ", '" + extra.split('=')[1] + "'" : ''}) returning *`;

let r = await as('authenticated', U1, ins('technique', 'kickboxing__jab', 5, '  거리 재기에 최고  '));
check('[1] 로그인 사용자 리뷰 작성 (별 5 + 글)', r.ok && r.rows[0].rating === 5, r.error ?? '');
check('[1b] 닉네임은 서버가 프로필에서 채움 / 글 앞뒤 공백 정리', r.ok && r.rows[0].nickname === '알파' && r.rows[0].body === '거리 재기에 최고' && r.rows[0].user_id === U1, r.rows?.[0]);
r = await as('authenticated', U1, ins('technique', 'kickboxing__jab', 4));
check('[2] 같은 대상에 두 번째 리뷰 → 거부 (한 사람 한 개)', !r.ok, r.error ?? '');
r = await as('authenticated', U2, `insert into public.technique_ratings (target_type, target_key, rating, body, nickname) values ('technique', 'kickboxing__jab', 4, '', '알파') returning nickname`);
check('[3] 남의 닉네임으로 쓰기 → 칸 권한 없음으로 거부', !r.ok, r.error ?? '');
r = await as('authenticated', U2, `insert into public.technique_ratings (target_type, target_key, rating, user_id) values ('technique', 'boxing__cross', 3, '${U1}')`);
check('[4] 남의 user_id로 쓰기 → 거부', !r.ok, r.error ?? '');
r = await as('authenticated', U2, ins('technique', 'kickboxing__jab', 4, '좋음'));
check('[5] 다른 사용자는 같은 대상에 자기 리뷰 작성', r.ok && r.rows[0].nickname === '브라보', r.error ?? '');
r = await as('authenticated', U3, ins('technique', 'kickboxing__jab', 3));
check('[5b] 프로필 없는 사용자 → 닉네임 "회원"', r.ok && r.rows[0].nickname === '회원', r.error ?? r.rows?.[0]);
r = await as('anon', null, ins('technique', 'kickboxing__jab', 5));
check('[6] 로그인 안 한 방문자 쓰기 → 거부', !r.ok, r.error ?? '');
r = await as('anon', null, `select target_key, rating_avg, rating_count from public.technique_rating_summary where target_key = 'kickboxing__jab'`);
check('[7] 방문자도 평균·개수 읽기 (5+4+3 → 4.0, 3개)', r.ok && Number(r.rows[0]?.rating_avg) === 4 && r.rows[0]?.rating_count === 3, r.rows ?? r.error);
r = await as('anon', null, `select nickname, rating, body from public.technique_ratings where target_key = 'kickboxing__jab' order by rating desc`);
check('[7b] 방문자도 리뷰 글 읽기 (공개)', r.ok && r.rows.length === 3, r.rows ?? r.error);

r = await as('authenticated', U1, `update public.technique_ratings set rating = 2, body = '다시 생각해 보니 보통' where target_key = 'kickboxing__jab' returning rating, body`);
check('[8] 자기 리뷰 수정 (별점·글)', r.ok && r.rows.length === 1 && r.rows[0].rating === 2, r.error ?? r.rows);
r = await as('authenticated', U2, `update public.technique_ratings set rating = 1 where user_id = '${U1}' returning id`);
check('[9] 남의 리뷰 수정 → 0행 (RLS)', r.ok && r.rows.length === 0, r.error ?? r.rows);
r = await as('authenticated', U1, `update public.technique_ratings set target_key = 'boxing__cross' where user_id = '${U1}'`);
check('[10] 대상 바꾸기 → 칸 권한 없음으로 거부', !r.ok, r.error ?? '');
r = await as('authenticated', U1, `update public.technique_ratings set nickname = '운영자' where user_id = '${U1}'`);
check('[10b] 닉네임 바꾸기 → 거부', !r.ok, r.error ?? '');
r = await as('authenticated', U2, `delete from public.technique_ratings where user_id = '${U1}' returning id`);
check('[11] 남의 리뷰 삭제 → 0행', r.ok && r.rows.length === 0, r.error ?? r.rows);

for (const [name, q] of [
  ['별 0개', ins('technique', 'boxing__cross', 0)],
  ['별 6개', ins('technique', 'boxing__cross', 6)],
  ['글 1001자', ins('technique', 'boxing__cross', 4, 'a'.repeat(1001))],
  ['콤보인데 기술 하나', ins('combo', 'boxing__jab', 4)],
  ['기술인데 > 포함', ins('technique', 'boxing__jab>boxing__cross', 4)],
  ['허용 안 된 대상 종류', ins('video', 'boxing__jab', 4)],
  ['13단계 콤보', ins('combo', Array.from({ length: 13 }, (_, i) => `a${i}`).join('>'), 4)],
  ['키에 공백·따옴표', ins('technique', 'jab cross', 4)],
]) {
  r = await as('authenticated', U2, q);
  check(`[12] 제약: ${name} → 거부`, !r.ok, r.error ?? '');
}
r = await as('authenticated', U2, ins('combo', 'kickboxing__jab>wrestling__basic-double-leg', 5, '타격으로 시선 올리고 들어가기'));
check('[13] 콤보(순서 키) 리뷰', r.ok, r.error ?? '');
r = await as('authenticated', U2, ins('setup', 'kickboxing__jab>wrestling__basic-double-leg', 4));
check('[13b] 같은 순서라도 셋업은 별도 대상', r.ok, r.error ?? '');
r = await as('authenticated', U2, `delete from public.technique_ratings where target_type = 'setup' returning id`);
check('[14] 자기 리뷰 삭제', r.ok && r.rows.length === 1, r.error ?? r.rows);
r = await as('anon', null, `select target_type, target_key, rating_avg, rating_count from public.technique_rating_summary order by target_type`);
check('[15] 요약 뷰: 기술·콤보 따로, 삭제 반영', r.ok && r.rows.length === 2 && r.rows.find((x) => x.target_type === 'combo')?.rating_count === 1 && Number(r.rows.find((x) => x.target_type === 'technique')?.rating_avg) === 3, r.rows ?? r.error);
await db.exec(`delete from auth.users where id = '${U2}'`);
r = await as('anon', null, `select count(*)::int as n from public.technique_ratings where user_id = '${U2}'`);
check('[16] 계정 삭제 → 그 사람 리뷰도 삭제 (cascade)', r.ok && r.rows[0].n === 0, r.rows ?? r.error);

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
