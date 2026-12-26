// Auth owns the session. Only the RPC decides the class and the role.
const byId = id => document.getElementById(id);
let db, account, classroom, revision, cloudRecord;
let queue = Promise.resolve(), pending = 0, failed = false, signingOut = false;
const photoPaths = new Map();
const pictureKeys = new Set(['photo','avatarImage']);
const loginMessage = text => byId('login-error-msg').textContent = text;

function statusLine(message, error=false) {
  const bar = byId('sync');
  bar.hidden = !message;
  bar.classList.toggle('error',error);
  bar.textContent = message;
}
function reportError(error) {
  const labels = {
    'Invalid login credentials':'이메일 또는 비밀번호가 올바르지 않습니다.',
    'Email not confirmed':'메일의 가입 확인 링크를 열어 주세요.',
    'User already registered':'이미 가입한 계정입니다.',
    'verify account':'계정 번호와 이메일 확인 여부를 확인하세요.',
    'invalid text':'내용의 길이를 줄이고 꺾쇠 문자를 제외하세요.'
  };
  const detail = error?.code==='PGRST202' ? 'Supabase에서 supabase_setup.sql을 먼저 실행하세요.' :
    error?.code==='23505' ? '이미 연결된 계정 또는 학생입니다. 이전 연결을 확인하세요.' :
    labels[error?.message] || error?.message || '네트워크와 Supabase 설정을 확인하세요.';
  const message = detail.includes('revision conflict')
    ? '다른 기기에서 먼저 변경했습니다. 이 화면의 변경은 저장되지 않았습니다. 백업 후 새로고침하세요.'
    : '요청 실패 · ' + detail;
  if (document.body.classList.contains('locked')) loginMessage(message);
  else statusLine(message,true);
}
async function rpc(fn,args={}) {
  const {data,error} = await db.rpc('gems_'+fn,args);
  if (error) throw error;
  return data;
}

// Preserve only known, fixed-form event handlers in the original classroom templates.
function setupTemplates(){
  const allowed = /^(?:(?:openStudentModal|setStudentEmotion|giveTreasureCoin|rewardWholeClass|selectBookForRoutine|openBookModal|deleteBook|buyShopItem|deleteAlbum)\('[\w-]+'\)|useCoupon\('[\w-]+', \d+\)|saveRoutineInput\('[\w-]+', this\.value\)|updateKediScore\(\d+, '(?:pre|post)', this\.value\))$/;
  DOMPurify.addHook('uponSanitizeAttribute',(_,attr)=>{
    if (['onclick','onchange','oninput'].includes(attr.attrName) && allowed.test(attr.attrValue))
      attr.forceKeepAttr = true;
  });
}
function safeView(node) {
  return {set html(value){
    node.innerHTML = DOMPurify.sanitize(value,{FORBID_TAGS:['style','form','iframe','svg','math'],FORBID_ATTR:['id','name','form','autofocus']});
  }};
}

async function picture(data,upload) {
  if (!data || typeof data !== 'string') return data;
  const bucket=db.storage.from('gems-private');
  if (upload) {
    if(photoPaths.has(data)) return photoPaths.get(data);
    if(!data.startsWith('data:image/jpeg;base64,')) throw Error('사진은 앱에서 압축한 JPEG만 저장할 수 있어요.');
    const path=classroom+'/'+account+'/'+crypto.randomUUID()+'.jpg';
    const blob=await (await fetch(data)).blob();
    const {error}=await bucket.upload(path,blob,{contentType:'image/jpeg',upsert:false});
    if(error) throw error;
    photoPaths.set(data,'gems:'+path);
    return 'gems:'+path;
  }
  if (!data.startsWith('gems:')) throw Error('비공개 사진 경로를 확인하세요.');
  const {data:blob,error}=await bucket.download(data.slice(5));
  if (error) throw error;
  const src=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('사진을 읽지 못했습니다.'));
    reader.readAsDataURL(blob);
  });
  photoPaths.set(src,data);
  return src;
}
async function photos(obj,upload){
  if(obj && typeof obj==='object'){
    for(const [k,v] of Object.entries(obj)){
      if(pictureKeys.has(k) && typeof v==='string' && v) obj[k]=await picture(v,upload);
      else if(v && typeof v==='object') await photos(v,upload);
    }
  }
  return obj;
}
function cleanClass(input) {
  if(!input?.settings || typeof input.settings.className!=='string' || !Array.isArray(input.students)) throw Error('학급 백업 파일 형식이 아닙니다.');
  const d=structuredClone(input);
  for(const k of ['teacherPassword','studentCode','parentCode']) delete d.settings[k];
  for(const s of d.students){
    delete s.familyId;
    if(typeof s.name!=='string'||!s.id||!Number.isInteger(s.coins)) throw Error('학생 이름·번호·잔액을 확인하세요.');
    s.coupons ??= [];
  }
  for(const k of ['books','shopItems','declaredValues','album','parentCheers','homeworks','logs','kediSurvey']){
    d[k] ??= [];
    if(!Array.isArray(d[k])) throw Error('잘못된 백업 항목 · '+k);
  }
  d.routineInputs ??= {};
  d.hwSubmissions ??= {};
  d.settings.milestones ??= ['간식 파티','자유놀이','보드게임 데이'];
  return d;
}

