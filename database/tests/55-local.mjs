import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
const db=new PGlite()
const sql=async x=>{try{return await db.exec(x)}catch(e){console.error(e.message,e.where,e.position);process.exit(1)}}
await sql(`create role anon; create role authenticated; create role service_role; create schema auth;
create table auth.users(id uuid primary key);create table auth.mfa_factors(user_id uuid,status text,factor_type text);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('aal',current_setting('test.aal',true))$$;
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-4000-8000-000000000001');`)
for(const f of fs.readdirSync('database').filter(x=>!x.includes('check')&&x.endsWith('.sql')&&!x.includes('rollback')).sort()){
 console.log(f)
 const migration = fs.readFileSync('database/'+f,'utf8')
 if(f==='55-security.sql'){
   await sql(migration.replace(/commit;\s*$/i,'rollback;'))
   const rolledBack = await db.query("select to_regnamespace('qa_private') is null as clean")
   if(!rolledBack.rows[0].clean) throw Error('Step 55 rollback failed')
   console.log('Step 55 transactional rollback PASS')
 }
 if(f==='56-board.sql'){
   await sql(migration.replace(/commit;\s*$/i,'rollback;'))
   const before = await db.query("select to_regprocedure('public.qa_board_page(text,text,integer)') is null as clean")
   if(!before.rows[0].clean) throw Error('Rollback failed')
 }
 await sql(migration)
}
const checks = await db.query(fs.readFileSync('database/55-check.sql','utf8'))
if (!Object.values(checks.rows[0]).every(x=>x===true)) throw Error(JSON.stringify(checks.rows))
await sql(fs.readFileSync('database/tests/55-access.sql','utf8')); console.log('Access tests PASS')
await sql(fs.readFileSync('database/tests/82-journey.sql','utf8'))
console.log('PASS database journey, three attempts, one report, one badge and 20 XP')
await sql(fs.readFileSync('database/tests/56-board.sql','utf8'))
console.log('10,001 ranked members and access checks PASS')
await sql(fs.readFileSync('database/56-rollback.sql','utf8'))
const reverted = await db.query(`select to_regprocedure('public.qa_board_page(text,text,integer)') is null
  and to_regprocedure('public.qa_board(text)') is not null
  and to_regnamespace('qa_private') is not null
  and to_regclass('public.qa_report_rank') is null
  and to_regclass('public.qa_attempt_report') is null
  and to_regclass('public.qa_attempt_outcome') is null as clean`)
if(!reverted.rows[0].clean) throw Error('Step 56 reversal failed')
console.log('Step 56 reversal PASS')
await db.close()
