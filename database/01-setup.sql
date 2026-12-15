-- QArena initial migration for a new Supabase project, PostgreSQL 15+.
-- Run once as project owner. Existing names cause rollback rather than replacement.
begin;
create table public.challenges (
  id text primary key,
  title text not null unique,
  difficulty text not null check (difficulty in ('Easy','Medium','Hard')),
  bug_count smallint not null check (bug_count > 0),
  points smallint not null check (points > 0),
  bonus smallint not null default 0 check (bonus >= 0),
  max_xp integer generated always as (bug_count::integer * points + bonus) stored
);
insert into public.challenges(id,title,difficulty,bug_count,points,bonus) values
('login','Login Validation','Easy',5,20,0),
('registration','Registration Form','Easy',5,20,0),
('calculator','Calculator','Easy',5,20,0),
('cart','E-commerce Cart','Medium',8,30,10),
('exam','Online Examination','Hard',7,50,50);

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create table public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  challenge_id text not null references public.challenges(id),
  rule text not null check (length(trim(rule)) between 1 and 50),
  title text not null check (length(trim(title)) between 1 and 120),
  steps text not null check (length(trim(steps)) between 1 and 1500),
  actual text not null check (length(trim(actual)) between 1 and 1000),
  severity text not null check (severity in ('Low','Medium','High','Critical')),
  priority text not null check (priority in ('P1','P2','P3','P4')),
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  unique(user_id,challenge_id,rule)
);
create table public.achievements (
  id text primary key,
  title text not null unique
);
insert into public.achievements values ('first','First confirmed defect'),('complete','All challenges complete');
create table public.user_achievements (
  user_id uuid references auth.users(id) on delete cascade,
  achievement_id text references public.achievements(id),
  awarded_at timestamptz not null default now(),
  primary key(user_id,achievement_id)
);

alter table public.challenges enable row level security;
alter table public.profiles enable row level security;
alter table public.bug_reports enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
revoke all on public.challenges,public.profiles,public.bug_reports,public.achievements,public.user_achievements from public,anon,authenticated;
grant select on public.challenges,public.achievements to anon,authenticated;
grant select on public.profiles,public.bug_reports,public.user_achievements to authenticated;
grant insert(display_name),update(display_name) on public.profiles to authenticated;
grant insert(challenge_id,rule,title,steps,actual,severity,priority) on public.bug_reports to authenticated;
create policy read_catalog on public.challenges for select to anon,authenticated using (true);
create policy read_badges on public.achievements for select to anon,authenticated using (true);
create policy own_profile on public.profiles for all to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy own_reports on public.bug_reports for select to authenticated using (user_id=(select auth.uid()));
create policy file_report on public.bug_reports for insert to authenticated
  with check (user_id=(select auth.uid()) and verified_at is null);
create policy own_badges on public.user_achievements for select to authenticated using (user_id=(select auth.uid()));

-- Only a trusted backend should set verified_at after independently checking evidence.
create view public.xp_transactions with (security_invoker=true) as
with ranked as (
 select b.user_id,b.challenge_id,b.id as report_id,b.verified_at,c.bug_count,c.points,c.bonus,
 row_number() over(partition by b.user_id,b.challenge_id order by b.verified_at,b.id) as seq
 from public.bug_reports b join public.challenges c on c.id=b.challenge_id
 where b.verified_at is not null
)
select user_id,challenge_id,report_id,verified_at,
 points + case when seq=bug_count then bonus else 0 end as xp
from ranked where seq<=bug_count;

create view public.user_progress with (security_invoker=true) as
select user_id,challenge_id,count(*) as bugs_found,sum(xp) as xp
from public.xp_transactions group by user_id,challenge_id;

-- Consecutive days with at least one confirmed report, using Indian local dates.
create view public.user_streaks with (security_invoker=true) as
with days as (
 select distinct user_id,(verified_at at time zone 'Asia/Kolkata')::date as d
 from public.xp_transactions
), islands as (
 select user_id,d,d - (row_number() over(partition by user_id order by d))::int as grp from days
)
select user_id,min(d) as starts_on,max(d) as ends_on,count(*) as days_active
from islands group by user_id,grp;
revoke all on public.xp_transactions,public.user_progress,public.user_streaks from public,anon,authenticated;
grant select on public.xp_transactions,public.user_progress,public.user_streaks to authenticated;

do $$
begin
 if (select sum(max_xp) from public.challenges) <> 950
 or (select sum(bug_count) from public.challenges) <> 30
 or has_column_privilege('authenticated','public.bug_reports','verified_at','INSERT')
 or has_column_privilege('authenticated','public.bug_reports','verified_at','UPDATE')
 or has_table_privilege('anon','public.bug_reports','SELECT')
 then raise exception 'QArena setup validation failed'; end if;
end $$;
notify pgrst, 'reload schema';
commit;
select count(*) as challenges, sum(bug_count) as bugs, sum(max_xp) as xp from public.challenges;
