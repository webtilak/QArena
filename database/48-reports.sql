-- Run once after Step 47. Keep qa_submit available for the old site during rollout.
begin;
do $$ begin
  if to_regprocedure('public.qa_submit(uuid,text,text,jsonb,text,text,text,text,text)') is null
  then raise exception 'Install the original QArena report grader first'; end if;
end $$;
create table public.qa_attempts (
  ticket bigint generated always as identity (start with 1001) primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id text not null references public.challenges(id),
  report_id uuid references public.bug_reports(id) on delete set null,
  created_at timestamptz not null default now(),
  outcome text not null check(outcome in ('Accepted','Rejected','Duplicate')),
  feedback text not null,
  details jsonb not null,
  has_image boolean not null
);
create index qa_attempt_owner on public.qa_attempts(user_id,ticket desc);
create table public.qa_images (
  ticket bigint primary key references public.qa_attempts(ticket) on delete cascade,
  jpeg text not null check(length(jpeg)<=400000)
);
alter table public.qa_attempts enable row level security;
alter table public.qa_images enable row level security;
revoke all on public.qa_attempts,public.qa_images from public,anon,authenticated;
grant select on public.qa_attempts,public.qa_images to authenticated;
create policy read_own on public.qa_attempts for select to authenticated using (user_id=(select auth.uid()));
create policy read_own_image on public.qa_images for select to authenticated using (
  exists(select 1 from public.qa_attempts a where a.ticket=qa_images.ticket and a.user_id=(select auth.uid()))
);

create function public.qa_file_report(p_account uuid,p_lab text,p_evidence jsonb,p_details jsonb,p_image text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  d jsonb:=p_details;
  added boolean;
  result text;
  msg text;
  ref bigint;
  original uuid;
  raw_image bytea;
  field_name text;
begin
  if uid is null or uid is distinct from p_account then raise exception 'Sign in again' using errcode='42501'; end if;
  if p_lab is null or p_lab not in ('calculator','exam','cart','login','registration')
    or jsonb_typeof(d) is distinct from 'object' or length(d::text)>14000
    or jsonb_typeof(p_evidence) is distinct from 'object' or length(p_evidence::text)>1000
  then raise exception 'Invalid submission'; end if;
  foreach field_name in array array['title','description','module','conditions','steps','actual','expected','severity','priority','environment','browser'] loop
    if jsonb_typeof(d->field_name) is distinct from 'string' or btrim(d->>field_name)=''
    then raise exception 'Missing field %',field_name; end if;
  end loop;
  if (select count(*) from jsonb_object_keys(d))<>11 or length(d->>'title')>120 or length(d->>'steps')>1500
    or length(d->>'description')>800 or length(d->>'conditions')>400 or length(d->>'actual')>1000
    or length(d->>'expected')>50 or length(d->>'browser')>40
    or d->>'severity' not in ('Critical','High','Medium','Low') or d->>'priority' not in ('P1','P2','P3','P4')
    or d->>'environment' not in ('Desktop','Mobile','Tablet')
    or d->>'module' not in ('Input validation','Business logic','Navigation','Data persistence','Calculation','Other')
  then raise exception 'Invalid report fields'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,48));
  if (select count(*) from public.qa_attempts where user_id=uid and created_at>now()-interval '1 minute')>=20
  then raise exception 'Slow down' using errcode='QA429'; end if;
  if p_image is not null then
    if length(p_image) not between 16 and 400000 then raise exception 'Image too large'; end if;
    raw_image:=decode(p_image,'base64');
    if substr(raw_image,1,3)<>decode('ffd8ff','hex') or substr(raw_image,length(raw_image)-1,2)<>decode('ffd9','hex')
    then raise exception 'Invalid JPEG'; end if;
    if (select count(*) from public.qa_attempts where user_id=uid and has_image)>=50
    then raise exception 'Image allowance reached' using errcode='QA413'; end if;
  end if;
  if length(btrim(d->>'title'))<5 or length(btrim(d->>'description'))<10 then
    msg:='Describe the affected feature and what went wrong. Use at least 5 characters for the title and 10 for the description.';
  elsif length(btrim(d->>'steps'))<12 then
    msg:='Include the inputs and action in your steps (at least 12 characters).';
  else
    begin
      added:=public.qa_submit(uid,p_lab,d->>'expected',p_evidence,d->>'actual',d->>'title',d->>'steps',d->>'severity',d->>'priority');
    exception when raise_exception then
      if sqlerrm <> 'Observation and expected behaviour do not match' then raise; end if;
      msg:='Check your inputs and compare the observed result with the selected requirement.';
    end;
  end if;
  if msg is not null then result:='Rejected';
  else
    select id into original from public.bug_reports where user_id=uid and challenge_id=p_lab and rule=d->>'expected';
    if original is null then raise exception 'Could not confirm the original report'; end if;
    result:=case when added then 'Accepted' else 'Duplicate' end;
    msg:=case when added then 'Defect verified. Progress saved.' else 'Already reported. No extra XP.' end;
  end if;
  insert into public.qa_attempts(user_id,challenge_id,report_id,outcome,feedback,details,has_image)
    values(uid,p_lab,original,result,msg,d,p_image is not null) returning ticket into ref;
  if p_image is not null then insert into public.qa_images(ticket,jpeg) values(ref,p_image); end if;
  return jsonb_build_object('ticket',ref,'outcome',result,'feedback',msg);
end $$;
revoke all on function public.qa_file_report(uuid,text,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.qa_file_report(uuid,text,jsonb,jsonb,text) to authenticated;
create function public.qa_remove_image(p_ticket bigint) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  update public.qa_attempts set has_image=false where ticket=p_ticket and user_id=auth.uid() and has_image;
  if not found then return false; end if;
  delete from public.qa_images where ticket=p_ticket;
  return true;
end $$;
revoke all on function public.qa_remove_image(bigint) from public,anon,authenticated;
grant execute on function public.qa_remove_image(bigint) to authenticated;
notify pgrst,'reload schema';
commit;
