-- Run after Part 13. No existing scores or records are removed.
begin;
revoke insert(challenge_id,rule,title,steps,actual,severity,priority) on public.bug_reports from authenticated;
revoke insert on public.bug_reports from authenticated;
create or replace function public.qa_submit(
  p_account uuid, p_lab text, p_expected text, p_evidence jsonb,
  p_actual text, p_title text, p_steps text, p_severity text, p_priority text
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  e jsonb := p_evidence;
  found_rule text;
  a integer;
  b integer;
  c integer;
  amount integer;
  coupon text;
  saved uuid;
begin
  if owner_id is null or owner_id is distinct from p_account then
    raise exception 'Sign in again' using errcode='42501';
  end if;
  if jsonb_typeof(e) is distinct from 'object' or length(e::text)>1000 or
    nullif(btrim(p_title),'') is null or nullif(btrim(p_steps),'') is null or nullif(btrim(p_actual),'') is null then
    raise exception 'Invalid report';
  end if;
  -- Grade the submitted practice scenario. No raw login/registration fields required.
  case p_lab
    when 'login' then
      found_rule := case
        when e @> '{"blank":true,"empty":true}' then 'both'
        when e @> '{"blank":true,"empty":false}' then 'email'
        when e @> '{"empty":true,"blank":false}' then 'password'
        when e @> '{"short":true,"blank":false,"empty":false}' then 'short'
        when e @> '{"bad":true,"blank":false,"short":false}' then 'format' end;
    when 'registration' then
      if e @> '{"ready":true}' then
        found_rule := case when e @> '{"name":false}' then 'name'
          when e @> '{"email":false}' then 'email' when e @> '{"phone":false}' then 'phone'
          when e @> '{"match":false}' then 'match' when e @> '{"terms":false}' then 'terms' end;
      end if;
    when 'calculator' then
      a := (e->>'a')::integer;
      b := (e->>'b')::integer;
      if a between -999 and 999 and b between -999 and 999 then
        found_rule := case
          when e->>'op'='+' and b<0 then 'sum'
          when e->>'op'='−' and a<b then 'difference'
          when e->>'op'='×' and b=0 and a<>0 then 'product'
          when e->>'op'='÷' and b=0 then 'zero'
          when e->>'op'='÷' and mod(a,nullif(b,0))<>0 then 'fraction' end;
      end if;
    when 'cart' then
      a := (e->>'a')::integer;
      b := (e->>'b')::integer;
      c := (e->>'c')::integer;
      coupon := e->>'coupon';
      if a between 0 and 9 and b between 0 and 9 and c between 0 and 9 then
        amount := a*100+b*300+c*800;
        found_rule := case when amount=0 then 'empty'
          when greatest(a,b,c)>5 then 'limit' when coupon='OLD20' then 'expired'
          when coupon='SAVE10' and amount>=1000 then 'discount'
          when coupon='SAVE10' then 'tax' when coupon<>'' or coupon is null then null
          when amount=1000 then 'threshold'
          when amount<1000 and a*b+b*c+a*c>0 then 'delivery'
          when b=3 then 'subtotal' end;
      end if;
    when 'exam' then
      found_rule := case p_actual
        when 'Next moved from Q2 to Q4.' then 'next'
        when 'Mark for review left Q3 unflagged.' then 'flag'
        when 'Q5 retained the previous option after a different option was selected.' then 'save'
        when 'Clear answer left Q4 answered.' then 'clear'
        when 'Reconnected. The saved Q2 answer disappeared.' then 'restore'
        when 'Blank attempt submitted manually. Score 0/5.' then 'blank'
        when 'Submitted manually. 5 correct. Score 4/5.' then 'marks'
        when 'Time expired. Auto-submitted. 5 correct. Score 4/5.' then 'marks' end;
    else raise exception 'Unknown challenge';
  end case;
  if found_rule is null or found_rule is distinct from p_expected then
    raise exception 'Observation and expected behaviour do not match';
  end if;
  insert into public.bug_reports(user_id,challenge_id,rule,title,steps,actual,severity,priority,verified_at)
    values(owner_id,p_lab,found_rule,btrim(p_title),btrim(p_steps),p_actual,p_severity,p_priority,now())
    on conflict(user_id,challenge_id,rule) do nothing returning id into saved;
  return saved is not null;
end;
$$;
revoke all on function public.qa_submit(uuid,text,text,jsonb,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.qa_submit(uuid,text,text,jsonb,text,text,text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
select has_function_privilege('authenticated','public.qa_submit(uuid,text,text,jsonb,text,text,text,text,text)','EXECUTE') as signed_in,
has_function_privilege('anon','public.qa_submit(uuid,text,text,jsonb,text,text,text,text,text)','EXECUTE') as guest;
