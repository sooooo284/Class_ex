-- 마음보석 교실. SQL Editor에서 전체 실행. 아래의 교사 등록 예시는 가입 후 별도로 실행.
begin;
create schema if not exists gems;
revoke all on schema gems from public,anon,authenticated;
create table if not exists gems.classes(
 teacher uuid primary key references auth.users(id), revision bigint not null default 0,
 last_teacher_edit bigint not null default 0, document jsonb, updated_at timestamptz default now());
create table if not exists gems.students(
 teacher uuid references gems.classes, sid text, name text not null, details jsonb not null, last_edit bigint not null default 0,
 primary key(teacher,sid));
create table if not exists gems.members(
 account uuid primary key references auth.users on delete cascade,
 teacher uuid not null, sid text not null, kind text not null check(kind in ('student','parent')),
 foreign key(teacher,sid) references gems.students on delete cascade, check(account<>teacher));
create unique index if not exists one_student on gems.members(teacher,sid) where kind='student';
create table if not exists gems.publications(
 teacher uuid, sid text, profile jsonb not null, published_at timestamptz default now(),
 primary key(teacher,sid), foreign key(teacher,sid) references gems.students on delete cascade);
create table if not exists gems.events(
 seq bigint generated always as identity primary key, teacher uuid references gems.classes,
 sid text, actor uuid, kind text, delta integer, detail jsonb, created_at timestamptz default now());
create table if not exists gems.responses(
 teacher uuid, sid text, answers jsonb not null default '{}',
 primary key(teacher,sid), foreign key(teacher,sid) references gems.students on delete cascade);
-- 현재 상태의 관계형 색인. 원본 문서와 한 트랜잭션에서 갱신.
create table if not exists gems.records(
 teacher uuid references gems.classes, category text, item_key text, sid text,
 data jsonb not null, primary key(teacher,category,item_key));
create table if not exists gems.backups(
 teacher uuid references gems.classes, revision bigint, document jsonb, created_at timestamptz default now(),
 primary key(teacher,revision));
create table if not exists gems.reports(
 id uuid primary key default gen_random_uuid(), teacher uuid references gems.classes, sid text,
 report_type text, content jsonb not null, created_at timestamptz default now());
create table if not exists gems.donations(
 id uuid primary key default gen_random_uuid(), teacher uuid references gems.classes, sid text,
 amount integer not null check(amount>0), source text, donated_at timestamptz default now());
create index if not exists gems_event_lookup on gems.events(teacher,sid,kind);
create index if not exists gems_member_lookup on gems.members(teacher,sid);
do $$ declare t text; begin
 foreach t in array array['classes','students','members','publications','events','responses','records','backups','reports','donations'] loop
 execute format('alter table gems.%I enable row level security',t);
 execute format('revoke all on gems.%I from public, anon, authenticated',t);
 end loop;
end $$;
-- 보호 설정이 누락되면 승인된 계정도 열지 않는다.
create or replace function gems.ready() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from storage.buckets where id='gems-private' and not public)
 and (select count(*)=10 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  where n.nspname='gems' and c.relrowsecurity and c.relname in
  ('classes','students','members','publications','events','responses','records','backups','reports','donations'))
 and (select relrowsecurity from pg_catalog.pg_class where oid='storage.objects'::regclass)
 and (select count(*)=6 from pg_catalog.pg_policies where schemaname='storage' and tablename='objects'
  and policyname in ('gems_guard','gems_write','gems_read','gems_anon','gems_no_update','gems_no_delete'))
$$;
-- 직접 테이블 접근은 기본 거부. 아래 함수만 명시적으로 허용한다.
create or replace function gems.who() returns table(owner_id uuid,role_name text,child text)
 language sql stable security definer set search_path='' as $$
 select teacher,'teacher',null::text from gems.classes where teacher=auth.uid() and gems.ready() and exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null)
 union all select teacher,kind,sid from gems.members where account=auth.uid() and gems.ready() and exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null)
 and not exists(select 1 from gems.classes where teacher=auth.uid())
$$;

create or replace function public.gems_load() returns jsonb
 language plpgsql security definer set search_path='' as $$
