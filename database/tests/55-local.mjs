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
for(const f of fs.readdirSync('database').filter(x=>!x.includes('check')&&x.endsWith('.sql')&&!x.includes('rollback'))){
 console.log(f); await sql(fs.readFileSync('database/'+f,'utf8'))
}
const checks = await db.query(fs.readFileSync('database/55-check.sql','utf8'))
if (!Object.values(checks.rows[0]).every(x=>x===true)) throw Error(JSON.stringify(checks.rows))
await sql(fs.readFileSync('database/tests/55-access.sql','utf8')); console.log('Access tests PASS'); await db.close()
