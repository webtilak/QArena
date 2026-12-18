-- Apply once in the QArena Supabase SQL Editor after the original schema.
begin;
alter table public.challenges enable row level security;
revoke select on public.challenges from public, anon;
grant select on public.challenges to authenticated;
drop policy if exists read_catalog on public.challenges;
create policy read_catalog on public.challenges for select to authenticated
  using ((select auth.uid()) is not null and
         coalesce((select auth.jwt()) ->> 'is_anonymous','false') = 'false');
do $$
begin
  if has_table_privilege('anon','public.challenges','SELECT') or
     has_any_column_privilege('anon','public.challenges','SELECT') then
    raise exception 'Guest SELECT still granted. Review inherited privileges.';
  end if;
  if not has_table_privilege('authenticated','public.challenges','SELECT') then
    raise exception 'Missing member SELECT.';
  end if;
end $$;
commit;
select has_table_privilege('anon','public.challenges','SELECT') as guest_read,
       has_table_privilege('authenticated','public.challenges','SELECT') as member_read;
