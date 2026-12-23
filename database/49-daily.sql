-- Step 49. Apply once after Step 48. Existing XP, report and award rows stay intact.
begin;
create table public.qa_daily_questions (
  id int primary key,
  topic text not null, prompt text not null,
  choices text[] not null check(cardinality(choices)=3),
  answer int not null check(answer between 1 and 3),
  rationale text not null
);
create table public.qa_daily_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  practice_day date not null,
  question_id int not null references public.qa_daily_questions(id),
  tries int not null default 1 check(tries>0),
  last_choice int not null check(last_choice between 1 and 3),
  completed_at timestamptz,
  primary key(user_id,practice_day)
);
alter table public.qa_daily_questions enable row level security;
alter table public.qa_daily_attempts enable row level security;
revoke all on public.qa_daily_questions,public.qa_daily_attempts from public,anon,authenticated;
grant select on public.qa_daily_attempts to authenticated;
create policy daily_self on public.qa_daily_attempts for select to authenticated
  using(user_id=(select auth.uid()) and coalesce(auth.jwt()->>'is_anonymous','false')='false');

insert into public.qa_daily_questions values
(1,'Boundary values','A coupon works on orders of at least ₹500. Which whole-rupee totals best test the threshold?',array['₹0, ₹250, ₹500','₹499, ₹500, ₹501','₹500, ₹600, ₹700'],2,'Test just below, exactly at and just above the threshold to catch a missing equality check.'),
(2,'Severity','A payment is collected twice. What determines severity?',array['Impact on customers','Order in the backlog','Time needed to fix it'],1,'Severity describes harm. Priority describes how soon the team should act.'),
(3,'Playwright Java','Two links open the dashboard. Which locator best identifies the one named Dashboard?',array['The first link','Every link with the same href','A link with the exact accessible name Dashboard'],3,'An exact accessible name distinguishes Dashboard from QArena dashboard even when their destinations match.'),
(4,'SQL','Which expression counts distinct non-null report IDs across retries?',array['COUNT(*)','COUNT(DISTINCT report_id)','SUM(report_id)'],2,'Multiple attempts can refer to one report. Count each unique report ID once.'),
(5,'Regression','After fixing subtraction, which check looks for a regression?',array['Verify multiplication still works','Repeat only the original failing subtraction','Close the ticket'],1,'Checking nearby features catches unintended effects. Repeating the failed case verifies the fix.'),
(6,'Test design','An exam has five questions. One answer is correct and the other four are blank. Each correct answer earns one mark. What should the result show?',array['4 marks, 1 skipped','1 mark, 0 skipped','1 mark, 4 skipped'],3,'Count the unanswered questions separately from the score. One correct answer earns one mark.'),
(7,'Priority','Two defects have similar impact. One blocks a launch scheduled for today. Which field communicates urgency?',array['Browser','Priority','Severity'],2,'Priority communicates the order of work. A deadline can make one fix more urgent.'),
(8,'Recovery','What is the strongest evidence that reconnecting preserved an exam attempt?',array['The network icon turns green','The page reloads','The answers, count and remaining time match the recorded state after allowing for elapsed time'],3,'Compare state across the interruption. A connection indicator alone cannot prove recovery.'),
(9,'Report writing','Which title gives a developer the clearest starting point?',array['Next skips Q3 when pressed on Q2','Exam issue','Navigation is broken'],1,'Include the action, starting state and observed failure so another tester can reproduce it.'),
(10,'Playwright Java','A result arrives asynchronously. Which check waits for the expected text?',array['Thread.sleep(3000)','assertThat(result).hasText("Saved")','Print the current text once'],2,'A Playwright locator assertion retries until it matches or times out. Fixed sleeps can be too short or waste time.'),
(11,'Input partitions','A field requires exactly ten digits. Which value isolates a character-type error at the correct length?',array['123456789','12345678901','123456789A'],3,'The last sample has ten characters but includes a letter. The others change length.'),
(12,'SQL','You need all challenges, including those without progress. Which join keeps every challenge on the left?',array['LEFT JOIN','INNER JOIN','CROSS JOIN'],1,'A left join keeps unmatched challenges. Put the user filter in the join condition to retain those rows.'),
(13,'Accessibility','A user navigates a form by keyboard. How should you test a focused native checkbox?',array['Hover over it','Press Space and verify its checked state','Click its label with the mouse'],2,'Space toggles a focused native checkbox. Verify the state changes in both directions.'),
(14,'Scoring','A correct report is sent twice. What proves that rewards are applied once?',array['Two success messages','A spinning loader','Two attempts, one original report and one reward'],3,'The audit trail can keep both attempts while a single original report earns the reward.'),
(15,'State transitions','A user moves from 490 to 510 XP. Level 4 starts at 500. Which comparison detects crossing that threshold?',array['old < 500 AND new >= 500','new = 500','old > 500'],1,'A single reward can cross a threshold without landing on its exact value.'),
(16,'Test evidence','A total looks wrong. What should you record before resetting the cart?',array['Only the final total','Inputs, subtotal, discount, tax, shipping and final total','Only the browser name'],2,'A complete breakdown lets a developer locate the first incorrect calculation.'),
(17,'Decision tables','There are two independent yes-or-no conditions. How many combinations are in a full decision table?',array['2','3','4'],3,'Each condition doubles the number of combinations. Two times two gives four.'),
(18,'Interview practice','A developer cannot reproduce your defect. What is the most useful next step?',array['Compare builds, data and exact steps together','Increase severity automatically','Submit a second identical ticket'],1,'Compare the environments and reproduce together before deciding whether to revise the ticket.'),
(19,'Date boundaries','A date of birth must be in the past. Which three dates best test the upper boundary?',array['Three dates last year','Yesterday, today and tomorrow','Three future dates'],2,'Yesterday is valid. Today and tomorrow must be rejected under a strictly past rule.'),
(20,'CSV export','A report filter shows seven rows out of thirty. What should a filtered export contain?',array['All thirty rows','Only the visible page','The seven matching data rows'],3,'A filtered export should preserve the active filter across pages. Exclude the header when counting data rows.'),
(21,'Test isolation','A form rejects an invalid mobile number and also has a blank name. How do you isolate mobile validation?',array['Restore every other field to valid values','Clear another required field','Change several inputs together'],1,'Vary one condition at a time so a separate validation rule cannot hide the result.');