declare u record; c gems.classes; d jsonb; s jsonb; result jsonb;
begin
 if gems.ready() is not true then raise exception 'security setup incomplete'; end if;
 select * into u from gems.who();
 if not found then return jsonb_build_object('role','pending'); end if;
 select * into c from gems.classes where teacher=u.owner_id;
 d:=c.document;
 if u.role_name='teacher' then
  result:=jsonb_build_object('state',d,'links',coalesce((select jsonb_agg(to_jsonb(m)-'teacher') from gems.members m where teacher=u.owner_id),'[]'),
   'responses',coalesce((select jsonb_object_agg(sid,answers) from gems.responses where teacher=u.owner_id),'{}'));
 elsif u.role_name='student' then
  select details into strict s from gems.students where teacher=u.owner_id and sid=u.child;
  result:=jsonb_build_object('state',jsonb_build_object(
   'settings',d->'settings','students',jsonb_build_array(s),'books',d->'books','shopItems',d->'shopItems',
   'homeworks',d->'homeworks','activeRoutineId','csi','declaredValues','[]'::jsonb,'album','[]'::jsonb,
   'logs','[]'::jsonb,'kediSurvey','[]'::jsonb,
   'routineInputs',coalesce((select answers from gems.responses where teacher=u.owner_id and sid=u.child),'{}'),
   'parentCheers',coalesce((select jsonb_agg(v) from jsonb_array_elements(d->'parentCheers') v where v->>'studentId'=u.child),'[]'),
   'hwSubmissions',coalesce((select jsonb_object_agg(key,jsonb_build_object(u.child,value->u.child))
    from jsonb_each(d->'hwSubmissions') where value ? u.child),'{}')));
 else
  result:=jsonb_build_object('profile',(select profile from gems.publications where teacher=u.owner_id and sid=u.child),
   'letters',coalesce((select jsonb_agg(detail order by seq desc) from gems.events where teacher=u.owner_id and sid=u.child
     and actor=auth.uid() and kind='cheer'),'[]'));
 end if;
 return result||jsonb_build_object('role',u.role_name,'child',u.child,'owner',u.owner_id,'revision',c.revision);
end $$;

create or replace function public.gems_manage(op text,student text,account_id uuid default null,info jsonb default '{}')
 returns void language plpgsql security definer set search_path='' as $$
declare t uuid:=auth.uid(); s jsonb; hist jsonb;
begin
 perform 1 from gems.classes where teacher=t and exists(select 1 from gems.who() where role_name='teacher') for update;
 if not found then raise exception 'teacher only'; end if;
 select details into strict s from gems.students where teacher=t and sid=student;
 if op in ('student','parent') then
  if not exists(select 1 from auth.users where id=account_id and email_confirmed_at is not null)
   or exists(select 1 from gems.classes where teacher=account_id) then raise exception 'verify account'; end if;
  insert into gems.members values(account_id,t,student,op);
 elsif op='unlink' then
  delete from gems.members where teacher=t and sid=student and account=account_id;
 elsif op='publish' then
  select profile->'history' into hist from gems.publications where teacher=t and sid=student;
  insert into gems.publications values(t,student,info||jsonb_build_object('history',coalesce(hist,'[]')||
    jsonb_build_array(jsonb_build_object('date',now(),'coins',s->'coins'))),now())
  on conflict(teacher,sid) do update set profile=excluded.profile,published_at=now();
 elsif op='hide' then delete from gems.publications where teacher=t and sid=student;
 else raise exception 'invalid operation'; end if;
end $$;

create or replace function gems.store(t uuid,d jsonb,reason text) returns bigint
 language plpgsql set search_path='' as $$
