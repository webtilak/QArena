-- Disposable local fixture only. Requires test.uid and test.aal mock Supabase functions.
insert into auth.users values ('00000000-0000-4000-8000-000000000002');
insert into auth.mfa_factors select id,'verified','totp' from auth.users;
set role authenticated;
set test.uid='00000000-0000-4000-8000-000000000001';
set test.aal='aal1';
do $$
begin
  assert not public.qa_registered();
  assert (select count(*) from public.challenges)=0;
  begin perform public.qa_board('all'); raise exception 'unguarded RPC';
    exception when insufficient_privilege then null; end;
  begin perform public.qa_register_birth_date('2000-01-01'); raise exception 'unguarded signup';
    exception when insufficient_privilege then null; end;
  begin perform 1 from qa_private.registration; raise exception 'birthday readable';
    exception when insufficient_privilege then null; end;
end $$;
set test.aal='aal2';
do $$
begin
  assert public.qa_registered();
  assert (select count(*) from public.challenges)=5;
  perform public.qa_board_alias('Tester');
  perform public.qa_board('all');
  perform public.qa_daily(auth.uid());
end $$;
set test.uid='00000000-0000-4000-8000-000000000002';
do $$
begin
  assert not public.qa_registered();
  assert (select count(*) from public.challenges)=0;
  begin perform public.qa_register_birth_date('infinity'); raise exception 'accepted infinity';
    exception when raise_exception then if sqlerrm <> 'Invalid date' then raise; end if; end;
  begin perform public.qa_register_birth_date(current_date+2); raise exception 'accepted future date';
    exception when raise_exception then if sqlerrm <> 'Invalid date' then raise; end if; end;
  perform public.qa_register_birth_date('2000-02-29');
  perform public.qa_register_birth_date('2001-01-01');
  assert public.qa_registered();
  assert (select count(*) from public.challenges)=5;
end $$;
reset role;
do $$ begin
  assert (select birth_date from qa_private.registration where member=auth.uid())='2000-02-29'::date;
end $$;
delete from auth.mfa_factors;
set role authenticated;
do $$ begin assert not public.qa_registered(); end $$;
reset role;