create or replace view public.user_streaks with (security_invoker=true) as
with days as (
  select user_id,(verified_at at time zone 'Asia/Kolkata')::date as d from public.xp_transactions
  union
  select user_id,practice_day from public.qa_daily_attempts where completed_at is not null
), islands as (
  select user_id,d,d-(row_number() over(partition by user_id order by d))::int as grp from days
)
select user_id,min(d) as starts_on,max(d) as ends_on,count(*) as days_active
from islands group by user_id,grp;

create function public.qa_daily(p_account uuid, p_day date default null, p_choice int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  stamp timestamptz := statement_timestamp();
  d date := (stamp at time zone 'Asia/Kolkata')::date;
  q public.qa_daily_questions%rowtype;
  a public.qa_daily_attempts%rowtype;
  current_days int;
  best int;
  recent int;
  today_active boolean;
begin
  if u is null or u is distinct from p_account or coalesce(auth.jwt()->>'is_anonymous','false')<>'false'
    then raise exception 'Member session required'; end if;
  select * into strict q from public.qa_daily_questions where id=1+mod(d-date '2000-01-01',21);
  if p_choice is not null then
    if p_day is distinct from d then raise exception 'Practice day changed'; end if;
    if p_choice not between 1 and 3 then raise exception 'Invalid option'; end if;
    insert into public.qa_daily_attempts as t(user_id,practice_day,question_id,last_choice,completed_at)
    values(u,d,q.id,p_choice,case when p_choice=q.answer then stamp end)
    on conflict(user_id,practice_day) do update set
      tries=t.tries+1,last_choice=excluded.last_choice,completed_at=excluded.completed_at
      where t.completed_at is null;
    if found and p_choice=q.answer then perform public.qa_sync_badges(); end if;
  end if;
  select * into a from public.qa_daily_attempts where user_id=u and practice_day=d;
  select coalesce(max(days_active) filter(where ends_on between d-1 and d),0),coalesce(max(days_active),0),coalesce(bool_or(ends_on=d),false)
    into current_days,best,today_active from public.user_streaks where user_id=u;
  select count(*) into recent from public.qa_daily_attempts
    where user_id=u and practice_day between d-6 and d and completed_at is not null;
  return jsonb_build_object('day',d,'topic',q.topic,'prompt',q.prompt,'choices',q.choices,
    'done',a.completed_at is not null,'last',a.last_choice,'tries',coalesce(a.tries,0),
    'explanation',case when a.completed_at is not null then q.rationale end,
    'active',today_active,'streak',current_days,'best',best,'recent',recent);
end $$;
revoke all on function public.qa_daily(uuid,date,int) from public,anon,authenticated;
grant execute on function public.qa_daily(uuid,date,int) to authenticated;
notify pgrst,'reload schema';
commit;
