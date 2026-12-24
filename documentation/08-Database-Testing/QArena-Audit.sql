-- QArena Step 52.7. Run as one query in the staging SQL Editor.
-- One aggregate report. No writes or member identifiers in the output.
WITH expected(id,bugs,cap) AS (
 VALUES ('login',5,100),('registration',5,100),('calculator',5,100),('cart',8,250),('exam',7,400)
), wanted(tbl,kind,cols) AS (
 VALUES ('bug_reports','p','id'),('bug_reports','u','user_id,challenge_id,rule'),
 ('qa_daily_attempts','p','user_id,practice_day'),('qa_daily_questions','p','id'),
 ('qa_attempts','p','ticket'),('qa_images','p','ticket')
), actual AS (
 SELECT c.relname AS tbl,k.contype::text AS kind,
 string_agg(a.attname::text,',' ORDER BY u.n) AS cols
 FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
 CROSS JOIN LATERAL unnest(k.conkey) WITH ORDINALITY AS u(att,n)
 JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=u.att
 WHERE c.relnamespace='public'::regnamespace AND k.contype IN ('p','u')
 GROUP BY k.oid,c.relname,k.contype
), wanted_fk(tbl,col,target) AS (
 VALUES ('qa_daily_attempts','question_id','public.qa_daily_questions'),
 ('qa_daily_attempts','user_id','auth.users'),('qa_attempts','report_id','public.bug_reports'),
 ('qa_attempts','challenge_id','public.challenges'),('qa_attempts','user_id','auth.users'),
 ('qa_images','ticket','public.qa_attempts')
), verified AS (
 SELECT b.id,b.user_id,b.challenge_id,b.verified_at,
 row_number() OVER (PARTITION BY b.user_id,b.challenge_id ORDER BY b.verified_at,b.id) AS seq
 FROM public.bug_reports b WHERE b.verified_at IS NOT NULL
), rewards AS (
 SELECT v.id,v.user_id,v.challenge_id,
 (CASE v.challenge_id WHEN 'exam' THEN 50 WHEN 'cart' THEN 30 ELSE 20 END
 + CASE WHEN v.challenge_id='exam' AND seq=7 THEN 50 WHEN v.challenge_id='cart' AND seq=8 THEN 10 ELSE 0 END) AS xp
 FROM verified v
), xp_diff AS (
 (SELECT id,user_id,challenge_id,xp FROM rewards EXCEPT ALL SELECT report_id,user_id,challenge_id,xp FROM public.xp_transactions)
 UNION ALL
 (SELECT report_id,user_id,challenge_id,xp FROM public.xp_transactions EXCEPT ALL SELECT id,user_id,challenge_id,xp FROM rewards)
), checks(test,issues,observations) AS (
 SELECT 'DB-01 Catalogue',count(*) FILTER(WHERE c.bug_count IS DISTINCT FROM e.bugs OR c.max_xp IS DISTINCT FROM e.cap),count(*)
 FROM expected e FULL JOIN public.challenges c USING(id)
 UNION ALL SELECT 'DB-02 Primary and unique keys',count(*) FILTER(WHERE a.tbl IS NULL),count(*) FROM wanted w LEFT JOIN actual a USING(tbl,kind,cols)
 UNION ALL SELECT 'DB-03 Foreign keys',count(*) FILTER(WHERE NOT EXISTS(
 SELECT 1 FROM pg_constraint k JOIN pg_attribute a ON a.attrelid=k.conrelid AND a.attnum=k.conkey[1]
 JOIN pg_attribute b ON b.attrelid=k.confrelid AND b.attnum=k.confkey[1]
 WHERE k.contype='f' AND k.convalidated AND k.conrelid=to_regclass('public.'||w.tbl)
 AND cardinality(k.conkey)=1 AND a.attname=w.col AND k.confrelid=to_regclass(w.target)
 AND b.attname=CASE WHEN w.tbl='qa_images' THEN 'ticket' ELSE 'id' END)),count(*) FROM wanted_fk w
 UNION ALL SELECT 'DB-04 XP differences',(SELECT count(*) FROM xp_diff),count(*) FROM verified
 UNION ALL SELECT 'DB-05 Duplicate receipts',count(*) FILTER(WHERE b.id IS NULL OR b.user_id<>a.user_id OR b.challenge_id<>a.challenge_id OR b.verified_at IS NULL OR b.rule IS DISTINCT FROM (a.details->>'expected') OR a.feedback IS DISTINCT FROM 'Already reported. No extra XP.'),count(*)
 FROM public.qa_attempts a LEFT JOIN public.bug_reports b ON a.report_id=b.id WHERE a.outcome='Duplicate'
 UNION ALL SELECT 'DB-06 Image consistency',count(*) FILTER(WHERE a.has_image IS DISTINCT FROM (i.ticket IS NOT NULL)),count(*) FROM public.qa_attempts a FULL JOIN public.qa_images i USING(ticket)
 UNION ALL SELECT 'DB-07 Question rotation',count(*) FILTER(WHERE q.id IS NULL OR q.id NOT BETWEEN 1 AND 21 OR cardinality(q.choices)<>3 OR q.answer NOT BETWEEN 1 AND 3),count(*) FROM generate_series(1,21) AS s(id) FULL JOIN public.qa_daily_questions q USING(id)
 UNION ALL SELECT 'DB-08 Practice rows',count(*) FILTER(WHERE a.tries<1 OR a.question_id<>1+mod(a.practice_day-date '2000-01-01',21) OR (a.completed_at IS NOT NULL) IS DISTINCT FROM (a.last_choice=q.answer)),count(*) FROM public.qa_daily_attempts a LEFT JOIN public.qa_daily_questions q ON q.id=a.question_id
 UNION ALL SELECT 'DB-09 Streak dates',count(*) FILTER(WHERE NOT EXISTS(SELECT 1 FROM public.user_streaks s WHERE s.user_id=a.user_id AND a.practice_day BETWEEN s.starts_on AND s.ends_on)),count(*) FROM public.qa_daily_attempts a WHERE a.completed_at IS NOT NULL
 UNION ALL SELECT 'DB-10 Row security',count(*) FILTER(WHERE c.relrowsecurity IS DISTINCT FROM true),count(*) FROM unnest(ARRAY['qa_attempts','qa_images','qa_daily_questions','qa_daily_attempts','bug_reports','profiles','user_achievements']) AS t(tbl) LEFT JOIN pg_class c ON c.oid=to_regclass('public.'||t.tbl)
 UNION ALL SELECT 'DB-11 Daily privileges',count(*) FILTER(WHERE NOT ok),count(*) FROM (VALUES
 (has_function_privilege('authenticated','public.qa_daily(uuid,date,integer)','EXECUTE')),
 (NOT has_function_privilege('anon','public.qa_daily(uuid,date,integer)','EXECUTE')),
 (NOT has_table_privilege('authenticated','public.qa_daily_questions','SELECT')),
 (has_table_privilege('authenticated','public.qa_daily_attempts','SELECT')),
 (NOT has_table_privilege('authenticated','public.qa_daily_attempts','INSERT,UPDATE,DELETE'))) AS v(ok)
)
SELECT test, CASE WHEN issues>0 THEN 'REVIEW' WHEN observations=0 THEN 'NO DATA' ELSE 'PASS' END AS result,
 issues,observations FROM checks ORDER BY test;
