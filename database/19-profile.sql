-- Run once as project owner after Part 16. Part 18 aliases are unchanged.
begin;
alter table public.profiles
  add column bio text not null default '' check (char_length(bio)<=240),
  add column github text not null default '' check (github='' or github ~ '^https://github[.]com/[a-zA-Z0-9-]{1,39}$'),
  add column linkedin text not null default '' check (linkedin='' or linkedin ~ '^https://www[.]linkedin[.]com/in/[a-zA-Z0-9_-]{1,100}$'),
  add column avatar text not null default '' check (avatar='' or
    (octet_length(avatar)<=100000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'));
grant update (bio,github,linkedin,avatar) on public.profiles to authenticated;

insert into public.achievements(id,title) values
 ('five','Five confirmed defects'),('one_lab','One challenge complete'),
 ('streak3','Three days in a row'),('all_round','Across all five labs');

-- Only this routine awards badges. It accepts no user ID, counts or scores.
create function public.qa_sync_badges() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  bugs integer;
  finished integer;
  attempted integer;
  longest integer;
  added integer;
begin
  if u is null then raise exception 'Login required' using errcode='42501'; end if;
  select coalesce(sum(p.bugs_found),0), count(*) filter(where p.bugs_found=c.bug_count), count(*)
    into bugs,finished,attempted from public.user_progress p
    join public.challenges c on c.id=p.challenge_id where p.user_id=u;
  select coalesce(max(days_active),0) into longest from public.user_streaks where user_id=u;
  insert into public.user_achievements(user_id,achievement_id)
    select u, badge from (values
      ('first',bugs>=1),('five',bugs>=5),('one_lab',finished>=1),
      ('streak3',longest>=3),('all_round',attempted>=5),('complete',finished>=5)
    ) as criteria(badge,earned) where earned
    on conflict(user_id,achievement_id) do nothing;
  get diagnostics added = row_count;
  return added;
end $$;
revoke all on function public.qa_sync_badges() from public,anon,authenticated;
grant execute on function public.qa_sync_badges() to authenticated;
notify pgrst,'reload schema';
commit;
select count(*) as badges,
  has_function_privilege('authenticated','public.qa_sync_badges()','execute') as signed_in,
  has_function_privilege('anon','public.qa_sync_badges()','execute') as guest,
  has_any_column_privilege('authenticated','public.user_achievements','insert') as direct_award
from public.achievements;