function saveState(op='save',payload={}) {
  if(failed || !account || !currentUserRole || signingOut) return;
  const copy=currentUserRole==='teacher'?cleanClass(state):structuredClone(payload);
  if (op==='student_report') copy._reportStudent=selectedStudentId;
  copy._binding=[account,classroom,cloudRecord.child||'',currentUserRole].join(':');
  pending++;
  statusLine('저장 중…');
  queue=queue.then(async()=>{
    if(failed) return;
    revision=await rpc('save',{expected:revision,op,payload:await photos(copy,true)});
  }).catch(err=>{failed=true; reportError(err);}).finally(()=>{
    pending--;
    if(!pending&&!failed) statusLine('');
  });
  return queue;
}
window.addEventListener('beforeunload',e=>{
  if(!signingOut&&(pending||failed)){e.preventDefault(); e.returnValue='';}
});
async function refreshCloud(){
  await queue;
  if(failed&&!confirm('저장하지 못한 변경이 사라집니다. 새로고침할까요?')) return;
  failed=false;
  location.reload();
}
async function restoreClass(input){
  if(currentUserRole!=='teacher'||failed) return;
  const d=cleanClass(input);
  if(!confirm('이 계정의 학급 전체를 교체할까요? 기존 학급은 서버에 백업되고 학생·학부모 연결, 개인 답변과 공개 자료는 해제됩니다. 기기 원본은 유지됩니다.')) return;
  await queue;
  if(failed) return;
  document.body.classList.add('locked');
  byId('waiting').hidden=true;
  byId('login-overlay').classList.remove('hidden');
  loginMessage('자료와 사진을 이전하는 중입니다. 잠시 기다려 주세요.');
  try {
    const payload=await photos(d,true);
    payload._binding=[account,classroom,"","teacher"].join(":");
    await rpc('save',{expected:revision,op:'restore',payload});
    location.reload();
  }catch(e){
    document.body.classList.remove('locked');
    byId('login-overlay').classList.add('hidden');
    reportError(e);
  }
}
async function migrateLocal(){
  try {
    const raw=localStorage.getItem(STORAGE_KEY);
    if(!raw) throw Error('이 브라우저에 이전 자료가 없습니다. 전체 백업 JSON을 사용하세요.');
    await restoreClass(JSON.parse(raw));
  } catch(e){reportError(e);}
}

async function logout(){
  await queue;
  if(failed&&!confirm('저장되지 않은 변경이 있습니다. 로그아웃할까요?'))return;
  signingOut=true;
  document.body.classList.add('locked');
  byId('login-overlay').classList.remove('hidden');
  const {error}=await db.auth.signOut({scope:'local'});
  if(error){
    signingOut=false;
    byId('waiting').hidden=false;
    return reportError(error);
  }
  location.replace(location.pathname);
}
function lock(){
  signingOut=true;
  document.body.classList.add('locked');
  location.replace(location.pathname);
}
async function enter(){
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user) throw error||Error('로그인이 필요합니다.');
  account=user.id;
  byId('auth-form').hidden=true;
  byId('waiting').hidden=false;
  byId('account-id').textContent='내 계정 번호(UID)\n'+account;
  loginMessage('계정 권한을 확인하는 중…');
  cloudRecord=await rpc('load');
  const record=cloudRecord;
  if(!['teacher','student','parent'].includes(record.role)){
    loginMessage('아직 학급에 연결되지 않았어요. 선생님께 계정 번호를 알려 주세요.');
    return;
  }
  classroom=record.owner;
  revision=record.revision;
  currentUserRole=record.role;
  if(record.role==='parent'){
    await renderParent(record);
    document.body.classList.add('family-mode');
  }else{
    if(!record.state && record.role==='teacher'){
      const initial=newClass();
      revision=await rpc('save',{expected:revision,payload:{...cleanClass(initial),_binding:[account,classroom,'','teacher'].join(':')},op:'start'});
      record.state=initial;
    }
    state=await photos(cleanClass(record.state),false);
    initApp();
    if(record.role==='student'){
      for(const btn of document.querySelectorAll('[onclick^="completeMindfulReward"],[onclick^="submitGratitude"]')) btn.textContent='활동 기록하기';
      const note=document.createElement('p');
      note.textContent=state.parentCheers.slice(0,5).map(c=>'💌 '+c.message).join(' · ');
      byId('tab-classroom').prepend(note);
    }
  }
  byId('login-overlay').classList.add('hidden');
  document.body.classList.remove('locked');
  if(record.role==='teacher' && revision===1 && localStorage.getItem(STORAGE_KEY)){
    if(confirm('이 기기에 이전 학급 자료가 있습니다. 본인 학급 자료인 경우에만 이전 절차를 시작하세요.')) await migrateLocal();
  }
}
async function startCloud(){
  try {
    setupTemplates();
    db=supabase.createClient(GEMS_CONFIG.url,GEMS_CONFIG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    db.auth.onAuthStateChange((event,session)=>{
      if(account&&!signingOut&&(!session||session.user.id!==account)) lock();
    });
    const {data,error}=await db.auth.getSession();
    if(error) throw error;
    if(data.session) return await enter();
    loginMessage('');
    byId('auth-form').hidden=false;
    byId('auth-form').onsubmit=async event=>{
      event.preventDefault();
      const signup=event.submitter?.value==='signup';
      const credentials={email:byId('email').value.trim(),password:byId('password').value};
      if(signup&&credentials.password.length<8) return loginMessage('비밀번호를 8자 이상 입력하세요.');
      loginMessage('확인 중…');
      try{
        const result=signup?await db.auth.signUp({...credentials,options:{emailRedirectTo:location.origin+'/'}}):await db.auth.signInWithPassword(credentials);
        if(result.error) throw result.error;
        byId('password').value='';
        if(result.data.session) await enter();
        else loginMessage('이메일에서 가입 확인 링크를 열고 로그인해 주세요.');
      }catch(e){reportError(e);}
    };
  } catch(e){reportError(e);}
}
document.addEventListener('DOMContentLoaded',startCloud);
