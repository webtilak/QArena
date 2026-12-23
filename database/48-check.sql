-- Staging only. Creates no accounts. Uses an existing test user without a subtraction report.
-- Inserts are rolled back. Identity sequence numbers still advance.
begin;
do $$
declare
  tester uuid;
  details jsonb:='{"title":"Sign missing","description":"Negative result displayed as positive","module":"Calculation","conditions":"Calculator reset","steps":"Enter 5 minus 10 and calculate","expected":"difference","actual":"5 − 10 = 5","severity":"High","priority":"P2","browser":"Test","environment":"Desktop"}';
  evidence jsonb:='{"a":5,"b":10,"op":"−"}';
  receipt jsonb;
  before_xp integer;
  after_xp integer;
begin
  if has_function_privilege('anon','public.qa_file_report(uuid,text,jsonb,jsonb,text)','EXECUTE')
    or has_table_privilege('authenticated','public.qa_attempts','INSERT')
    or has_table_privilege('anon','public.qa_images','SELECT')
    or (select count(*) from pg_class where oid in ('public.qa_attempts'::regclass,'public.qa_images'::regclass) and relrowsecurity)<>2
    then raise exception 'Check permissions'; end if;
  select u.id into tester from auth.users u where not exists(
    select 1 from public.bug_reports r where r.user_id=u.id and challenge_id='calculator' and rule='difference'
  ) limit 1;
  if tester is null then raise exception 'Create a fresh staging tester first'; end if;
  perform set_config('request.jwt.claim.sub',tester::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',tester,'role','authenticated')::text,true);
  select coalesce(sum(xp),0) into before_xp from public.xp_transactions where user_id=tester;
  receipt:=public.qa_file_report(tester,'calculator',evidence,details,null);
  if receipt->>'outcome' is distinct from 'Accepted' then raise exception 'Expected acceptance'; end if;
  receipt:=public.qa_file_report(tester,'calculator',evidence,details,null);
  if receipt->>'outcome' is distinct from 'Duplicate' then raise exception 'Expected duplicate'; end if;
  receipt:=public.qa_file_report(tester,'calculator',evidence,details||'{"expected":"zero"}'::jsonb,null);
  if receipt->>'outcome' is distinct from 'Rejected' then raise exception 'Expected rejection'; end if;
  select coalesce(sum(xp),0) into after_xp from public.xp_transactions where user_id=tester;
  if after_xp-before_xp<>20 then raise exception 'Expected exactly 20 XP'; end if;
end $$;
rollback;
select 'Staging checks passed. Test rows rolled back.' as result;
