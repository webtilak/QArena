-- Part 18. Run once in the Supabase SQL Editor as project owner after Part 16.
begin;
create table public.qa_board_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 handle text not null check (handle ~ '^[A-Za-z0-9_]{3,20}$')
);
create unique index qa_board_unique_handle on public.qa_board_members(lower(handle));
alter table public.qa_board_members enable row level security;
revoke all on public.qa_board_members from public, anon, authenticated;

-- Membership is optional. A blank alias removes only the calling user's membership.
create function public.qa_board_alias(p_handle text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
 if uid is null then raise exception 'Login required' using errcode='42501'; end if;
 if p_handle is null then raise exception 'Missing alias'; end if;
 if p_handle = '' then
   delete from public.qa_board_members where user_id=uid;
 else
   insert into public.qa_board_members(user_id,handle) values(uid,btrim(p_handle))
   on conflict(user_id) do update set handle=excluded.handle;
 end if;
end $$;

-- Filter by date AFTER bonuses are computed in the existing XP view.
create function public.qa_board(p_period text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
 uid uuid := auth.uid();
 since_at timestamptz;
 result jsonb;
begin
 if uid is null then raise exception 'Login required' using errcode='42501'; end if;
 case p_period
  when 'all' then since_at := '-infinity'::timestamptz;
  when 'week' then since_at := date_trunc('week', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  when 'month' then since_at := date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  else raise exception 'Unknown period';
 end case;
 with totals as (
   select m.handle, sum(x.xp) as points, count(*) as bugs
   from public.qa_board_members m join public.xp_transactions x on m.user_id=x.user_id
   where x.verified_at >= since_at and x.verified_at <= now()
   group by m.handle
 ), ranked as (
   select handle, points, bugs, rank() over(order by points desc) as place from totals
 )
 select jsonb_build_object(
   'alias',(select handle from public.qa_board_members where user_id=uid),
   'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.place, lower(r.handle)) from ranked r),'[]'::jsonb)
 ) into result;
 return result;
end $$;
revoke all on function public.qa_board_alias(text),public.qa_board(text) from public,anon,authenticated;
grant execute on function public.qa_board_alias(text),public.qa_board(text) to authenticated;
notify pgrst,'reload schema';
commit;
select has_function_privilege('authenticated','public.qa_board(text)','execute') as signed_in,
has_function_privilege('anon','public.qa_board(text)','execute') as guest,
has_table_privilege('authenticated','public.qa_board_members','select') as direct_read;
