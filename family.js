// The teacher publishes a snapshot. A parent cannot request a student ID.
function refreshFamilyPanel(){
  const field=byId('family-child');
  const prior=field.value;
  field.replaceChildren(new Option('학생 선택',''),...state.students.map((s,i)=>new Option((i+1)+'번 '+s.name,s.id)));
  if(state.students.some(s=>s.id===prior)) field.value=prior;
  selectChild();
}
function selectChild(){
  const id=byId('family-child').value;
  for(const field of ['family-note','family-photo','member-id']) byId(field).value='';
  byId('family-emotion').checked=false;
  byId('family-result').textContent='';
  const links=byId('connections');
  links.replaceChildren();
  for(const link of cloudRecord.links.filter(l=>l.sid===id)){
    const row=document.createElement('div');
    const btn=document.createElement('button');
    btn.className='btn btn-soft';
    btn.textContent='연결 해제';
    btn.onclick=()=>manage('unlink',link.account);
    row.append((link.kind==='student'?'학생 ':'학부모 ')+link.account+' ',btn);
    links.append(row);
  }
  const answers=cloudRecord.responses[id]||{};
  byId('answers').textContent=Object.entries(answers).map(([k,v])=>k+' · '+v).join('\n');
}
async function manage(op,uid){
  const st=state.students.find(s=>s.id===byId('family-child').value);
  if(!st||currentUserRole!=='teacher') return showToast('학생을 선택하세요.');
  if(failed) return;
  const account_id=uid||byId('member-id').value.trim()||null;
  const info={};
  try{
    if(['student','parent'].includes(op)&&!account_id) throw Error('가입한 계정 번호를 입력하세요.');
    const labels={student:'학생 연결',parent:'학부모 연결',unlink:'계정 연결 해제',publish:'선택 내용 공개',hide:'공개 중지'};
    if(!confirm(st.name+' · '+labels[op]+' 작업을 진행할까요?'))return;
    if(op==='publish'){
      const file=byId('family-photo').files[0];
      Object.assign(info,{
        name:st.name,coins:st.coins,date:new Date().toISOString(),
        counts:ALL_TREASURES.map(t=>({name:t.name,count:st.treasureCounts?.[t.id]||0})),
        emotion:byId('family-emotion').checked?EMOTIONS.find(e=>e.id===st.emotion)?.label:null,
        note:byId('family-note').value.trim(),
        goal:Math.min(100,Math.round(state.settings.goalCurrent*100/state.settings.goalTarget)),
        missions:state.homeworks.map(hw=>({title:hw.title,done:!!state.hwSubmissions[hw.id]?.[st.id]})),
        photo:file?await new Promise(resolve=>compressImage(file,640,resolve)):null
      });
      await photos(info,true);
    }
    await queue;
    if(failed)return;
    await rpc('manage',{op,student:st.id,account_id:['hide','publish'].includes(op)?null:account_id,info});
    cloudRecord=await rpc('load');
    selectChild();
    byId('family-result').textContent=labels[op]+' 완료';
    statusLine('');
  }catch(e){reportError(e);}
}
async function renderParent(record){
  const root=byId('parent-dashboard');
  root.hidden=false;
  const title=document.createElement('h2');
  title.textContent='💎 우리 아이 성장 기록';
  root.replaceChildren(title);
  function button(label,fn){
    const b=document.createElement('button');
    b.className='btn btn-soft';
    b.textContent=label;
    b.onclick=fn;
    return b;
  }
  root.append(button('새로고침',refreshCloud),button('로그아웃',logout));
  function section(heading,body){
    const box=document.createElement('section'),h=document.createElement('h3'),text=document.createElement('p');
    box.className='card';
    h.textContent=heading;text.textContent=body;box.append(h,text);root.append(box);return box;
  }
  const p=await photos(record.profile,false);
  if(!p) return section('공개 대기 중','아직 선생님이 공개한 자료가 없습니다.');
  section(p.name+' · 💎 '+p.coins+' 보석',new Date(p.date).toLocaleString('ko-KR')+' 공개\n학급 공동 목표 '+p.goal+'% 달성'+(p.emotion?'\n현재 마음 · '+p.emotion:''));
  section('인성 보물별 칭찬',p.counts.map(t=>t.name+' · '+t.count+'회').join('\n'));
  const chart=section('우리 아이의 변화','공개 시점별 보유 보석');
  for(const point of p.history){
    const bar=document.createElement('meter');
    bar.max=Math.max(1,...p.history.map(h=>h.coins));bar.value=point.coins;
    chart.append(new Date(point.date).toLocaleDateString('ko-KR')+' · '+point.coins+'개',bar);
  }
  if(p.note||p.photo){
    const box=section('선생님이 전하는 성장 이야기',p.note);
    if(p.photo){
      const img=new Image();img.alt='공개된 개인 활동 사진';img.src=p.photo;box.append(img);
    }
  }
  section('가정 미션',p.missions.map(m=>(m.done?'완료 · ':'미완료 · ')+m.title).join('\n'));
  const mail=section('응원 편지',record.letters.map(l=>l.date+' · '+l.message).join('\n')||'첫 응원을 남겨 주세요.');
  const input=document.createElement('textarea');
  input.className='form-control';
  input.placeholder='아이와 선생님이 함께 읽을 수 있는 편지';
  input.maxLength=300;
  mail.append(input,button('💌 응원 보내기',async()=>{
    if(!input.value.trim())return;
    await saveState('cheer',{value:input.value.trim()});
    if(!failed)location.reload();
  }));
}
