-- Apply after 55-security. Keep qa_board(text) for older clients during rollout.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '60s';

create index qa_report_rank on public.bug_reports(user_id,challenge_id,verified_at,id)
  where verified_at is not null;
create index qa_attempt_report on public.qa_attempts(report_id) where report_id is not null;
create index qa_attempt_outcome on public.qa_attempts(user_id,outcome,ticket desc);

create function public.qa_board_page(p_period text, p_search text default '', p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  uid uuid := auth.uid();
  nickname text;
  start_at timestamptz;
  result jsonb;
begin
  if not qa_private.ready() then raise insufficient_privilege; end if;
  select handle into nickname from public.qa_board_members where user_id=uid;
  if p_period='alias' then return jsonb_build_object('alias',nickname); end if;
  if p_page is null or p_page<1 or p_search is null or length(p_search)>40 then
    raise invalid_parameter_value;
  end if;
  case p_period
    when 'all' then start_at := '-infinity';
    when 'week','month' then
      start_at := date_trunc(p_period,now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
    else raise invalid_parameter_value;
  end case;
  -- Compute XP before the date filter and global rank before alias search.
  with totals as (
    select m.handle,sum(x.xp) as points,count(*) as bugs
    from public.qa_board_members m join public.xp_transactions x using(user_id)
    where x.verified_at between start_at and now()
    group by m.handle
  ), ranked as (
    select *,rank() over(order by points desc) as place from totals
  ), matches as (
    select * from ranked where strpos(lower(handle),lower(btrim(p_search)))>0
  ), counts as (
    select count(*) as matched,greatest(1,(count(*)+9)/10) as pages from matches
  ), page_rows as (
    select * from matches order by place,lower(handle)
    limit 10 offset (select (least(p_page,pages)-1)*10 from counts)
  ), podium as (
    select * from ranked where place<=3 order by place,lower(handle) limit 12
  )
  select jsonb_build_object(
    'alias',nickname,'total',(select count(*) from ranked),
    'matched',matched,'pages',pages,'current',least(p_page,pages),
    'mine',(select to_jsonb(r) from ranked r where handle=nickname),
    'topCount',(select count(*) from ranked where place<=3),
    'top',coalesce((select jsonb_agg(p order by place,lower(handle)) from podium p),'[]'),
    'rows',coalesce((select jsonb_agg(r order by place,lower(handle)) from page_rows r),'[]')
  ) into result from counts;
  return result;
end $$;
revoke all on function public.qa_board_page(text,text,integer) from public,anon;
grant execute on function public.qa_board_page(text,text,integer) to authenticated;
notify pgrst,'reload schema';
commit;
