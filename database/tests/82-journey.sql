-- PGlite only, after 55-access. The first fixture is registered with alias Tester.
begin;
insert into auth.mfa_factors values ('00000000-0000-4000-8000-000000000001','verified','totp');
set local role authenticated;
set local test.uid = '00000000-0000-4000-8000-000000000001';
set local test.aal = 'aal2';
do $$
declare
  evidence jsonb := '{"a":5,"b":10,"op":"−"}';
  details jsonb := '{"title":"Subtraction loses the sign","description":"Negative result displayed as positive","module":"Calculation","conditions":"Calculator reset","steps":"Enter 5 minus 10 and calculate. Expected -5.","expected":"difference","actual":"5 − 10 = 5","severity":"High","priority":"P2","browser":"Test","environment":"Desktop"}';
  accepted jsonb;
  duplicate_report jsonb;
  rejected jsonb;
  original uuid;
  standing jsonb;
begin
  if exists (select 1 from public.xp_transactions where user_id = auth.uid()) then
    raise exception 'Expected the QArena journey fixture to start with zero XP';
  end if;
  accepted := public.qa_file_report(auth.uid(),'calculator',evidence,details,null);
  duplicate_report := public.qa_file_report(auth.uid(),'calculator',evidence,details,null);
  rejected := public.qa_file_report(auth.uid(),'calculator',evidence,details || '{"expected":"zero"}'::jsonb,null);
  if accepted->>'outcome' is distinct from 'Accepted'
     or duplicate_report->>'outcome' is distinct from 'Duplicate'
     or rejected->>'outcome' is distinct from 'Rejected' then
    raise exception 'Wrong receipts %, %, %', accepted, duplicate_report, rejected;
  end if;

  select id into strict original from public.bug_reports
    where user_id = auth.uid() and challenge_id = 'calculator' and rule = 'difference' and verified_at is not null;
  if (select count(*) from public.qa_attempts where user_id = auth.uid() and (
      (ticket = (accepted->>'ticket')::bigint and outcome = 'Accepted' and report_id = original)
      or (ticket = (duplicate_report->>'ticket')::bigint and outcome = 'Duplicate' and report_id = original)
      or (ticket = (rejected->>'ticket')::bigint and outcome = 'Rejected' and report_id is null)
    )) <> 3 then
    raise exception 'Ticket history does not match the three receipts and original report';
  end if;
  if (select sum(xp) from public.xp_transactions where user_id = auth.uid()) is distinct from 20
     or not exists (select 1 from public.user_progress where user_id = auth.uid()
       and challenge_id = 'calculator' and bugs_found = 1 and xp = 20) then
    raise exception 'Expected one verified defect and exactly 20 XP';
  end if;
  perform public.qa_sync_badges();
  perform public.qa_sync_badges();
  if (select count(*) from public.user_achievements where user_id = auth.uid() and achievement_id = 'first') <> 1 then
    raise exception 'Expected exactly one first-defect badge after rechecking milestones';
  end if;
  standing := public.qa_board_page('all')->'mine';
  if not coalesce(standing @> '{"bugs":1,"points":20,"handle":"Tester"}'::jsonb,false) then
    raise exception 'Incorrect leaderboard standing %', standing;
  end if;
end $$;
rollback;