declare v jsonb; prev jsonb; k text; n bigint; olddoc jsonb; student text; diff integer;
begin
 select document into olddoc from gems.classes where teacher=t;
 if jsonb_typeof(d->'students') is distinct from 'array' or jsonb_typeof(d->'settings') is distinct from 'object'
 or d->'settings' ?| array['teacherPassword','studentCode','parentCode'] then raise exception 'invalid class'; end if;
 if (select count(distinct a->>'id') from jsonb_array_elements(d->'students') a)<>jsonb_array_length(d->'students') then raise exception 'duplicate student'; end if;
 if reason='restore' then
  insert into gems.backups(teacher,revision,document) select teacher,revision,document||jsonb_build_object('_archive',jsonb_build_object(
    'answers',(select jsonb_agg(to_jsonb(x)) from gems.responses x where x.teacher=t),
    'publications',(select jsonb_agg(to_jsonb(x)) from gems.publications x where x.teacher=t),
    'links',(select jsonb_agg(to_jsonb(x)) from gems.members x where x.teacher=t))) from gems.classes where teacher=t and document is not null;
  delete from gems.students where teacher=t;
 end if;
 delete from gems.students where teacher=t and sid not in (select a->>'id' from jsonb_array_elements(d->'students') a);
 for v in select * from jsonb_array_elements(d->'students') loop
  student:=v->>'id';
  select details into prev from gems.students where teacher=t and sid=student;
  if prev->>'name' is distinct from v->>'name' then
   delete from gems.members where teacher=t and sid=student;
   delete from gems.publications where teacher=t and sid=student;
  end if;
  insert into gems.students(teacher,sid,name,details) values(t,student,v->>'name',v)
  on conflict(teacher,sid) do update set name=excluded.name, details=excluded.details;
  diff:=(v->>'coins')::int-coalesce((prev->>'coins')::int,0);
  if diff<>0 or v->'coupons' is distinct from prev->'coupons' then
   insert into gems.events(teacher,sid,actor,kind,delta,detail) values(t,student,auth.uid(),'coins',diff,
    jsonb_build_object('reason',reason,'balance',v->'coins','coupons',v->'coupons'));
  end if;
  if v->'emotion' is distinct from prev->'emotion' then
   insert into gems.events(teacher,sid,actor,kind,detail) values(t,student,auth.uid(),'weather',v->'emotion');
  end if;
 end loop;
 if d#>'{settings,goalCurrent}' is distinct from olddoc#>'{settings,goalCurrent}' then
  insert into gems.events(teacher,actor,kind,delta,detail) values(t,auth.uid(),'goal',
   (d#>>'{settings,goalCurrent}')::int-coalesce((olddoc#>>'{settings,goalCurrent}')::int,0),to_jsonb(reason));
 end if;
 foreach k in array array['books','shopItems','declaredValues','album','parentCheers','homeworks','kediSurvey','hwSubmissions','routineInputs'] loop
  if d->k is not distinct from olddoc->k then continue; end if;
  delete from gems.records where teacher=t and category=k;
  if k='hwSubmissions' then
   insert into gems.records select t,k,jsonb_build_array(h.key,b.key)::text,b.key,b.value from jsonb_each(d->k) h cross join lateral jsonb_each(h.value) b;
  elsif k='routineInputs' then
   insert into gems.records select t,k,key,null,value from jsonb_each(d->k);
  else
   insert into gems.records select t,k,ord::text,value->>'studentId',value from jsonb_array_elements(d->k) with ordinality as a(value,ord);
  end if;
 end loop;
 update gems.classes set document=d,revision=revision+1,updated_at=now(),
  last_teacher_edit=case when auth.uid()=t then revision+1 else last_teacher_edit end
  where teacher=t returning revision into n;
 return n;
end $$;

create or replace function public.gems_save(expected bigint,payload jsonb,op text default 'save')
 returns bigint language plpgsql security definer set search_path='' as $$
declare u record; d jsonb; r bigint; s jsonb; idx int; k text:=payload->>'key'; v text:=payload->>'value';
 price int; item jsonb; balance int; goal int; photo text:=payload->>'photo'; letter jsonb;
begin
 select * into u from gems.who();
 if not found then raise exception 'not assigned'; end if;
 if payload ? '_binding' then
  if payload->>'_binding' is distinct from (auth.uid()::text||':'||u.owner_id::text||':'||coalesce(u.child,'')||':'||u.role_name)
    then raise exception 'account changed'; end if;
  payload:=payload-'_binding';
 end if;
 select document,revision into d,r from gems.classes where teacher=u.owner_id for update;
 if r is distinct from expected and (u.role_name='teacher' or expected is null or expected>r or
    exists(select 1 from gems.classes where teacher=u.owner_id and last_teacher_edit>expected) or
    exists(select 1 from gems.students where teacher=u.owner_id and sid=u.child and last_edit>expected))
 then raise exception 'revision conflict'; end if;
 if u.role_name='teacher' then
  if op in ('student_report','class_report') then
   insert into gems.reports(teacher,sid,report_type,content) values(auth.uid(),payload->>'_reportStudent',op,
    case when op='student_report' then (select entry from jsonb_array_elements(payload->'students') entry where entry->>'id'=payload->>'_reportStudent')
    else jsonb_build_object('survey',payload->'kediSurvey','values',payload->'declaredValues','album',payload->'album') end);
   payload:=payload-'_reportStudent';
  end if;
  if payload->'logs'->0 is distinct from d->'logs'->0 then
   insert into gems.events(teacher,actor,kind,detail) values(auth.uid(),auth.uid(),'activity',payload->'logs'->0);
  end if;
  if op in ('donate','buy') then
   insert into gems.donations(teacher,sid,amount,source)
    select u.owner_id,x.sid,(x.details->>'coins')::int-(entry->>'coins')::int,op
    from gems.students x join jsonb_array_elements(payload->'students') entry on entry->>'id'=x.sid
    where x.teacher=u.owner_id and (x.details->>'coins')::int>(entry->>'coins')::int and
     (payload#>>'{settings,goalCurrent}')::int>(d#>>'{settings,goalCurrent}')::int;
  end if;
  return gems.store(u.owner_id,payload,case when op='restore' then op else coalesce(payload->'logs'->>0,op) end);
 end if;
 if not exists(select 1 from gems.members where account=auth.uid() and teacher=u.owner_id and sid=u.child and kind=u.role_name)
 then raise exception 'revoked'; end if;
 select value,ordinality-1 into strict s,idx from jsonb_array_elements(d->'students') with ordinality where value->>'id'=u.child;
 balance:=(s->>'coins')::int; goal:=(d#>>'{settings,goalCurrent}')::int;
 if length(payload::text)>12000 or length(v)>3000 or v ~ '[<>]' then raise exception 'invalid text'; end if;
 if photo is not null and photo<>'' and (photo !~ ('^gems:'||u.owner_id||'/'||auth.uid()||'/[0-9a-f-]+\.jpg$')
  or not exists(select 1 from storage.objects where bucket_id='gems-private' and name=substr(photo,6)))
 then raise exception 'invalid image'; end if;
 if u.role_name='parent' then
  if op is distinct from 'cheer' or nullif(trim(v),'') is null or length(v)>300 or not exists(
    select 1 from gems.publications where teacher=u.owner_id and sid=u.child) then raise exception 'not published'; end if;
  letter:=jsonb_build_object('id',gen_random_uuid(),'message',v,'studentId',u.child,'studentName',s->>'name','sender','보호자','date',current_date);
  d:=jsonb_set(d,'{parentCheers}',jsonb_build_array(letter)||(d->'parentCheers'));
  insert into gems.events(teacher,sid,actor,kind,detail) values(u.owner_id,u.child,auth.uid(),op,letter);
 elsif op='emotion' and v in ('happy','excited','calm','tired','sad','angry') then
  s:=jsonb_set(s,'{emotion}',to_jsonb(v));
 elsif op='avatar' and photo<>'' then s:=jsonb_set(s,'{avatarImage}',to_jsonb(photo));
 elsif op='coupon' and k ~ '^[0-9]{1,6}$' and (s->'coupons'->(k::int)) is not null then
  s:=jsonb_set(s,'{coupons}',(s->'coupons')-(k::int));
 elsif op='buy' or (op='donate' and k in ('2','5')) then
  if op='buy' then
   select a into strict item from jsonb_array_elements(d->'shopItems') a where a->>'id'=k;
   price:=(item->>'price')::int;
  else price:=k::int; end if;
  if price is null or price<1 or price>balance then raise exception 'invalid price or balance'; end if;
  balance:=balance-price;
  if op='donate' or item->>'name' like '%기부%' then goal:=goal+price;
   insert into gems.donations(teacher,sid,amount,source) values(u.owner_id,u.child,price,op);
  else s:=jsonb_set(s,'{coupons}',(s->'coupons')||jsonb_build_array(jsonb_build_object('icon',item->'icon','name',item->'name'))); end if;
 elsif op='mission' and exists(select 1 from jsonb_array_elements(d->'homeworks') a where a->>'id'=k) then
  if d#>array['hwSubmissions',k,u.child] is null then balance:=balance+2;goal:=goal+2; end if;
  d:=jsonb_set(d,array['hwSubmissions',k],coalesce(d#>array['hwSubmissions',k],'{}')||
    jsonb_build_object(u.child,jsonb_build_object('note',v,'photo',photo,'date',current_date)));
 elsif op='routine' and k ~ '^[A-Za-z0-9_-]{1,150}$' then
  insert into gems.responses as a values(u.owner_id,u.child,jsonb_build_object(k,v))
  on conflict(teacher,sid) do update set answers=a.answers||excluded.answers;
 elsif op='mindful' then
  insert into gems.events(teacher,sid,actor,kind,detail) values(u.owner_id,u.child,auth.uid(),op,to_jsonb(v));
 else raise exception 'action not permitted'; end if;
 s:=jsonb_set(s,'{coins}',to_jsonb(balance));
 d:=jsonb_set(d,array['students',idx::text],s);
 d:=jsonb_set(d,'{settings,goalCurrent}',to_jsonb(goal));
 update gems.students set last_edit=r+1 where teacher=u.owner_id and sid=u.child;
 return gems.store(u.owner_id,d,op);
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('gems-private','gems-private',false,5242880,array['image/jpeg'])
 on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg'];
create or replace function public.gems_file(path text,writing boolean)
 returns boolean language plpgsql stable security definer set search_path='' as $$
declare u record; ref text:='gems:'||path;
begin
 select * into u from gems.who();
 if not found or split_part(path,'/',1)<>u.owner_id::text then return false; end if;
 if writing then return u.role_name in ('teacher','student') and path ~ ('^'||u.owner_id||'/'||auth.uid()||'/[0-9a-f-]+\.jpg$'); end if;
 if u.role_name='teacher' then return true; end if;
 if u.role_name='parent' then
  return exists(select 1 from gems.publications where teacher=u.owner_id and sid=u.child and profile->>'photo'=ref);
 end if;
 return exists(select 1 from gems.students where teacher=u.owner_id and sid=u.child and details->>'avatarImage'=ref)
 or exists(select 1 from gems.records where teacher=u.owner_id and category='hwSubmissions' and sid=u.child and data->>'photo'=ref)
 or (split_part(path,'/',2)=auth.uid()::text);
end $$;
drop policy if exists gems_read on storage.objects;
drop policy if exists gems_write on storage.objects;
drop policy if exists gems_guard on storage.objects;
create policy gems_read on storage.objects for select to authenticated using(bucket_id='gems-private' and public.gems_file(name,false));
create policy gems_write on storage.objects for insert to authenticated with check(bucket_id='gems-private' and public.gems_file(name,true));
create policy gems_guard on storage.objects as restrictive for all to authenticated
 using(bucket_id<>'gems-private' or public.gems_file(name,false))
 with check(bucket_id<>'gems-private' or public.gems_file(name,true));
drop policy if exists gems_anon on storage.objects;
create policy gems_anon on storage.objects as restrictive for all to anon using(bucket_id<>'gems-private') with check(bucket_id<>'gems-private');
drop policy if exists gems_no_update on storage.objects;
drop policy if exists gems_no_delete on storage.objects;
create policy gems_no_update on storage.objects as restrictive for update to authenticated using(bucket_id<>'gems-private') with check(bucket_id<>'gems-private');
create policy gems_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'gems-private');
revoke all on all functions in schema gems from public,anon,authenticated;
revoke all on function public.gems_load(),public.gems_save(bigint,jsonb,text),public.gems_manage(text,text,uuid,jsonb),public.gems_file(text,boolean) from public,anon,authenticated;
grant execute on function public.gems_load(),public.gems_save(bigint,jsonb,text),public.gems_manage(text,text,uuid,jsonb),public.gems_file(text,boolean) to authenticated;
do $$ begin
 if gems.ready() is not true then raise exception 'security setup incomplete'; end if;
end $$;
commit;
-- 첫 교사 가입 및 이메일 확인 후 UID와 이메일을 모두 교체하고 별도로 실행하세요.
-- insert into gems.classes(teacher) select id from auth.users where id='00000000-0000-0000-0000-000000000000' and email='teacher@example.com' and email_confirmed_at is not null on conflict do nothing;
