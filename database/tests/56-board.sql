-- Local synthetic fixtures only. 55-access ends with all TOTP factors removed.
begin;
set local role authenticated;
do $$ begin
  begin perform public.qa_board_page('alias'); raise exception 'missing factor allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into auth.mfa_factors select id,'verified','totp' from auth.users;
insert into auth.users select md5(i::text)::uuid from generate_series(1,10000) i;
insert into public.qa_board_members select md5(i::text)::uuid,'Player_'||lpad(i::text,5,'0')
from generate_series(1,10000) i;
insert into public.bug_reports(user_id,challenge_id,rule,title,steps,actual,severity,priority,verified_at)
select user_id,'login','one','Example','Example','Example','Low','P2',now() from public.qa_board_members;
analyze public.bug_reports;
analyze public.qa_board_members;
set local role anon;
do $$ begin
  begin perform public.qa_board_page('all'); raise exception 'guest allowed';
  exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
set local test.uid='00000000-0000-4000-8000-000000000001';
set local test.aal='aal1';
do $$ begin
  begin perform public.qa_board_page('all'); raise exception 'aal1 allowed';
  exception when insufficient_privilege then null; end;
end $$;
set local test.aal='aal2';
do $$
declare b jsonb;
begin
  assert public.qa_board_page('alias')='{"alias":"Tester"}'::jsonb;
  b:=public.qa_board_page('all');
  assert b->>'total'='10001' and b->>'pages'='1001';
  assert jsonb_array_length(b->'rows')=10 and jsonb_array_length(b->'top')=12;
  assert b->>'topCount'='10001' and b#>>'{mine,place}'='1';
  assert b#>>'{rows,0,handle}'='Player_00001';
  assert pg_column_size(b)<8192;
  b:=public.qa_board_page('week','',2147483647);
  assert b->>'current'='1001' and jsonb_array_length(b->'rows')=1;
  assert b#>>'{rows,0,handle}'='Tester';
  b:=public.qa_board_page('month','PLAYER_10000');
  assert b->>'matched'='1' and b#>>'{rows,0,place}'='1';
  assert public.qa_board_page('all','%')->>'matched'='0';
  begin perform public.qa_board_page('invalid'); raise exception 'bad period allowed';
  exception when invalid_parameter_value then null; end;
  begin perform public.qa_board_page('all','',0); raise exception 'bad page allowed';
  exception when invalid_parameter_value then null; end;
end $$;
rollback;
