import {createServer} from 'node:http';
import {randomBytes, createHash, timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';

const secret = process.env.GEMS_ADMIN;
if (!secret || secret.length < 32) throw Error('GEMS_ADMIN 환경 변수에 32자 이상의 임의 관리 키를 설정하세요.');
const hash = s => createHash('sha256').update(s).digest();
const db = new DatabaseSync(process.env.GEMS_DB || join(homedir(), '.gems-family.sqlite'));
db.exec(`CREATE TABLE IF NOT EXISTS family (
 id TEXT PRIMARY KEY, token BLOB UNIQUE, profile TEXT, history TEXT, letters TEXT
)`);
const assets = new Map(['parent.html','index.html','styles.css','app.js','family.js','data.js'].map(file =>
  ['/'+file, readFileSync(new URL(file,import.meta.url))]));
const adminActions = ['issue','publish','revoke','inbox'];
const server = createServer(async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  function send(status, data={}) {
    res.writeHead(status,{'Content-Type':'application/json'});
    res.end(JSON.stringify(data));
  }
  const path = req.url === '/' ? '/parent.html' : req.url;
  if (req.method==='GET' && assets.has(path)) {
    res.setHeader('Content-Type',(path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8');
    return res.end(assets.get(path));
  }
  if (path!=='/api/family' || req.method!=='POST' || req.headers['content-type']!=='application/json') return send(404);
  try {
    const chunks=[];
    let size=0;
    for await (const chunk of req) {
      size+=chunk.length;
      if(size>3000000) return send(413);
      chunks.push(chunk);
    }
    const {action,id,profile,message}=JSON.parse(Buffer.concat(chunks));
    const credential=hash(req.headers['x-gems-key']||'');
    if(adminActions.includes(action)){
      if(!timingSafeEqual(credential,hash(secret))) return send(403);
      if(typeof id!=='string'||!id) return send(400);
      const row=db.prepare('SELECT * FROM family WHERE id=?').get(id);
      if(action==='revoke'){
        db.prepare('DELETE FROM family WHERE id=?').run(id);
        return send(200);
      }
      if(action==='inbox') return send(200,{letters:JSON.parse(row?.letters||'[]')});
      if(!profile?.name || !Array.isArray(profile.counts)) return send(400);
      if(action==='publish' && !row) return send(409);
      const code=action==='issue'?randomBytes(18).toString('hex'):null;
      const history=JSON.parse(row?.history||'[]');
      const total=profile.counts.reduce((n,t)=>n+t.count,0);
      if(history.at(-1)?.total!==total) history.push({date:new Date().toISOString(),total});
      db.prepare('INSERT OR REPLACE INTO family VALUES(?,?,?,?,?)').run(id,code?hash(code):row.token,
        JSON.stringify(profile),JSON.stringify(history.slice(-24)),row?.letters||'[]');
      return send(200,{code});
    }
    const row=db.prepare('SELECT * FROM family WHERE token=?').get(credential);
    if(!row) return send(403);
    const letters=JSON.parse(row.letters);
    if(action==='cheer'){
      if(typeof message!=='string'||!message.trim()||message.length>300) return send(400);
      letters.unshift({message:message.trim(),date:new Date().toISOString()});
      letters.splice(100);
      db.prepare('UPDATE family SET letters=? WHERE id=?').run(JSON.stringify(letters),row.id);
    } else if(action!=='view') return send(400);
    return send(200,{profile:JSON.parse(row.profile),history:JSON.parse(row.history),letters});
  }catch { return send(400); }
});
server.listen(Number(process.env.PORT||8787),'127.0.0.1',()=>console.log('READY',server.address().port));