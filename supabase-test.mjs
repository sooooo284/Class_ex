import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {PGlite}=await import(process.env.PGLITE_PATH?pathToFileURL(process.env.PGLITE_PATH).href:'@electric-sql/pglite')
const db=new PGlite()
try {
await db.exec(`create role anon; create role authenticated;create schema auth;create schema storage;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated,anon;
grant all on storage.objects to authenticated,anon;`)
const sql=readFileSync('supabase_setup.sql','utf8')
await db.exec(sql);await db.exec(sql)
const ids=Array.from({length:7},(_,i)=>'aaaaaaaa-bbbb-cccc-dddd-00000000000'+i)
const [t,o,a,b,p,q,z]=ids
for(const id of ids)await db.query('insert into auth.users values ($1,now())',[id])
await db.query('insert into gems.classes(teacher) values ($1),($2)',[t,o])
async function as(id){await db.exec("reset role;set role authenticated;set test.uid='"+id+"'")}
const call=async(sql,args=[])=>(await db.query('select '+sql+' as result',args)).rows[0].result
const load=()=>call('gems_load()')
let rev=0
const save=async(v,op='save')=>rev=await call('gems_save($1,$2,$3)',[rev,JSON.stringify(v),op])
const link=(op,sid,id=null,info={})=>call('gems_manage($1,$2,$3,$4)',[op,sid,id,JSON.stringify(info)])
const d={settings:{goalCurrent:0},students:['a','b'].map(id=>({id,name:id,coins:5,coupons:[],emotion:'happy'})),shopItems:[{id:'x',price:3,name:'book'}],logs:[],homeworks:[{id:'hw'}],hwSubmissions:{},books:[],parentCheers:[],album:[],kediSurvey:[],routineInputs:{},declaredValues:[]}
await db.exec('set role anon')
await assert.rejects(load)
await as(t);await save(d)
await link('student','a',a);await link('student','b',b);await link('parent','a',p);await link('parent','b',q)
await as(o);assert.equal((await load()).state,null);await assert.rejects(link('parent','a',z))
await as(z);assert.equal((await load()).role,'pending');await assert.rejects(save(d))
await as(a);assert.equal((await load()).state.students.length,1)
await assert.rejects(db.exec('select * from gems.classes'))
await assert.rejects(link('parent','a',z));await assert.rejects(save(d))
await save({value:'happy'},'emotion');await save({key:'x'},'buy')
await save({key:'0'},'coupon');await save({key:'2'},'donate')
await assert.rejects(save({key:'x'},'buy'))
await save({key:'b1_csi_1',value:'answer'},'routine')
const file=t+'/'+a+'/aaaa.jpg'
await db.query("insert into storage.objects values ('gems-private',$1)",[file])
await save({key:'hw',value:'note',photo:'gems:'+file},'mission');await save({key:'hw',value:'again',photo:'gems:'+file},'mission')
assert.equal((await load()).state.students[0].coins,2)
await as(b);
const oldRev=rev;
rev=1;await save({value:'sad'},'emotion');assert.equal(rev,oldRev+1)
await assert.rejects(call('gems_save(1,$1,$2)',[JSON.stringify({value:'angry'}),'emotion']))
await assert.rejects(save({_binding:'wrong',value:'happy'},'emotion'))
assert.deepEqual((await load()).state.hwSubmissions,{})
assert.equal(await call('(select count(*)::int from storage.objects)'),0)
await assert.rejects(save({photo:'gems:'+file},'avatar'))
await as(p);assert.equal((await load()).profile,null);await assert.rejects(save({value:'hi'},'cheer'))
await as(t);await link('publish','a',null,{name:'a',photo:'gems:'+file})
assert.equal((await load()).responses.a.b1_csi_1,'answer')
await as(p);assert.equal((await load()).profile.name,'a')
assert.equal(await call('(select count(*)::int from storage.objects)'),1)
await save({value:'hi'},'cheer')
await assert.rejects(save({key:'x'},'buy'))
await as(q);assert.equal((await load()).profile,null);assert.equal((await load()).letters.length,0)
await as(t);assert.equal((await load()).state.parentCheers[0].message,'hi')
await assert.rejects(call('gems_save(0,$1)',[JSON.stringify(d)]))
await link('unlink','a',p);await as(p);assert.equal((await load()).role,'pending')
await as(t);
await save({...d,_reportStudent:'a'},'student_report')
await save(d,'class_report')
await save({...d,settings:{goalCurrent:2},students:d.students.map(s=>({...s,coins:3}))},'donate')
await save(d,'restore');await as(a);assert.equal((await load()).role,'pending')
await db.exec('reset role;alter table gems.records disable row level security')
await as(t);await assert.rejects(load)
await db.exec('reset role;alter table gems.records enable row level security')
assert.equal(await call('(select count(*)::int from gems.reports)'),2)
assert.equal(await call('(select count(*)::int from gems.donations)'),3)
console.log('PASS: SQL rerun, RLS, role isolation, photo access, purchases, missions, parent publication, conflict, revocation, restore')
} catch(e){console.error(e.message,e.where,e.position,e.stack?.slice(0,500));process.exitCode=1} finally{await db.close()}
