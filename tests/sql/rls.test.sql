-- Security tests for supabase/schema.sql. Each block raises an exception if a rule is broken.
\set ON_ERROR_STOP on
set client_min_messages = warning;

-- two users and one private user
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ada@example.com',  '{"name":"Ada Lovelace","avatar_url":"https://example.com/a.png"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ada2@example.com', '{"name":"Ada Lovelace"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{}'),
  ('00000000-0000-0000-0000-00000000000d', 'oct@example.com', '{"user_name":"OctoCat","full_name":"The Octocat"}');

do $$ begin
  -- profiles were created by the trigger, with unique usernames
  assert (select count(*) from public.profiles) = 4, 'trigger should create profiles';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000d') = 'octocat', 'GitHub login becomes the username';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = 'adalovelace', 'username from name';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'adalovelace_1', 'duplicate names get a suffix';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000c') = 'carol', 'username from email';
end $$;

update public.profiles set is_public = false where id in ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');

-- ===== as user A =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);

do $$ begin
  -- own progress: insert, read, update
  insert into public.progress (user_id, data) values (auth.uid(), '{"hist": []}');
  update public.progress set data = '{"hist": [1]}' where user_id = auth.uid();
  assert (select count(*) from public.progress) = 1, 'A sees own progress';

  -- cannot write someone else's progress
  begin
    insert into public.progress (user_id, data) values ('00000000-0000-0000-0000-00000000000b', '{}');
    raise exception 'A wrote B''s progress';
  exception when insufficient_privilege then null; end;

  -- scores cannot be inserted directly
  begin
    insert into public.sprint_scores (user_id, wpm, cpm, accuracy, creature) values (auth.uid(), 200, 1000, 100, 'dragon');
    raise exception 'direct score insert was allowed';
  exception when insufficient_privilege then null; end;

  -- a plausible score is accepted through the function
  perform public.submit_sprint(85, 425, 98.6, 'cheetah', 1234, 520);
  assert (select count(*) from public.sprint_scores where user_id = auth.uid()) = 1, 'score stored';

  -- a second score within a minute is rejected
  begin perform public.submit_sprint(86, 430, 98, 'cheetah', 1, 500); raise exception 'flood allowed';
  exception when raise_exception then if sqlerrm not like '%one score per minute%' then raise; end if; end;

  -- implausible scores are rejected
  begin perform public.submit_sprint(300, 1500, 99, 'dragon', 1, 2000); raise exception 'wpm 300 allowed';
  exception when raise_exception then if sqlerrm not like '%implausible%' then raise; end if; end;
  begin perform public.submit_sprint(90, 200, 99, 'cheetah', 1, 900); raise exception 'mismatched cpm allowed';
  exception when raise_exception then if sqlerrm not like '%cpm%' then raise; end if; end;
  begin perform public.submit_sprint(90, 450, 99, 'cheetah', 1, 100); raise exception 'too few keystrokes allowed';
  exception when raise_exception then if sqlerrm not like '%keystrokes%' then raise; end if; end;

  -- usernames can be changed to valid values only, and only your own
  update public.profiles set username = 'ada_types' where id = auth.uid();
  begin update public.profiles set username = 'Bad Name!' where id = auth.uid(); raise exception 'invalid username allowed';
  exception when check_violation then null; end;
  update public.profiles set username = 'hijacked' where id = '00000000-0000-0000-0000-00000000000b';
  assert (select username from public.profiles where id = '00000000-0000-0000-0000-00000000000b') = 'adalovelace_1', 'A renamed B';
end $$;

-- ===== as user B =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin
  assert (select count(*) from public.progress) = 0, 'B must not see A''s progress';
  perform public.submit_sprint(60, 300, 96, 'octopus', 99, 330);
  update public.progress set data = '{}' where user_id = '00000000-0000-0000-0000-00000000000a';
end $$;

-- ===== as private user C =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
do $$ begin
  perform public.submit_sprint(120, 600, 99, 'dragon', 5, 700);
  -- C sees their own rank even though their profile is private (they are not ranked publicly)
  assert (select count(*) from public.sprint_scores where user_id = auth.uid()) = 1, 'C sees own score';
end $$;

-- ===== anonymous visitor =====
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
do $$
declare r record;
begin
  assert (select count(*) from public.progress) = 0, 'anon must not read progress';
  -- the leaderboard lists public users only, best score first
  assert (select count(*) from public.get_leaderboard('all')) = 2, 'private user C must not be listed';
  select * into r from public.get_leaderboard('all') limit 1;
  assert r.username = 'ada_types' and r.wpm = 85 and r.rank = 1, 'A ranks first';
  assert (select count(*) from public.sprint_scores) = 2, 'anon reads only public users'' scores';
  assert (select count(*) from public.profiles) = 2, 'anon reads only public profiles';
  begin perform public.submit_sprint(50, 250, 97, 'octopus', 1, 300); raise exception 'anon submitted a score';
  exception when insufficient_privilege then null; end;
  begin perform public.delete_my_account(); raise exception 'anon could call delete';
  exception when insufficient_privilege then null; end;
end $$;

-- B's update of A's progress silently matched nothing
reset role;
do $$ begin
  assert (select data from public.progress where user_id = '00000000-0000-0000-0000-00000000000a') = '{"hist": [1]}'::jsonb, 'B changed A''s progress';
end $$;

-- ===== deleting an account removes everything =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select public.delete_my_account();
reset role;
do $$ begin
  assert not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000a'), 'user deleted';
  assert not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'profile deleted';
  assert not exists (select 1 from public.progress where user_id = '00000000-0000-0000-0000-00000000000a'), 'progress deleted';
  assert not exists (select 1 from public.sprint_scores where user_id = '00000000-0000-0000-0000-00000000000a'), 'scores deleted';
end $$;

\echo 'All database security tests passed.'
