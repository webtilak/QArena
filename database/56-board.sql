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
  -- For each challenge, subtract the capped progress before the period
  -- from capped progress through now. Only the first completion earns a bonus.
  with progress as (
    select b.user_id,b.challenge_id,
           count(*) as through_now,
           count(*) filter (where b.verified_at < start_at) as prior
    from public.bug_reports b
    where b.verified_at <= now()
    group by b.user_id,b.challenge_id
  ), scores as (
    select p.user_id,least(p.through_now,c.bug_count)-p.prior as bugs,
           c.points,case when p.through_now>=c.bug_count then c.bonus else 0 end as bonus
    from progress p join public.challenges c on c.id=p.challenge_id
    where p.prior<least(p.through_now,c.bug_count)
  ), totals as (
    select m.handle,sum(s.bugs*s.points+s.bonus)::bigint as points,sum(s.bugs)::bigint as bugs
    from scores s join public.qa_board_members m using(user_id)
    group by m.handle
  ), ranked as (
    select *,rank() over(order by points desc) as place from totals
  ), matches as (
    select * from ranked where btrim(p_search) = '' or strpos(lower(handle),lower(btrim(p_search)))>0
  ), counts as (
    select count(*) as matched,greatest(1,(count(*)+9)/10) as pages from matches
  ), bounds as (
    select (least(p_page,pages)-1)*10 as skipped,
           greatest(0,matched-least(p_page,pages)*10) as trailing,
           least(10,matched-(least(p_page,pages)-1)*10) as take
    from counts
  ), page_rows as (
    -- Read from the nearer end. Reverse both sort keys together for ties.
    -- The final JSON aggregate restores ascending order for either scan.
    select page.* from bounds b cross join lateral (
      (select * from matches order by place,lower(handle)
       limit case when b.skipped <= b.trailing then b.take else 0 end offset b.skipped)
      union all
      (select * from matches order by place desc,lower(handle) desc
       limit case when b.skipped > b.trailing then b.take else 0 end offset b.trailing)
    ) page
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
