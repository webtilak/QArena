-- Staging SQL Editor only. Simulates two previous days and rolls back all changes.
begin;
do $$
declare
  u uuid;
  d date := (statement_timestamp() at time zone 'Asia/Kolkata')::date;
  correct int;
  before_xp bigint;
  result jsonb;
  denied boolean := false;
begin
  if has_function_privilege('anon','public.qa_daily(uuid,date,integer)','EXECUTE')
    or has_table_privilege('authenticated','public.qa_daily_questions','SELECT')
    or has_table_privilege('authenticated','public.qa_daily_attempts','INSERT')
    or has_table_privilege('authenticated','public.qa_daily_attempts','UPDATE')
    or has_table_privilege('authenticated','public.qa_daily_attempts','DELETE')
    or not (select relrowsecurity from pg_class where oid='public.qa_daily_attempts'::regclass)
    then raise exception 'Review daily permissions'; end if;
  select id into u from auth.users where not coalesce(is_anonymous,false)
    order by created_at desc limit 1;
  if u is null then raise exception 'Sign up a staging tester first'; end if;
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
  select coalesce(sum(xp),0) into before_xp from public.xp_transactions where user_id=u;
  begin
    perform public.qa_daily(gen_random_uuid());
  exception when raise_exception then denied:=sqlerrm='Member session required'; end;
  if not denied then raise exception 'Wrong account accepted'; end if;
  -- Make this check repeatable even if the tester completed today earlier.
  delete from public.qa_daily_attempts where user_id=u and practice_day between d-2 and d;
  insert into public.qa_daily_attempts(user_id,practice_day,question_id,last_choice,completed_at)
    select u,d-i,q.id,q.answer,now()-i*interval '1 day'
    from generate_series(1,2) as dates(i) join public.qa_daily_questions q
      on q.id=1+mod(d-i-date '2000-01-01',21);
  select answer into strict correct from public.qa_daily_questions where id=1+mod(d-date '2000-01-01',21);
  result:=public.qa_daily(u);
  if result->>'tries'<>'0' or result->>'explanation' is not null then raise exception 'Read changed progress'; end if;
  denied:=false;
  begin
    perform public.qa_daily(u,d-1,correct);
  exception when raise_exception then denied:=sqlerrm='Practice day changed'; end;
  if not denied then raise exception 'Stale submission accepted'; end if;
  result:=public.qa_daily(u,d,correct%3+1);
  if result->>'done'<>'false' or result->>'tries'<>'1' then raise exception 'Retry failed'; end if;
  result:=public.qa_daily(u,d,correct);
  if result->>'done'<>'true' or (result->>'streak')::int<3 or result->>'explanation' is null
    then raise exception 'Completion failed'; end if;
  if not exists(select 1 from public.user_achievements where user_id=u and achievement_id='streak3')
    then raise exception 'Badge missing'; end if;
  if public.qa_daily(u,d,correct) is distinct from result or public.qa_daily(u,d,correct%3+1) is distinct from result
    then raise exception 'Replay changed progress'; end if;
  if (select coalesce(sum(xp),0) from public.xp_transactions where user_id=u)<>before_xp
    then raise exception 'XP changed'; end if;
end $$;
rollback;
select 'PASS — daily checks rolled back' as result;
