import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
const admin=randomBytes(32).toString('hex');
const child=spawn(process.execPath,['family-server.mjs'],{env:{...process.env,GEMS_ADMIN:admin,GEMS_DB:':memory:',PORT:'0'},stdio:['ignore','pipe','inherit']});
try{
  const [line]=await once(child.stdout,'data');
  const base='http://127.0.0.1:'+line.toString().trim().split(' ')[1];
  for(const file of ['','/index.html','/family.js','/app.js']){
    const response=await fetch(base+file);
    assert.equal(response.status,200);
    if(!file) new Function((await response.text()).split('<script>')[1].split('</script>')[0]);
  }
  async function call(action,key,id,status=200){
    const res=await fetch(base+'/api/family',{method:'POST',headers:{'Content-Type':'application/json','X-Gems-Key':key},
      body:JSON.stringify({action,id,profile:{name:id,counts:[{count:2}]},message:'private letter'})});
    assert.equal(res.status,status,action);
    return res.json();
  }
  const a=(await call('issue',admin,'A')).code;
  const b=(await call('issue',admin,'B')).code;
  assert.notEqual(a,b);
  assert.equal((await call('view',a,'B')).profile.name,'A');
  await call('view','2027','A',403);
  await call('inbox',a,'B',403);
  await call('publish',a,'B',403);
  await call('cheer',a,'B');
  assert.equal((await call('view',b,'A')).letters.length,0);
  assert.equal((await call('inbox',admin,'A')).letters.length,1);
  const next=(await call('issue',admin,'A')).code;
  await call('view',a,'A',403);
  await call('publish',admin,'A');
  await call('view',next,'A');
  await call('revoke',admin,'A');
  await call('view',next,'A',403);
  await call('view',b,'B');
  console.log('PASS');
}finally{child.kill();}