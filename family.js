const familyField = name => document.getElementById('family-' + name);
let familyVersion = 0;

function clearFamilyPanel(clearKey = true) {
  familyVersion++;
  if (clearKey) familyField('key').value = '';
  familyField('result').replaceChildren();
  familyField('note').value = '';
  familyField('photo').value = '';
  familyField('emotion').checked = false;
}

function refreshFamilyPanel() {
  clearFamilyPanel();
  familyField('child').replaceChildren(new Option('학생 선택', ''),
    ...state.students.map((s,i)=>new Option((i+1)+'번 '+s.name, String(i))));
}

async function familyAction(action) {
  if (currentUserRole !== 'teacher') return;
  const out = familyField('result');
  const st = state.students[familyField('child').value];
  const key = familyField('key').value.trim();
  if (!st || !key) return showToast('학생을 선택하고 서버 관리 키를 입력하세요.');
  if (!isSecureContext || !/^https?:$/.test(location.protocol)) return showToast('전용 서버에서 열어 주세요.');
  if (action==='issue' && !confirm(st.name+' 학생의 자료를 공개하고 새 코드를 발급할까요? 이전 코드는 만료됩니다.')) return;
  if (action==='revoke' && !confirm(st.name+' 학생의 서버 자료와 응원 편지까지 삭제할까요?')) return;
  const version = ++familyVersion;
  out.textContent='처리 중…';
  try {
    if (!st.familyId) {
      if(action!=='issue') throw Error('먼저 코드를 발급하세요.');
      st.familyId=crypto.randomUUID();
    }
    if(state.students.filter(s=>s.familyId===st.familyId).length!==1) throw Error('중복된 학생 식별자입니다.');
    if(action==='issue') localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const payload={action,id:st.familyId};
    if(action==='issue'||action==='publish'){
      const file=familyField('photo').files[0];
      payload.profile={
        name:st.name, coins:st.coins,
        counts:ALL_TREASURES.map(t=>({name:t.name,count:st.treasureCounts?.[t.id]||0})),
        emotion:familyField('emotion').checked ? EMOTIONS.find(e=>e.id===st.emotion)?.label : null,
        note:familyField('note').value.trim(),
        goal:Math.min(100,Math.round(state.settings.goalCurrent*100/state.settings.goalTarget)),
        missions:state.homeworks.map(hw=>({title:hw.title,done:!!state.hwSubmissions[hw.id]?.[st.id]})),
        date:new Date().toISOString(),
        photo:file ? await new Promise(resolve=>compressImage(file,640,resolve)) : null
      };
    }
    if(version!==familyVersion) return;
    const res=await fetch('/api/family',{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json','X-Gems-Key':key},body:JSON.stringify(payload)});
    if(!res.ok) throw Error(res.status===403?'관리 키를 확인하세요.':res.status===409?'먼저 발급해 주세요.':'전용 서버 연결과 사진 크기를 확인하세요.');
    const data=await res.json();
    if(version!==familyVersion) return;
    out.textContent=action==='revoke'?'폐기 및 삭제 완료':action==='inbox'?
      data.letters.map(l=>new Date(l.date).toLocaleDateString()+' · '+l.message).join('\n')||'받은 응원이 없습니다.':'공개 완료';
    if(data.code){
      const sheet=document.createElement('div');
      const url=new URL('parent.html',location.href).href;
      const title=document.createElement('h2');
      title.textContent=st.name+' · 학부모 전용 안내장';
      const text=document.createElement('p');
      text.textContent=url+'\n개인 코드\n'+data.code+'\n이 코드는 해당 가정에만 전달해 주세요.';
      text.style.cssText='white-space:pre-line;overflow-wrap:anywhere';
      sheet.append(title,text);
      const print=document.createElement('button');
      print.className='btn btn-primary';
      print.textContent='안내장 인쇄';
      print.onclick=()=>{
        const area=document.getElementById('print-area');
        area.replaceChildren(sheet.cloneNode(true));
        window.print();
        area.replaceChildren();
      };
      out.replaceChildren(sheet,print);
      if(typeof QRCode!=='undefined'){
        const qr=document.createElement('div');
        sheet.append(qr);
        new QRCode(qr,{text:url,width:160,height:160});
      }
    }
  }catch(error){if(version===familyVersion) out.textContent=error.message;}
}