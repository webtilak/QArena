-- Read-only inventory after migration. All results should be true.
select
 (select count(*)=10 from pg_policies where schemaname='public' and policyname='qa_require_verified'
   and permissive='RESTRICTIVE') as protected_tables,
 (select count(*)=7 and bool_and(not has_function_privilege('authenticated',p.oid,'EXECUTE')
   and not has_function_privilege('anon',p.oid,'EXECUTE'))
   from pg_proc p where pronamespace='qa_private'::regnamespace and proname like 'qa\_%') as private_functions,
 (select count(*)=9 and bool_and(has_function_privilege('authenticated',p.oid,'EXECUTE')
   and not has_function_privilege('anon',p.oid,'EXECUTE'))
   from pg_proc p where pronamespace='public'::regnamespace and proname like 'qa\_%') as member_functions,
 not has_schema_privilege('authenticated','qa_private','USAGE')
 and not has_table_privilege('authenticated','qa_private.registration','SELECT')
 and not has_table_privilege('anon','qa_private.registration','SELECT') as private_dates;
