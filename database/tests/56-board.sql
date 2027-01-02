-- Local synthetic fixtures only. 55-access ends with all TOTP factors removed.
begin;
set local role authenticated;
do $$ begin
  begin perform public.qa_board_page('alias'); raise exception 'missing factor allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into auth.mfa_factors select id,'verified','totp' from auth.users;
savepoint before_players;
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
  -- The partial tail must not shift the preceding full page.
  b:=public.qa_board_page('all','',1000);
  assert jsonb_array_length(b->'rows')=10;
  assert b#>>'{rows,0,handle}'='Player_09991' and b#>>'{rows,9,handle}'='Player_10000';
  -- Search yields exactly 100 ties with this prefix.
  b:=public.qa_board_page('all',' PLAYER_099 ',8);
  assert b->>'matched'='100' and b->>'pages'='10';
  assert b#>>'{rows,0,handle}'='Player_09970' and b#>>'{rows,9,handle}'='Player_09979';
  b:=public.qa_board_page('all','missing',2147483647);
  assert b->>'current'='1' and b->>'pages'='1' and b->'rows'='[]'::jsonb;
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
-- Mixed ranks across a page boundary, including ties on the reverse scan.
reset role;
insert into public.bug_reports(user_id,challenge_id,rule,title,steps,actual,severity,priority,verified_at)
select user_id,'login','two','Example','Example','Example','Low','P2',now()
from public.qa_board_members where handle between 'Player_09901' and 'Player_09995';
set local role authenticated;
do $$
declare b jsonb := public.qa_board_page('all','Player_099',10);
begin
  assert b#>>'{rows,0,handle}'='Player_09991' and b#>>'{rows,4,handle}'='Player_09995';
  assert b#>>'{rows,4,place}'='1' and b#>>'{rows,5,place}'='96';
  assert b#>>'{rows,5,handle}'='Player_09900' and b#>>'{rows,9,handle}'='Player_09999';
end $$;
-- Compare period totals against the canonical XP view for two IST cutoffs.
reset role;
rollback to before_players;
set local test.uid='00000000-0000-4000-8000-000000000001';
set local test.aal='aal2';
do $$
declare period text; boundary timestamptz; expected jsonb; board jsonb;
begin
  foreach period in array array['week','month'] loop
    boundary := date_trunc(period,now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
    insert into public.bug_reports(user_id,challenge_id,rule,title,steps,actual,severity,priority,verified_at)
    select auth.uid(),challenge,'r'||i,'Example','Example','Example','Low','P2',
      case when i<=prior_count then boundary-interval '1 microsecond'
           when i=prior_count+1 then boundary else now() end
    from (values ('exam',6,9),('cart',8,10),('login',1,3)) as t(challenge,prior_count,n)
    cross join lateral generate_series(1,n) i;
    insert into public.bug_reports(user_id,challenge_id,rule,title,steps,actual,severity,priority,verified_at)
    values (auth.uid(),'registration','future','x','x','x','Low','P2',now()+interval '1 day'),
           (auth.uid(),'registration','pending','x','x','x','Low','P2',null);
    select jsonb_build_object('points',sum(xp),'bugs',count(*)) into expected
    from public.xp_transactions where user_id=auth.uid() and verified_at between boundary and now();
    board := public.qa_board_page(period);
    assert expected='{"points":140,"bugs":3}'::jsonb;
    assert board->'mine' @> expected and board->>'total'='1';
    assert board->'rows'=public.qa_board(period)->'rows';
    assert public.qa_board_page('all')->'rows'=public.qa_board('all')->'rows';
    delete from public.bug_reports where user_id=auth.uid();
  end loop;
end $$;
rollback;
