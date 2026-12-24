-- Apply once as the Supabase project owner after 49-daily, in a staged rollout.
begin;
create schema qa_private;
revoke all on schema qa_private from public,anon,authenticated;
create table qa_private.registration (
  member uuid primary key references auth.users(id) on delete cascade,
  birth_date date,
  legacy boolean not null default false,
  check (legacy or birth_date is not null)
);
revoke all on qa_private.registration from public,anon,authenticated;
alter table qa_private.registration enable row level security;
-- Only members who exist at migration time may omit their birthday.
insert into qa_private.registration(member,legacy) select id,true from auth.users;

create function qa_private.verified() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce(auth.jwt()->>'aal'='aal2',false)
    and coalesce(auth.jwt()->>'is_anonymous','false')='false'
    and exists(select from auth.mfa_factors where user_id=auth.uid()
               and status='verified' and factor_type='totp')
$$;
create function qa_private.ready() returns boolean
language sql stable security definer set search_path='' as $$
  select qa_private.verified() and exists(
    select from qa_private.registration where member=auth.uid())
$$;
revoke all on function qa_private.verified(),qa_private.ready() from public,anon,authenticated;
grant execute on function qa_private.ready() to authenticated;

-- Only disclose whether the current user has completed registration.
create function public.qa_registered() returns boolean
language sql stable security definer set search_path='' as $$
  select qa_private.ready()
$$;
create function public.qa_register_birth_date(p_birth_date date) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not qa_private.verified() then raise insufficient_privilege; end if;
  if p_birth_date is null or not isfinite(p_birth_date)
    or p_birth_date < date '0001-01-01' or p_birth_date > (now() at time zone 'Asia/Kolkata')::date
    then raise exception 'Invalid date'; end if;
  insert into qa_private.registration(member,birth_date) values(auth.uid(),p_birth_date)
    on conflict(member) do nothing;
end $$;
revoke all on function public.qa_registered(),public.qa_register_birth_date(date) from public,anon;
grant execute on function public.qa_registered(),public.qa_register_birth_date(date) to authenticated;

-- Existing ownership policies remain in effect. Restrict member requests additionally.
do $$
declare t text;
begin
  foreach t in array array['profiles','bug_reports','challenges','achievements','user_achievements',
     'qa_board_members','qa_attempts','qa_images','qa_daily_questions','qa_daily_attempts'] loop
    execute format('create policy qa_require_verified on public.%I as restrictive for all to authenticated
      using ((select qa_private.ready())) with check ((select qa_private.ready()))',t);
  end loop;
end $$;

-- SECURITY DEFINER routines bypass table RLS. Preserve signatures and grants on
-- public entry points, moving old implementations out of the API schema.
do $migration$
declare
  f record;
  args text;
  n integer := 0;
begin
  for f in
    select p.proname as name, oidvectortypes(p.proargtypes) as types,
      pg_get_function_arguments(p.oid) as params, pg_get_function_result(p.oid) as result,
      p.pronargs, p.provolatile
    from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef
      and p.proname in ('qa_submit','qa_board_alias','qa_board','qa_sync_badges',
                        'qa_file_report','qa_remove_image','qa_daily')
  loop
    n := n+1;
    select coalesce(string_agg('$'||i,',' order by i),'') into args from generate_series(1,f.pronargs) i;
    execute format('alter function public.%I(%s) set schema qa_private',f.name,f.types);
    execute format('revoke all on function qa_private.%I(%s) from public,anon,authenticated',f.name,f.types);
    execute format('create function public.%I(%s) returns %s language plpgsql %s security definer set search_path='''' as %L',
      f.name,f.params,f.result,case when f.provolatile='s' then 'stable' else 'volatile' end,
      format('begin if not qa_private.ready() then raise insufficient_privilege; end if; %s qa_private.%I(%s); end',
             case when f.result='void' then 'perform' else 'return' end,f.name,args));
    execute format('revoke all on function public.%I(%s) from public,anon',f.name,f.types);
    execute format('grant execute on function public.%I(%s) to authenticated',f.name,f.types);
  end loop;
  if n<>7 then raise exception 'Unexpected QArena RPC inventory. Review before rollout.'; end if;
end $migration$;
notify pgrst,'reload schema';
commit;
