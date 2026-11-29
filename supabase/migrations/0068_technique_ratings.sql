-- 기술·콤보·셋업 별점과 리뷰 (TACTICAL FINDER 추천 고도화의 첫 단계).
--
-- 사용자가 기술 하나, 또는 기술을 순서대로 이은 콤보·셋업에 별 1–5개와 짧은 글을 남긴다. 평균은 추천 카드의
-- 제목 옆에 "★ 4.5 (12)" 로 보인다 — 기술 상세를 열기 전에.
--
-- 대상은 앱의 기술 id 로만 가리킨다 (기술 DB 는 앱에 들어 있고 서버 테이블이 아니다):
--   technique      : 기술 id 하나                       예) kickboxing__jab
--   combo / setup  : 순서대로 이은 기술 id (> 로 구분)   예) kickboxing__jab>wrestling__basic-double-leg
-- 같은 순서의 콤보는 누가 저장했든 같은 대상이라 평점이 한 곳에 모인다.
--
-- 지켜야 할 것:
--   • 한 사람은 한 대상에 리뷰 하나 (다시 쓰면 고친다)
--   • 닉네임은 서버가 프로필에서 채운다 — 클라이언트가 보낸 이름은 무시 (남의 이름으로 쓰지 못함)
--   • 자기 리뷰만 쓰고·고치고·지운다. 고칠 수 있는 칸은 별점과 글뿐 (대상·작성자는 못 바꿈)
--   • 읽기는 누구나 (로그인 전에도 평균을 볼 수 있게) — 글은 공개된다는 점을 작성 화면에 적는다
--   • 평균·개수는 저장하지 않고 뷰에서 그때그때 계산 — 꾸며 낸 숫자가 들어갈 자리가 없다

create table if not exists public.technique_ratings (
  id uuid primary key default gen_random_uuid(),
  target_type text not null,
  target_key text not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nickname text not null default '',
  rating smallint not null,
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint technique_ratings_type check (target_type in ('technique', 'combo', 'setup')),
  -- technique: one id; combo/setup: 2–12 ids joined by '>'
  constraint technique_ratings_key check (
    char_length(target_key) <= 800
    and (
      (target_type = 'technique' and target_key ~ '^[A-Za-z0-9_.:-]{1,120}$')
      or (target_type in ('combo', 'setup') and target_key ~ '^[A-Za-z0-9_.:-]{1,120}(>[A-Za-z0-9_.:-]{1,120}){1,11}$')
    )
  ),
  constraint technique_ratings_rating check (rating between 1 and 5),
  constraint technique_ratings_body check (char_length(body) <= 1000),
  constraint technique_ratings_one_per_user unique (target_type, target_key, user_id)
);

create index if not exists technique_ratings_target_idx on public.technique_ratings (target_type, target_key);

-- 닉네임·시각·작성자는 서버가 정한다. SECURITY DEFINER: profiles 는 본인 행만 읽을 수 있는데(0001),
-- 여기서 읽는 것도 바로 그 본인 행이다 — 다른 사람의 프로필을 열지 않는다.
create or replace function public.technique_ratings_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.user_id := old.user_id;
    new.target_type := old.target_type;
    new.target_key := old.target_key;
    new.created_at := old.created_at;
  else
    new.created_at := now();
  end if;
  new.nickname := coalesce((select p.nickname from public.profiles p where p.user_id = new.user_id), '회원');
  new.body := btrim(new.body);
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists technique_ratings_fill on public.technique_ratings;
create trigger technique_ratings_fill before insert or update on public.technique_ratings
  for each row execute function public.technique_ratings_fill();

alter table public.technique_ratings enable row level security;

drop policy if exists "technique_ratings_select_all" on public.technique_ratings;
create policy "technique_ratings_select_all" on public.technique_ratings
  for select using (true);
drop policy if exists "technique_ratings_insert_own" on public.technique_ratings;
create policy "technique_ratings_insert_own" on public.technique_ratings
  for insert with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "technique_ratings_update_own" on public.technique_ratings;
create policy "technique_ratings_update_own" on public.technique_ratings
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "technique_ratings_delete_own" on public.technique_ratings;
create policy "technique_ratings_delete_own" on public.technique_ratings
  for delete using (user_id = auth.uid());

revoke all on public.technique_ratings from anon, authenticated;
grant select on public.technique_ratings to anon, authenticated;
grant insert (target_type, target_key, rating, body) on public.technique_ratings to authenticated;
grant update (rating, body) on public.technique_ratings to authenticated;
grant delete on public.technique_ratings to authenticated;

-- 대상별 평균·개수. security_invoker: 읽는 사람의 권한으로 계산 (위 select 정책 그대로).
create or replace view public.technique_rating_summary with (security_invoker = true) as
  select target_type, target_key, round(avg(rating)::numeric, 1) as rating_avg, count(*)::int as rating_count
  from public.technique_ratings
  group by target_type, target_key;

grant select on public.technique_rating_summary to anon, authenticated;
