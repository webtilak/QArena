-- Read-only checks for the project owner. Expected t, f, f, 5, 950.
select has_function_privilege('authenticated','public.qa_submit(uuid,text,text,jsonb,text,text,text,text,text)','EXECUTE') as signed_in,
has_function_privilege('anon','public.qa_submit(uuid,text,text,jsonb,text,text,text,text,text)','EXECUTE') as guest,
has_any_column_privilege('authenticated','public.bug_reports','INSERT') as direct_insert,
count(*) as challenges,sum(max_xp) as maximum_xp from public.challenges;
