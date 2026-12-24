-- =====================================================================
-- Typimal: database schema for accounts, cloud sync and the leaderboard
--
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again: everything is created "if not exists" or replaced.
--
-- Security model: the site uses the public (publishable) key, so every
-- table has Row Level Security. Users can only read and write their own
-- progress. Scores can only be added through submit_sprint(), which
-- checks that they are plausible. Public leaderboard data is limited to
-- username, avatar and scores of profiles marked public.
-- =====================================================================

-- ---------- profiles ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique
              check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text check (char_length(display_name) <= 60),
  avatar_url  text check (char_length(avatar_url) <= 500),
  is_public   boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles: read public or own" on public.profiles;
create policy "profiles: read public or own" on public.profiles
  for select using (is_public or id = auth.uid());

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- a profile is created automatically when someone signs in for the first time
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(coalesce(
            new.raw_user_meta_data ->> 'user_name',          -- GitHub login
            new.raw_user_meta_data ->> 'preferred_username',
            new.raw_user_meta_data ->> 'name',
            split_part(new.email, '@', 1),
            'typist'), '[^a-zA-Z0-9]+', '', 'g'));
  if char_length(base) < 3 then base := 'typist'; end if;
  base := left(base, 14);
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := base || '_' || n::text;
  end loop;
  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id, candidate,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 60),
    left(new.raw_user_meta_data ->> 'avatar_url', 500)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- synced progress (one row per user) ----------
create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  schema     int not null default 3,
  updated_at timestamptz not null default now(),
  constraint progress_size check (pg_column_size(data) < 2000000)
);
alter table public.progress enable row level security;

drop policy if exists "progress: own row only" on public.progress;
create policy "progress: own row only" on public.progress
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- one-minute test scores ----------
create table if not exists public.sprint_scores (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  wpm        int not null check (wpm between 0 and 250),
  cpm        int not null check (cpm between 0 and 1250),
  accuracy   numeric(4, 1) not null check (accuracy between 0 and 100),
  creature   text not null check (creature ~ '^[a-z]{3,20}$'),
  seed       bigint,
  created_at timestamptz not null default now()
);
create index if not exists sprint_scores_user_idx on public.sprint_scores (user_id, created_at desc);
create index if not exists sprint_scores_time_idx on public.sprint_scores (created_at desc);
alter table public.sprint_scores enable row level security;

-- reading: your own scores, and anyone's scores whose profile is public
drop policy if exists "scores: read public or own" on public.sprint_scores;
create policy "scores: read public or own" on public.sprint_scores
  for select using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = user_id and p.is_public)
  );
-- deleting your own scores is allowed; there is deliberately no insert or update
-- policy, so new scores can only arrive through submit_sprint() below
drop policy if exists "scores: delete own" on public.sprint_scores;
create policy "scores: delete own" on public.sprint_scores
  for delete using (user_id = auth.uid());

-- ---------- functions the site calls ----------

-- Submit a one-minute result. Rejects implausible numbers and floods.
create or replace function public.submit_sprint(
  p_wpm int, p_cpm int, p_accuracy numeric, p_creature text, p_seed bigint, p_keystrokes int
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_id bigint;
begin
  if uid is null then raise exception 'sign in to submit scores' using errcode = '42501'; end if;
  if p_wpm < 0 or p_wpm > 250 then raise exception 'implausible wpm'; end if;
  if p_accuracy < 50 or p_accuracy > 100 then raise exception 'accuracy too low to rank'; end if;
  if abs(p_cpm - p_wpm * 5) > 5 then raise exception 'cpm does not match wpm'; end if;
  if p_keystrokes < p_cpm then raise exception 'not enough keystrokes for that score'; end if;
  if p_creature !~ '^[a-z]{3,20}$' then raise exception 'unknown creature'; end if;
  if exists (
    select 1 from public.sprint_scores
    where user_id = uid and created_at > now() - interval '55 seconds'
  ) then
    raise exception 'one score per minute';
  end if;
  insert into public.sprint_scores (user_id, wpm, cpm, accuracy, creature, seed)
  values (uid, p_wpm, p_cpm, round(p_accuracy, 1), p_creature, p_seed)
  returning id into new_id;
  return new_id;
end;
$$;

-- Best score per public user for a period: 'day', 'week' or 'all'.
create or replace function public.get_leaderboard(p_period text default 'week', p_limit int default 50)
returns table (
  rank bigint, username text, display_name text, avatar_url text,
  wpm int, accuracy numeric, creature text, achieved_at timestamptz, is_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with best as (
    select distinct on (s.user_id)
      s.user_id, s.wpm, s.accuracy, s.creature, s.created_at
    from public.sprint_scores s
    join public.profiles p on p.id = s.user_id and p.is_public
    where s.created_at >= case p_period
      when 'day'  then now() - interval '1 day'
      when 'week' then now() - interval '7 days'
      else '-infinity'::timestamptz end
    order by s.user_id, s.wpm desc, s.accuracy desc, s.created_at asc
  )
  select
    rank() over (order by b.wpm desc, b.accuracy desc),
    p.username, p.display_name, p.avatar_url,
    b.wpm, b.accuracy, b.creature, b.created_at,
    b.user_id = auth.uid()
  from best b
  join public.profiles p on p.id = b.user_id
  order by 1, b.created_at
  limit least(greatest(p_limit, 1), 100);
$$;

-- Where the signed-in user ranks for a period (even if outside the top 50).
create or replace function public.my_rank(p_period text default 'week')
returns table (rank bigint, wpm int, total bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with best as (
    select s.user_id, max(s.wpm) as wpm
    from public.sprint_scores s
    join public.profiles p on p.id = s.user_id and p.is_public
    where s.created_at >= case p_period
      when 'day'  then now() - interval '1 day'
      when 'week' then now() - interval '7 days'
      else '-infinity'::timestamptz end
    group by s.user_id
  ), ranked as (
    select user_id, wpm, rank() over (order by wpm desc) as rank, count(*) over () as total from best
  )
  select rank, wpm, total from ranked where user_id = auth.uid();
$$;

-- Permanently delete the signed-in account and everything linked to it.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------- grants ----------
revoke all on function public.submit_sprint(int, int, numeric, text, bigint, int) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
revoke all on function public.my_rank(text) from public, anon;
grant execute on function public.submit_sprint(int, int, numeric, text, bigint, int) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.my_rank(text) to authenticated;
grant execute on function public.get_leaderboard(text, int) to anon, authenticated;
