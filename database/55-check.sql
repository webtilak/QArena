-- Read-only inventory after migration. All results should be true.
select
 (select count(*)=10 and bool_and(c.relrowsecurity)
    from pg_policies p join pg_class c on c.oid=to_regclass(format('%I.%I',p.schemaname,p.tablename)) where schemaname='public' and policyname='qa_require_verified'
   and permissive='RESTRICTIVE' and cmd='ALL' and 'authenticated'=any(roles)
   and tablename in ('profiles','bug_reports','challenges','achievements','user_achievements',
     'qa_board_members','qa_attempts','qa_images','qa_daily_questions','qa_daily_attempts')) as protected_tables,
 (select count(*)=7 and bool_and(not has_function_privilege('authenticated',p.oid,'EXECUTE')
   and not has_function_privilege('anon',p.oid,'EXECUTE'))
   from pg_proc p where pronamespace='qa_private'::regnamespace and proname like 'qa\_%') as private_functions,
 (select count(*)=case when to_regprocedure('public.qa_board_page(text,text,integer)') is null then 9 else 10 end
   and bool_and(p.prosecdef and has_function_privilege('authenticated',p.oid,'EXECUTE')
   and not has_function_privilege('anon',p.oid,'EXECUTE'))
   from pg_proc p where pronamespace='public'::regnamespace and proname like 'qa\_%') as member_functions,
 not has_schema_privilege('authenticated','qa_private','USAGE')
 and not has_table_privilege('authenticated','qa_private.registration','SELECT')
 and not has_table_privilege('anon','qa_private.registration','SELECT') as private_dates;
