const STORAGE_KEY = 'maeumkong_gems_v1';
const SESSION_KEY = 'maeumkong_session_v1';
let currentUserRole = null;

let state = {
  settings: {
    className: '2학년 1반 마음보석 교실',
    coinUnit: '보석',
    goalTitle: '우리 반 보드게임 데이',
    goalTarget: 100,
    goalCurrent: 45,
    milestones: ['🍪 다 같이 간식 파티', '🎲 10분 자유놀이', '🎉 보드게임 데이'],
    teacherPassword: '1234',
    studentCode: '2026'
  },
  students: [],
  books: [],
  shopItems: [],
  declaredValues: [], // 학생들이 그림책에서 스스로 찾은 인성 보물 선언
  album: [],          // 공모전용 오프라인 활동 사진 아카이브
  parentCheers: [],   // 학부모 응원 멘트 & 보석 선물
  homeworks: [],      // 다했어요! 가정 숙제/미션 목록
  hwSubmissions: {},  // { homeworkId: { studentId: { photo, note, date } } }
  logs: [],
  kediSurvey: [],
  activeBookId: null,
  activeRoutineId: 'csi',
  routineInputs: {}
};

let selectedStudentId = null;
let mindfulInterval = null;
let mindfulSeconds = 60;
let kediEditMode = false;

// 초기화
function initApp() {
  const toggle = document.querySelector('.menu-toggle');
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  });
  const header = document.querySelector('.app-header');
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--menu-top', (header.offsetHeight + 14) + 'px');
  }).observe(header);
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      state = JSON.parse(saved);
    } catch (e) {
      loadDefaultState();
    }
  } else {
    loadDefaultState();
  }
  if (!state.routineInputs) state.routineInputs = {};
  if (!state.kediSurvey || !state.kediSurvey.length) state.kediSurvey = JSON.parse(JSON.stringify(DEFAULT_KEDI_SURVEY));
  if (!state.settings.milestones) state.settings.milestones = ['🍪 다 같이 간식 파티', '🎲 10분 자유놀이', '🎉 보드게임 데이'];
  if (state.settings.className === '2학년 1반 마음콩 교실') state.settings.className = '2학년 1반 마음보석 교실';
  if (state.settings.coinUnit === '콩') state.settings.coinUnit = '보석';
  // 기존 12명 샘플 사용자에게 13~15번 학생 자동 보충
  if (state.students.length === 12 && state.students[0] && state.students[0].id === 'st1') {
    state.students.push(...JSON.parse(JSON.stringify(DEFAULT_STUDENTS.slice(12))));
  }
  if (!state.parentCheers) state.parentCheers = [];
  if (!state.homeworks || !state.homeworks.length) {
    state.homeworks = [
      { id: 'hw1', title: '🌙 가족과 함께 지구를 위한 10분 소등 실천' },
      { id: 'hw2', title: '💬 가족 존중 소통 Day (아 그렇구나 대화법)' },
      { id: 'hw3', title: '📚 그림책 읽고 가족과 인성 보물 한 줄 나누기' }
    ];
  }
  if (!state.hwSubmissions) state.hwSubmissions = {};
  if (!state.settings.teacherPassword) state.settings.teacherPassword = '1234';
  normalizeCodes(state.settings);

  initDrawCanvas();
  populateStaticSelects();
  renderAll();
  initAuth();

  const today = new Date().toISOString().split('T')[0];
  const dateEl = document.getElementById('album-date');
  if (dateEl) dateEl.value = today;
}

function loadDefaultState() {
  state.students = JSON.parse(JSON.stringify(DEFAULT_STUDENTS));
  state.books = JSON.parse(JSON.stringify(DEFAULT_BOOKS));
  state.shopItems = JSON.parse(JSON.stringify(DEFAULT_SHOP_ITEMS));
  state.kediSurvey = JSON.parse(JSON.stringify(DEFAULT_KEDI_SURVEY));
  state.declaredValues = [
    { id: 'dv1', text: '친구의 다름을 "아, 그렇구나!" 하고 존중하기', bookTitle: '곰씨의 의자', date: '2026-04-10' },
    { id: 'dv2', text: '화가 날 때 물풀 시계 보며 90초 숨쉬기', bookTitle: '화난 마음 안아주기', date: '2026-03-25' }
  ];
  state.album = [
    {
      id: 'al1',
      title: '「곰씨의 의자」 관점의 원 활동 & 아 그렇구나 대화법',
      pillar: 'E',
      date: '2026-04-15',
      photo: '',
      studentQuote: '친구와 내 생각이 달라도 친구의 의견을 존중할 거예요! - 박보물',
      teacherNote: '서로의 얼굴을 보며 그리기와 관점의 원 사고루틴을 통해 다름을 틀림이 아닌 개성으로 받아들이게 되었습니다.'
    }
  ];
  state.logs = [
    '☀️ 오늘 우리 반 마음콩 교실이 시작되었어요!'
  ];
  saveState();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    showToast('저장 공간이 부족합니다. 오래된 사진이나 백업을 정리해 주세요.');
  }
}

function renderAll() {
  renderHeader();
  renderClassroom();
  renderBooks();
  renderRoutineBoard();
  renderShop();
  renderHomeTab();
  renderAlbum();
  renderKediChart();
  loadSettingsForm();
  refreshFamilyPanel();
}

const roles = {
  teacher: { label: '👩‍🏫 교사', tabs: ['tab-classroom', 'tab-books', 'tab-shop', 'tab-family', 'tab-mission', 'tab-print', 'tab-album', 'tab-report'] },
  student: { label: '🌱 학생', tabs: ['tab-classroom', 'tab-books', 'tab-shop', 'tab-mission'] },
};

function normalizeCodes(settings) {
  settings.studentCode ||= '2026';
  delete settings.parentCode;
}

function initAuth() {
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (Object.hasOwn(roles, saved)) applyAuthRole(saved);
  else logout();
}

function switchLoginRole(role) {
  for (const key of Object.keys(roles)) {
    const button = document.getElementById('role-btn-' + key);
    button.classList.toggle('active', key === role);
    button.setAttribute('aria-pressed', String(key === role));
    const panel = document.getElementById('login-panel-' + key);
    panel.style.display = key === role ? 'block' : 'none';
    panel.querySelector('input').value = '';
  }
  document.getElementById('login-error-msg').textContent = '';
}
function loginAsTeacher() {
  const input = document.getElementById('login-teacher-pw').value.trim();
  const expected = state.settings.teacherPassword || '1234';
  if (input !== expected) {
    document.getElementById('login-error-msg').textContent = '교사 비밀번호가 올바르지 않습니다.';
    return;
  }
  document.getElementById('login-teacher-pw').value = '';
  applyAuthRole('teacher');
  showToast('👩‍🏫 교사 모드로 로그인했어요!');
}

function loginWithCode(role) {
  if (role !== 'student') return;
  const field = document.getElementById('login-' + role + '-code');
  if (field.value.trim() !== state.settings[role + 'Code']) {
    document.getElementById('login-error-msg').textContent = roles[role].label + ' 입장 코드를 확인해 주세요.';
    return;
  }
  field.value = '';
  applyAuthRole(role);
  showToast(roles[role].label + ' 모드로 입장했어요!');
}

function applyAuthRole(role) {
  currentUserRole = role;
  sessionStorage.setItem(SESSION_KEY, role);
  document.body.classList.toggle('student-mode', role === 'student');

  document.getElementById('header-role-badge').textContent = roles[role].label + ' 모드';
  const tabs = roles[role].tabs;
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.hidden = !tabs.includes(btn.dataset.tab);
  });
  switchTab(tabs[0], document.querySelector('.nav-tab[data-tab="' + tabs[0] + '"]'));
  document.getElementById('login-overlay').classList.add('hidden');
  document.getElementById('login-error-msg').textContent = '';
  document.querySelectorAll('body > :not(.login-overlay)').forEach(el => el.inert = false);
}

function logout() {
  clearFamilyPanel();
  const lastRole = currentUserRole || 'teacher';
  currentUserRole = null;
  sessionStorage.removeItem(SESSION_KEY);
  document.body.classList.remove('student-mode', 'parent-mode', 'photo-mode');
  document.querySelectorAll('.open').forEach(el => el.classList.remove('open'));
  document.querySelectorAll('body > :not(.login-overlay)').forEach(el => el.inert = true);
  switchLoginRole(lastRole);
  document.getElementById('login-overlay').classList.remove('hidden');
}

function switchTab(tabId, btn) {
  if (!roles[currentUserRole]?.tabs.includes(tabId)) return;
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  if (btn) {
    btn.classList.add('active');
    const toggle = document.querySelector('.menu-toggle');
    toggle.textContent = '☰ 메뉴 · ' + btn.textContent.trim().replace(/\s+/g, ' ');
    toggle.setAttribute('aria-expanded', 'false');
    if (toggle.offsetWidth) toggle.focus({preventScroll:true});
    const layout = document.querySelector('.class-layout');
    const offset = layout.getBoundingClientRect().top - document.querySelector('.app-header').offsetHeight - 14;
    if (offset < 0) window.scrollBy(0, offset);
  }
}

// 인증샷 모드
function togglePhotoMode() {
  document.body.classList.toggle('photo-mode');
  const btn = document.getElementById('btn-photo-mode');
  btn.classList.toggle('active');
  showToast(document.body.classList.contains('photo-mode') ? '📸 전자칠판 인증샷 모드가 켜졌어요!' : '👩‍🏫 교사 관리 모드로 돌아왔어요.');
}

// 헤더 & 최상단 우리 반 인성 보물함 렌더링
function renderHeader() {
  document.getElementById('header-class-name').textContent = state.settings.className;
  const loginTitleEl = document.getElementById('login-class-title');
  if (loginTitleEl) loginTitleEl.textContent = state.settings.className;
  document.querySelectorAll('.coin-unit').forEach(el => el.textContent = state.settings.coinUnit);
  document.getElementById('goal-title-text').textContent = state.settings.goalTitle;
  document.getElementById('goal-current').textContent = state.settings.goalCurrent;
  document.getElementById('goal-target').textContent = state.settings.goalTarget;

  const target = Math.max(1, state.settings.goalTarget);
  const pct = Math.min(100, Math.round((state.settings.goalCurrent / target) * 100));
  document.getElementById('goal-progress-bar').style.width = pct + '%';

  const statusBadgeEl = document.getElementById('chest-status-badge');
  if (statusBadgeEl) {
    statusBadgeEl.textContent = `달성률 ${pct}% (${state.settings.goalCurrent} / ${target} ${state.settings.coinUnit})`;
  }

  // 보물함 SVG 속 보석 개수 동적 표시 (진행률에 따라 1~5개 보석이 반짝임)
  const gemsLayer = document.getElementById('chest-gems-layer');
  if (gemsLayer) {
    const polys = gemsLayer.querySelectorAll('polygon');
    const visibleCount = Math.max(1, Math.ceil((pct / 100) * polys.length));
    polys.forEach((p, idx) => {
      p.style.opacity = idx < visibleCount ? '1' : '0.15';
    });
  }

  const milestonesEl = document.getElementById('thermo-milestones');
  if (milestonesEl) {
    const ms = state.settings.milestones || ['🍪 다 같이 간식 파티', '🎲 10분 자유놀이', '🎉 보드게임 데이'];
    const thresholds = [30, 60, 100];
    milestonesEl.innerHTML = thresholds.map((th, i) => {
      const needGems = Math.round((th / 100) * target);
      return `
        <div class="milestone-card ${pct >= th ? 'reached' : ''}">
          <span>${pct >= th ? '💎 달성!' : `🔒 ${needGems}${state.settings.coinUnit}`}</span>
          <span>${ms[i] || ''}</span>
        </div>
      `;
    }).join('');
  }
}

// 1. 마음 교실 렌더링
function renderClassroom() {
  // 감정 요약
  const counts = {};
  EMOTIONS.forEach(e => counts[e.id] = 0);
  const careStudents = [];

  state.students.forEach(st => {
    if (counts[st.emotion] !== undefined) counts[st.emotion]++;
    const em = EMOTIONS.find(e => e.id === st.emotion);
    if (em && em.needsCare) careStudents.push(`${st.name}(${em.icon})`);
  });

  const pillsEl = document.getElementById('emotion-summary-pills');
  pillsEl.innerHTML = EMOTIONS.map(e =>
    `<span class="emotion-pill">${e.icon} ${e.label} <strong>${counts[e.id]}</strong></span>`
  ).join('');

  const alertBox = document.getElementById('care-alert-box');
  if (careStudents.length > 0) {
    alertBox.style.display = 'block';
    alertBox.textContent = `💗 마음 돌봄 필요: ${careStudents.join(', ')}`;
  } else {
    alertBox.style.display = 'none';
  }

  // 학생 카드
  const grid = document.getElementById('student-grid');
  grid.innerHTML = state.students.map(st => {
    const em = EMOTIONS.find(e => e.id === st.emotion) || EMOTIONS[0];
    const avatarHtml = st.avatarImage
      ? `<img src="${st.avatarImage}" alt="${st.name}" />`
      : `<span>${st.avatar || '🐣'}</span>`;
    return `
      <div class="student-card ${em.needsCare ? 'needs-care' : ''}" onclick="openStudentModal('${st.id}')">
        <div class="student-emotion-badge" title="${em.label}">${em.icon}</div>
        <div class="student-avatar">${avatarHtml}</div>
        <div class="student-name">${st.name}</div>
        <div class="student-role">${st.role || '우리 반 보물'}</div>
        <div class="student-coin-badge">💎 ${st.coins} ${state.settings.coinUnit}</div>
      </div>
    `;
  }).join('');

  // 활동 로그
  const logEl = document.getElementById('activity-log-list');
  logEl.innerHTML = state.logs.slice(0, 8).map(l => `<div>• ${l}</div>`).join('');
}

function addLog(msg) {
  const time = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  state.logs.unshift(`[${time}] ${msg}`);
  if (state.logs.length > 40) state.logs.pop();
}

// 학생 상세 모달
function openStudentModal(studentId) {
  selectedStudentId = studentId;
  const st = state.students.find(s => s.id === studentId);
  if (!st) return;

  document.getElementById('modal-student-title').textContent = `${st.avatar} ${st.name} (${st.role || '역할 없음'})`;
  document.getElementById('modal-student-coins').textContent = st.coins;

  // 감정 버튼
  const emContainer = document.getElementById('modal-emotion-buttons');
  emContainer.innerHTML = EMOTIONS.map(e => `
    <button class="btn btn-soft btn-sm ${st.emotion === e.id ? 'active' : ''}" onclick="setStudentEmotion('${e.id}')">
      ${e.icon} ${e.label}
    </button>
  `).join('');

  const curEm = EMOTIONS.find(e => e.id === st.emotion) || EMOTIONS[0];
  document.getElementById('modal-emotion-feedback').textContent = `💬 ${curEm.msg}`;

  // G.E.M.S 12대 보물 코인 버튼
  const gemsContainer = document.getElementById('modal-gems-buttons');
  gemsContainer.innerHTML = ALL_TREASURES.map(t => `
    <button class="btn btn-soft btn-sm" style="flex-direction: column; height: auto; padding: 8px 4px;" onclick="giveTreasureCoin('${t.id}')">
      <span style="font-size: 1.2rem;">${t.icon}</span>
      <span class="gems-badge ${t.colorClass}" style="font-size: 0.75rem;">${t.name}</span>
    </button>
  `).join('');

  // 쿠폰함
  const couponEl = document.getElementById('modal-student-coupons');
  if (!st.coupons || st.coupons.length === 0) {
    couponEl.textContent = '아직 구매한 쿠폰이 없어요. 상점에서 코인을 사용해 보세요!';
  } else {
    couponEl.innerHTML = st.coupons.map((c, idx) => `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: var(--bg-soft); border-radius: 8px; margin-bottom: 4px;">
        <span>${c.icon} ${c.name}</span>
        <button class="btn btn-soft btn-sm" onclick="useCoupon('${st.id}', ${idx})">사용 완료</button>
      </div>
    `).join('');
  }

  openModal('student-modal');
}

function setStudentEmotion(emotionId) {
  const st = state.students.find(s => s.id === selectedStudentId);
  if (!st) return;
  st.emotion = emotionId;
  const em = EMOTIONS.find(e => e.id === emotionId);
  addLog(`${st.name} 학생이 오늘의 마음 날씨를 [${em.icon} ${em.label}]으로 표현했어요.`);
  saveState();
  renderClassroom();
  openStudentModal(selectedStudentId);
}

function giveTreasureCoin(treasureId) {
  const st = state.students.find(s => s.id === selectedStudentId);
  const tr = ALL_TREASURES.find(t => t.id === treasureId);
  if (!st || !tr) return;
  st.coins += 1;
  if (!st.treasureCounts) st.treasureCounts = {};
  st.treasureCounts[treasureId] = (st.treasureCounts[treasureId] || 0) + 1;
  state.settings.goalCurrent += 1;
  addLog(`${st.name} 학생에게 [${tr.icon} ${tr.name}] 인성 보물 +1${state.settings.coinUnit} 적립!`);
  saveState();
  renderHeader();
  renderClassroom();
  document.getElementById('modal-student-coins').textContent = st.coins;
  showToast(`${st.name}에게 ${tr.icon} ${tr.name} +1${state.settings.coinUnit}!`);
}

function adjustStudentCoin(delta) {
  const st = state.students.find(s => s.id === selectedStudentId);
  if (!st) return;
  st.coins = Math.max(0, st.coins + delta);
  addLog(`${st.name} 학생 코인 조정 (${delta > 0 ? '+' : ''}${delta}${state.settings.coinUnit})`);
  saveState();
  renderClassroom();
  document.getElementById('modal-student-coins').textContent = st.coins;
}

function useCoupon(studentId, couponIdx) {
  const st = state.students.find(s => s.id === studentId);
  if (!st) return;
  const removed = st.coupons.splice(couponIdx, 1)[0];
  addLog(`${st.name} 학생이 [${removed.name}] 쿠폰을 사용했어요!`);
  saveState();
  openStudentModal(studentId);
  showToast('쿠폰을 멋지게 사용했어요!');
}

// 학급 전체 코인 & 1인 1역 주급
function openClassRewardModal() {
  const container = document.getElementById('class-reward-gems');
  container.innerHTML = ALL_TREASURES.map(t => `
    <button class="btn btn-soft btn-sm" onclick="rewardWholeClass('${t.id}')">
      ${t.icon} ${t.name}
    </button>
  `).join('');
  openModal('class-reward-modal');
}

function rewardWholeClass(treasureId) {
  const tr = ALL_TREASURES.find(t => t.id === treasureId);
  state.students.forEach(s => {
    s.coins += 1;
    if (!s.treasureCounts) s.treasureCounts = {};
    s.treasureCounts[treasureId] = (s.treasureCounts[treasureId] || 0) + 1;
  });
  state.settings.goalCurrent += state.students.length;
  addLog(`우리 반 모두가 [${tr.icon} ${tr.name}] 실천으로 +1${state.settings.coinUnit}을 받았어요!`);
  saveState();
  renderHeader();
  renderClassroom();
  closeModal('class-reward-modal');
  showToast(`전원에게 ${tr.icon} ${tr.name} +1${state.settings.coinUnit} 지급 완료!`);
}

function payWeeklyRoles() {
  state.students.forEach(s => s.coins += 3);
  state.settings.goalCurrent += state.students.length * 3;
  addLog(`💼 1인 1역 성실 수행 주급으로 전원에게 +3${state.settings.coinUnit}이 지급되었어요!`);
  saveState();
  renderHeader();
  renderClassroom();
  showToast(`1인 1역 주급 +3${state.settings.coinUnit} 지급 완료!`);
}

function openAddStudentModal() {
  openModal('add-student-modal');
}

function addStudent() {
  const name = document.getElementById('new-student-name').value.trim();
  const avatar = document.getElementById('new-student-avatar').value.trim() || '🐣';
  const role = document.getElementById('new-student-role').value.trim() || '우리 반 보물';
  if (!name) return showToast('학생 이름을 입력해 주세요.');
  state.students.push({
    id: 'st_' + Date.now(),
    name,
    avatar,
    role,
    coins: 5,
    emotion: 'happy',
    coupons: []
  });
  addLog(`👧👦 새 친구 ${name} 학생이 우리 반에 합류했어요!`);
  document.getElementById('new-student-name').value = '';
  saveState();
  renderAll();
  closeModal('add-student-modal');
  showToast(`${name} 학생이 추가되었어요!`);
}

// 2. 다중 마음챙김 쉼터 (풍선 호흡, 바디스캔, 소리 명상, 감사 한 줄)
function switchMindfulMode(mode, btn) {
  stopMindfulTimer();
  document.querySelectorAll('.mindful-tabs .btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  ['breath', 'body', 'sound', 'gratitude'].forEach(m => {
    const el = document.getElementById(`mindful-mode-${m}`);
    if (el) el.style.display = m === mode ? 'block' : 'none';
  });
}

const BODY_SCAN_STEPS = [
  { title: '1단계: 발끝과 다리에 힘 줬다 빼기', desc: '발가락을 5초 동안 꾹 오므렸다가, 후~ 하고 힘을 빼 보아요.' },
  { title: '2단계: 어깨 으쓱했다가 툭 내리기', desc: '어깨를 귀까지 쭉 올렸다가, 한숨과 함께 툭 떨어뜨려요.' },
  { title: '3단계: 얼굴 찡그렸다 활짝 미소 짓기', desc: '얼굴에 힘을 꽉 주었다가, 봄바람처럼 부드럽게 웃어 보아요.' },
  { title: '4단계: 하늘 향해 기지개 쭉 펴기!', desc: '두 손을 높이 뻗어 기지개를 켜고 몸을 시원하게 깨워요.' }
];

function setBodyStep(idx) {
  const step = BODY_SCAN_STEPS[idx] || BODY_SCAN_STEPS[0];
  document.getElementById('body-step-title').textContent = step.title;
  document.getElementById('body-step-desc').textContent = step.desc;
}

function playSingingBowl() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 4.0);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 4.0);
    showToast('🔔 종소리가 사라질 때까지 귀 기울여 보아요...');
  } catch (e) {
    showToast('🔔 마음속으로 맑은 종소리를 들어 보아요.');
  }
}

function submitGratitudeMindful() {
  const input = document.getElementById('mindful-gratitude-input');
  const val = input.value.trim();
  if (!val) return showToast('고마웠던 일이나 칭찬 한 줄을 적어주세요!');
  addLog(`🙏 오늘의 감사 나눔: "${val}"`);
  input.value = '';
  completeMindfulReward('감사 한 줄 나누기');
}

function openMindfulModal() {
  stopMindfulTimer();
  mindfulSeconds = 60;
  document.getElementById('breath-countdown').textContent = '60초';
  document.getElementById('breath-circle').textContent = '준비!';
  document.getElementById('breath-circle').className = 'breath-circle';
  openModal('mindful-modal');
}

function startMindfulTimer() {
  stopMindfulTimer();
  mindfulSeconds = 60;
  const circle = document.getElementById('breath-circle');
  const countEl = document.getElementById('breath-countdown');

  const updatePhase = (sec) => {
    const mod = (60 - sec) % 12;
    if (mod < 4) {
      circle.className = 'breath-circle inhale';
      circle.textContent = '들이마셔요';
    } else if (mod < 8) {
      circle.className = 'breath-circle hold';
      circle.textContent = '잠깐 멈춤';
    } else {
      circle.className = 'breath-circle exhale';
      circle.textContent = '내쉬어요';
    }
  };

  updatePhase(mindfulSeconds);
  mindfulInterval = setInterval(() => {
    mindfulSeconds--;
    countEl.textContent = mindfulSeconds + '초';
    updatePhase(mindfulSeconds);
    if (mindfulSeconds <= 0) {
      stopMindfulTimer();
      circle.className = 'breath-circle';
      circle.textContent = '참 잘했어요!';
    }
  }, 1000);
}

function stopMindfulTimer() {
  if (mindfulInterval) {
    clearInterval(mindfulInterval);
    mindfulInterval = null;
  }
}

function completeMindfulReward(modeName = '마음챙김') {
  stopMindfulTimer();
  state.students.forEach(s => s.coins += 1);
  state.settings.goalCurrent += 5;
  addLog(`🌿 우리 반 모두가 [${modeName}] 활동을 마쳐 +1${state.settings.coinUnit}을 받았어요!`);
  saveState();
  renderHeader();
  renderClassroom();
  closeModal('mindful-modal');
  showToast(`${modeName} 완료! 우리 반 행복 온도계도 올라갔어요.`);
}

// 3. 그림책 보물찾기 & 사고 루틴 (교사 커스텀 추가·수정·삭제)
function populateStaticSelects() {
  const trSelect = document.getElementById('book-treasure-select');
  trSelect.innerHTML = ALL_TREASURES.map(t =>
    `<option value="${t.id}">[${t.pillar}] ${t.icon} ${t.name}</option>`
  ).join('');

  const rtSelect = document.getElementById('book-routine-select');
  const rtBoardSelect = document.getElementById('routine-selector');
  const rtOptions = THINKING_ROUTINES.map(r => `<option value="${r.id}">${r.name}</option>`).join('');
  rtSelect.innerHTML = rtOptions;
  rtBoardSelect.innerHTML = rtOptions;
}

function renderBooks() {
  const filter = document.getElementById('book-filter-pillar').value;
  const list = filter === 'ALL' ? state.books : state.books.filter(b => b.pillar === filter);
  const grid = document.getElementById('book-grid');

  grid.innerHTML = list.map(b => {
    const tr = ALL_TREASURES.find(t => t.id === b.treasureId) || ALL_TREASURES[0];
    const rt = THINKING_ROUTINES.find(r => r.id === b.routineId) || THINKING_ROUTINES[0];
    const coverHtml = b.coverUrl
      ? `<img src="${b.coverUrl}" alt="${b.title}" />`
      : `<span>${b.coverEmoji || '📖'}</span>`;

    return `
      <div class="book-card">
        <div>
          <div class="book-cover-box">${coverHtml}</div>
          <div style="margin-top: 10px; display: flex; justify-content: space-between; align-items: center;">
            <span class="gems-badge ${tr.colorClass}">${tr.icon} ${tr.name}</span>
            <span style="font-size: 0.8rem; color: var(--text-muted);">${b.month || '수시'}</span>
          </div>
          <h4 style="margin: 6px 0 4px; font-size: 1.08rem;">「${b.title}」</h4>
          <p style="font-size: 0.84rem; color: var(--text-muted);">${b.tip || ''}</p>
        </div>
        <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px;">
          <button class="btn btn-primary btn-sm" onclick="selectBookForRoutine('${b.id}')">✨ ${rt.name.split(' ')[0]} 보드 열기</button>
          <div class="teacher-only" style="display: flex; gap: 6px;">
            <button class="btn btn-soft btn-sm" style="flex:1;" onclick="openBookModal('${b.id}')">✏️ 수정</button>
            <button class="btn btn-soft btn-sm" style="color:#DC2626;" onclick="deleteBook('${b.id}')">🗑️</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  renderDeclaredValues();
}

function openBookModal(bookId = null) {
  document.getElementById('edit-book-id').value = bookId || '';
  if (bookId) {
    const b = state.books.find(x => x.id === bookId);
    document.getElementById('book-modal-title').textContent = '📚 그림책 정보 수정';
    document.getElementById('book-title-input').value = b.title;
    document.getElementById('book-treasure-select').value = b.treasureId;
    document.getElementById('book-routine-select').value = b.routineId;
    document.getElementById('book-emoji-input').value = b.coverEmoji || '📖';
    document.getElementById('book-month-input').value = b.month || '';
    document.getElementById('book-cover-url').value = b.coverUrl || '';
    document.getElementById('book-tip-input').value = b.tip || '';
  } else {
    document.getElementById('book-modal-title').textContent = '📚 새 그림책 추가';
    document.getElementById('book-title-input').value = '';
    document.getElementById('book-emoji-input').value = '📖';
    document.getElementById('book-month-input').value = '';
    document.getElementById('book-cover-url').value = '';
    document.getElementById('book-tip-input').value = '';
  }
  openModal('book-modal');
}

function saveBook() {
  const id = document.getElementById('edit-book-id').value;
  const title = document.getElementById('book-title-input').value.trim();
  const treasureId = document.getElementById('book-treasure-select').value;
  const routineId = document.getElementById('book-routine-select').value;
  const tr = ALL_TREASURES.find(t => t.id === treasureId);
  if (!title) return showToast('그림책 제목을 입력해 주세요.');

  const bookData = {
    id: id || 'b_' + Date.now(),
    title,
    pillar: tr ? tr.pillar : 'G',
    treasureId,
    routineId,
    coverEmoji: document.getElementById('book-emoji-input').value.trim() || '📖',
    month: document.getElementById('book-month-input').value.trim() || '수시',
    coverUrl: document.getElementById('book-cover-url').value.trim(),
    tip: document.getElementById('book-tip-input').value.trim()
  };

  if (id) {
    const idx = state.books.findIndex(b => b.id === id);
    if (idx !== -1) state.books[idx] = bookData;
  } else {
    state.books.unshift(bookData);
  }
  saveState();
  renderBooks();
  closeModal('book-modal');
  showToast(`「${title}」 그림책이 저장되었어요!`);
}

function deleteBook(bookId) {
  if (!confirm('이 그림책을 목록에서 삭제할까요?')) return;
  state.books = state.books.filter(b => b.id !== bookId);
  saveState();
  renderBooks();
}

function exportBooksJSON() {
  downloadJSON(state.books, 'gems_picture_books.json');
}

function importBooksJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      if (Array.isArray(imported)) {
        state.books = imported;
        saveState();
        renderBooks();
        showToast('그림책 목록을 성공적으로 불러왔어요!');
      }
    } catch {
      showToast('올바른 JSON 파일이 아닙니다.');
    }
  };
  reader.readAsText(file);
}

function selectBookForRoutine(bookId) {
  const b = state.books.find(x => x.id === bookId);
  if (!b) return;
  state.activeBookId = b.id;
  state.activeRoutineId = b.routineId;
  document.getElementById('routine-selector').value = b.routineId;
  renderRoutineBoard();
  document.getElementById('routine-board').scrollIntoView({ behavior: 'smooth' });
}

function changeRoutineTemplate(routineId) {
  state.activeRoutineId = routineId;
  renderRoutineBoard();
}

function renderRoutineBoard() {
  const rt = THINKING_ROUTINES.find(r => r.id === state.activeRoutineId) || THINKING_ROUTINES[0];
  const book = state.books.find(b => b.id === state.activeBookId);
  document.getElementById('active-routine-title').textContent = book
    ? `✨ 「${book.title}」 — ${rt.name}`
    : `✨ 사고 루틴 보드 — ${rt.name}`;
  document.getElementById('active-routine-desc').textContent = rt.desc;

  const keyPrefix = `${state.activeBookId || 'general'}_${rt.id}`;
  const fieldsEl = document.getElementById('routine-fields');
  fieldsEl.innerHTML = rt.fields.map((label, i) => {
    const val = state.routineInputs[`${keyPrefix}_${i}`] || '';
    return `
      <div class="routine-field-box">
        <label>${label}</label>
        <textarea oninput="saveRoutineInput('${keyPrefix}_${i}', this.value)" placeholder="아이들과 나눈 생각이나 질문을 적어보세요...">${val}</textarea>
      </div>
    `;
  }).join('');
}

function saveRoutineInput(key, val) {
  state.routineInputs[key] = val;
  saveState();
}

function declareDiscoveredValue() {
  const input = document.getElementById('discovered-value-input');
  const text = input.value.trim();
  if (!text) return showToast('우리가 찾은 인성 보물이나 실천 약속을 적어주세요!');

  const book = state.books.find(b => b.id === state.activeBookId);
  state.declaredValues.unshift({
    id: 'dv_' + Date.now(),
    text,
    bookTitle: book ? book.title : '우리 반 마음 토의',
    date: new Date().toISOString().split('T')[0]
  });

  state.students.forEach(s => s.coins += 2);
  state.settings.goalCurrent += state.students.length * 2;
  addLog(`💎 스스로 찾은 보물 [${text}] 선언! 전원 +2${state.settings.coinUnit}`);

  input.value = '';
  saveState();
  renderHeader();
  renderClassroom();
  renderDeclaredValues();
  showToast('멋져요! 스스로 찾은 인성 보물이 선언되었어요 (+2코인)');
}

function renderDeclaredValues() {
  const listEl = document.getElementById('declared-values-list');
  listEl.innerHTML = state.declaredValues.map(dv => `
    <span class="gems-badge gems-E" style="padding: 6px 12px; font-size: 0.88rem;">
      💎 ${dv.text} <small style="opacity:0.7;">(${dv.bookTitle})</small>
    </span>
  `).join('');
}

// 4. 우리 반 행복 상점 & 착한 가게
function renderShop() {
  const selectEl = document.getElementById('shop-buyer-select');
  const prevVal = selectEl.value;
  selectEl.innerHTML = state.students.map(s =>
    `<option value="${s.id}">${s.avatar} ${s.name} (${s.coins}${state.settings.coinUnit})</option>`
  ).join('');
  if (prevVal && state.students.some(s => s.id === prevVal)) selectEl.value = prevVal;

  const grid = document.getElementById('shop-grid');
  grid.innerHTML = state.shopItems.map(item => `
    <div class="shop-card ${item.type === 'ethical' ? 'ethical' : ''}">
      <div>
        <div class="shop-icon">${item.icon}</div>
        ${item.type === 'ethical' ? '<span class="gems-badge gems-S" style="margin-top:4px;">🌱 착한 가게</span>' : ''}
        <h4 style="margin: 8px 0 4px;">${item.name}</h4>
        <p style="font-size: 0.85rem; color: var(--text-muted);">${item.desc || ''}</p>
      </div>
      <div>
        <div style="font-weight: 800; color: #B45309; margin-bottom: 8px;">🪙 ${item.price} ${state.settings.coinUnit}</div>
        <button class="btn btn-primary btn-sm" style="width: 100%;" onclick="buyShopItem('${item.id}')">구매하기</button>
      </div>
    </div>
  `).join('');
}

function buyShopItem(itemId) {
  const buyerId = document.getElementById('shop-buyer-select').value;
  const st = state.students.find(s => s.id === buyerId);
  const item = state.shopItems.find(i => i.id === itemId);
  if (!st || !item) return;

  if (st.coins < item.price) {
    return showToast(`${st.name}의 코인이 부족해요! (${st.coins}/${item.price}${state.settings.coinUnit})`);
  }

  st.coins -= item.price;
  if (item.name.includes('기부')) {
    state.settings.goalCurrent += item.price;
    addLog(`💝 ${st.name} 학생이 [${item.name}]으로 공동체 보석함에 ${item.price}${state.settings.coinUnit}을 기부했어요!`);
  } else {
    st.coupons.push({ icon: item.icon, name: item.name });
    addLog(`🛍️ ${st.name} 학생이 [${item.name}]을(를) 구매했어요!`);
  }

  saveState();
  renderHeader();
  renderClassroom();
  renderShop();
  showToast(`🎉 ${st.name}이(가) ${item.name}을(를) 얻었어요!`);
}

function donateToClassGoal(amount) {
  const buyerId = document.getElementById('shop-buyer-select').value;
  const st = state.students.find(s => s.id === buyerId);
  if (!st) return;
  if (st.coins < amount) return showToast(`${st.name}의 코인이 부족해요!`);
  st.coins -= amount;
  state.settings.goalCurrent += amount;
  addLog(`🌳 ${st.name} 학생이 우리 반 공동체 보석함에 ${amount}${state.settings.coinUnit}을 나누어 주었어요!`);
  saveState();
  renderHeader();
  renderClassroom();
  renderShop();
  showToast(`💝 ${st.name}의 따뜻한 나눔 고마워요!`);
}

function openAddShopItemModal() {
  openModal('shop-item-modal');
}

function addShopItem() {
  const name = document.getElementById('new-shop-name').value.trim();
  const icon = document.getElementById('new-shop-icon').value.trim() || '🎁';
  const price = parseInt(document.getElementById('new-shop-price').value, 10) || 10;
  const type = document.getElementById('new-shop-type').value;
  const desc = document.getElementById('new-shop-desc').value.trim();
  if (!name) return showToast('품목 이름을 입력해 주세요.');
  state.shopItems.push({ id: 's_' + Date.now(), name, icon, price, type, desc });
  saveState();
  renderShop();
  closeModal('shop-item-modal');
  showToast('새 상점 품목이 등록되었어요!');
}

// 5. 오프라인 활동 사진 아카이브 (이미지 리사이즈 압축 저장)
function addAlbumEntry() {
  const title = document.getElementById('album-title').value.trim();
  const pillar = document.getElementById('album-pillar').value;
  const date = document.getElementById('album-date').value;
  const studentQuote = document.getElementById('album-student-quote').value.trim();
  const teacherNote = document.getElementById('album-teacher-note').value.trim();
  const fileInput = document.getElementById('album-photo-input');

  if (!title) return showToast('활동 제목을 입력해 주세요.');

  const finalizeSave = (photoDataUrl) => {
    state.album.unshift({
      id: 'al_' + Date.now(),
      title,
      pillar,
      date,
      photo: photoDataUrl,
      studentQuote,
      teacherNote
    });
    document.getElementById('album-title').value = '';
    document.getElementById('album-student-quote').value = '';
    document.getElementById('album-teacher-note').value = '';
    fileInput.value = '';
    saveState();
    renderAlbum();
    showToast('📷 우리 반 성장 앨범에 저장되었어요!');
  };

  if (fileInput.files && fileInput.files[0]) {
    compressImage(fileInput.files[0], 640, finalizeSave);
  } else {
    finalizeSave('');
  }
}

function compressImage(file, maxWidth, callback) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function renderAlbum() {
  const grid = document.getElementById('album-grid');
  grid.innerHTML = state.album.map(item => {
    const p = GEMS_PILLARS[item.pillar] || GEMS_PILLARS.G;
    const photoHtml = item.photo
      ? `<img class="album-photo" src="${item.photo}" alt="${item.title}" />`
      : `<div class="album-photo">📷 교실 활동 사진 (등록 가능)</div>`;
    return `
      <div class="album-card">
        ${photoHtml}
        <div class="album-body">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="gems-badge ${p.colorClass}">${p.code} · ${p.title.split(' ')[0]}</span>
            <small style="color:var(--text-muted);">${item.date}</small>
          </div>
          <h4 style="margin-bottom:6px;">${item.title}</h4>
          ${item.studentQuote ? `<p style="font-size:0.85rem; color:#1D4ED8; margin-bottom:4px;">💬 "${item.studentQuote}"</p>` : ''}
          ${item.teacherNote ? `<p style="font-size:0.85rem; color:var(--text-muted);">📝 ${item.teacherNote}</p>` : ''}
          <button class="btn btn-soft btn-sm teacher-only" style="margin-top:8px; color:#DC2626;" onclick="deleteAlbum('${item.id}')">삭제</button>
        </div>
      </div>
    `;
  }).join('');
}

function deleteAlbum(id) {
  state.album = state.album.filter(a => a.id !== id);
  saveState();
  renderAlbum();
}

// 6. KEDI형 사전-사후 변화 그래프
function renderKediChart() {
  const container = document.getElementById('kedi-chart-container');
  container.innerHTML = state.kediSurvey.map((row, idx) => {
    const diff = (row.post - row.pre).toFixed(2);
    const prePct = Math.round((row.pre / 5) * 100);
    const postPct = Math.round((row.post / 5) * 100);
    if (kediEditMode) {
      return `
        <div class="kedi-chart-row">
          <strong>[${row.pillar}] ${row.name}</strong>
          <div style="display:flex; gap:6px;">
            <input type="number" step="0.01" max="5" min="1" value="${row.pre}" class="form-control" style="padding:4px;" onchange="updateKediScore(${idx}, 'pre', this.value)" />
            <input type="number" step="0.01" max="5" min="1" value="${row.post}" class="form-control" style="padding:4px;" onchange="updateKediScore(${idx}, 'post', this.value)" />
          </div>
          <span style="color:#059669; font-weight:800;">▲${diff}</span>
        </div>
      `;
    }
    return `
      <div class="kedi-chart-row">
        <strong>[${row.pillar}] ${row.name}</strong>
        <div class="bar-group">
          <div class="bar-line bar-pre" style="width:${prePct}%" title="사전: ${row.pre}"></div>
          <div class="bar-line bar-post" style="width:${postPct}%" title="사후: ${row.post}"></div>
        </div>
        <span style="color:${diff >= 0 ? '#059669' : '#DC2626'}; font-weight:800;">${diff >= 0 ? '▲' : '▼'}${Math.abs(diff)}</span>
      </div>
    `;
  }).join('');
}

function toggleKediEdit() {
  kediEditMode = !kediEditMode;
  renderKediChart();
}

function updateKediScore(idx, field, val) {
  state.kediSurvey[idx][field] = parseFloat(val) || 0;
  saveState();
}

// 7. 오프라인 인쇄 키트 & 공모전 리포트 인쇄
function printCurrentRoutine() {
  const rt = THINKING_ROUTINES.find(r => r.id === state.activeRoutineId) || THINKING_ROUTINES[0];
  const book = state.books.find(b => b.id === state.activeBookId);
  const printArea = document.getElementById('print-area');
  printArea.innerHTML = `
    <div class="print-worksheet">
      <h2 style="text-align:center; margin-bottom:8px;">📚 그림책 보·물·찾·기 사고 루틴 활동지</h2>
      <p style="text-align:center; margin-bottom:16px;">도서: <strong>${book ? book.title : '우리 반 그림책'}</strong> | 루틴: <strong>${rt.name}</strong> | 이름: ____________</p>
      ${rt.fields.map(f => `
        <div style="border:1.5px solid #9CA3AF; border-radius:10px; padding:12px; margin-bottom:12px; min-height:110px;">
          <strong>${f}</strong>
        </div>
      `).join('')}
      <div style="border:2px dashed #F59E0B; border-radius:10px; padding:14px; margin-top:14px;">
        <strong>💎 내가 스스로 찾은 오늘의 인성 보물과 다짐:</strong><br/><br/>
      </div>
    </div>
  `;
  window.print();
}

function printOfflineKit(type) {
  const printArea = document.getElementById('print-area');
  const unit = state.settings.coinUnit;

  if (type === 'coins') {
    const coinsHtml = Array.from({ length: 12 }).map((_, i) => `
      <div class="print-ticket">
        <div style="font-size:2rem;">🪙</div>
        <h3>1 ${unit}</h3>
        <p style="font-size:0.85rem;">${state.settings.className}</p>
        <small>G.E.M.S 인성 보물 화폐</small>
      </div>
    `).join('');
    printArea.innerHTML = `<h2 style="text-align:center; margin-bottom:14px;">🪙 실물 ${unit} 화폐 도안</h2><div class="print-grid">${coinsHtml}</div>`;
  } else if (type === 'coupons') {
    const couponsHtml = state.shopItems.map(item => `
      <div class="print-ticket">
        <div style="font-size:2rem;">${item.icon}</div>
        <h4>${item.name}</h4>
        <p style="font-size:0.85rem; margin:4px 0;">${item.desc || ''}</p>
        <strong>${item.price} ${unit}</strong>
      </div>
    `).join('');
    printArea.innerHTML = `<h2 style="text-align:center; margin-bottom:14px;">🎟️ 우리 반 행복 상점 쿠폰</h2><div class="print-grid">${couponsHtml}</div>`;
  } else if (type === 'sel_sheet') {
    printArea.innerHTML = `
      <div class="print-worksheet">
        <h2 style="text-align:center; margin-bottom:12px;">🌤️ 오늘의 마음 날씨 & 마음 우체국 엽서</h2>
        <p style="margin-bottom:16px;">날짜: ____년 __월 __일 | 이름: ____________</p>
        <div style="border:1.5px solid #9CA3AF; border-radius:10px; padding:16px; margin-bottom:16px;">
          <strong>1. 오늘 내 마음 날씨는 어떤가요? 동그라미 해보세요.</strong>
          <div style="font-size:1.4rem; margin-top:10px;">☀️ 기쁨 &nbsp;&nbsp; 🌈 설렘 &nbsp;&nbsp; ☁️ 보통 &nbsp;&nbsp; 🐢 피곤 &nbsp;&nbsp; 🌧️ 속상 &nbsp;&nbsp; ⚡ 화남</div>
        </div>
        <div style="border:1.5px solid #9CA3AF; border-radius:10px; padding:16px; min-height:200px; margin-bottom:16px;">
          <strong>2. 오늘의 마음을 그림이나 글로 표현해 보아요.</strong>
        </div>
        <div style="border:2px dashed #3B82F6; border-radius:10px; padding:16px; min-height:140px;">
          <strong>3. 💌 마음 우체국 — 고마운 친구에게 전하는 따뜻한 말:</strong>
        </div>
      </div>
    `;
  } else if (type === 'contest_report') {
    const albumHtml = state.album.map(a => `
      <div style="border:1px solid #D1D5DB; border-radius:10px; padding:12px; margin-bottom:12px; page-break-inside:avoid;">
        <strong>[${a.date}] ${a.title}</strong>
        ${a.photo ? `<div style="margin:8px 0;"><img src="${a.photo}" style="max-height:160px; border-radius:8px;" /></div>` : ''}
        ${a.studentQuote ? `<p>💬 학생 소감: ${a.studentQuote}</p>` : ''}
        ${a.teacherNote ? `<p>📝 교사 성찰: ${a.teacherNote}</p>` : ''}
      </div>
    `).join('');
    printArea.innerHTML = `
      <div>
        <h1 style="text-align:center; margin-bottom:6px;">${state.settings.className} — G.E.M.S 사회정서교육 성과 리포트</h1>
        <p style="text-align:center; color:#4B5563; margin-bottom:20px;">2026 교육부·경기도교육청 인성교육 연계 실천 사례</p>
        <h3>1. 학생들이 스스로 찾은 인성 보물 선언</h3>
        <ul style="margin:8px 0 18px 20px;">${state.declaredValues.map(d => `<li>${d.text} (${d.bookTitle})</li>`).join('')}</ul>
        <h3>2. KEDI형 사전-사후 변화 요약</h3>
        <div style="margin:8px 0 18px;">${state.kediSurvey.map(r => `<span style="display:inline-block; width:32%; font-size:0.9rem;">• ${r.name}: ${r.pre} → <strong>${r.post}</strong></span>`).join('')}</div>
        <h3>3. 교실 활동 사진 및 성찰 아카이브</h3>
        ${albumHtml}
      </div>
    `;
  }
  window.print();
}

// 8. 설정 및 데이터 백업
function loadSettingsForm() {
  document.getElementById('setting-class-name').value = state.settings.className;
  document.getElementById('setting-coin-unit').value = state.settings.coinUnit;
  document.getElementById('setting-goal-title').value = state.settings.goalTitle;
  document.getElementById('setting-goal-target').value = state.settings.goalTarget;
  const ms = state.settings.milestones || ['🍪 다 같이 간식 파티', '🎲 10분 자유놀이', '🎉 보드게임 데이'];
  document.getElementById('setting-m1').value = ms[0] || '';
  document.getElementById('setting-m2').value = ms[1] || '';
  document.getElementById('setting-m3').value = ms[2] || '';
  const pwEl = document.getElementById('setting-teacher-pw');
  const codeEl = document.getElementById('setting-student-code');
  if (pwEl) pwEl.value = state.settings.teacherPassword || '1234';
  if (codeEl) codeEl.value = state.settings.studentCode || '2026';
}

function saveSettings() {
  if (currentUserRole !== 'teacher') return;
  const student = document.getElementById('setting-student-code').value.trim();
  const teacher = document.getElementById('setting-teacher-pw').value.trim() || state.settings.teacherPassword;
  if (!student || student === teacher) {
    return showToast('교사 비밀번호와 학생 코드를 다르게 입력해 주세요.');
  }
  state.settings.className = document.getElementById('setting-class-name').value.trim() || '우리 반 마음콩 교실';
  state.settings.coinUnit = document.getElementById('setting-coin-unit').value.trim() || '콩';
  state.settings.goalTitle = document.getElementById('setting-goal-title').value.trim() || '공동체 목표';
  state.settings.goalTarget = parseInt(document.getElementById('setting-goal-target').value, 10) || 100;
  state.settings.milestones = [
    document.getElementById('setting-m1').value.trim() || '🍪 간식 파티',
    document.getElementById('setting-m2').value.trim() || '🎲 자유놀이',
    document.getElementById('setting-m3').value.trim() || '🎉 보드게임 데이'
  ];
  const pwEl = document.getElementById('setting-teacher-pw');
  const codeEl = document.getElementById('setting-student-code');
  if (pwEl && pwEl.value.trim()) state.settings.teacherPassword = pwEl.value.trim();
  if (codeEl && codeEl.value.trim()) state.settings.studentCode = codeEl.value.trim();
  saveState();
  renderAll();
  showToast('학급 설정이 저장되었어요!');
}

// 9. 엑셀/CSV 학생 명단 일괄 추가
function openBulkStudentModal() {
  openModal('bulk-student-modal');
}

function downloadStudentCSVTemplate() {
  const csvContent = '\uFEFF이름,역할\n김하늘,우유 도우미\n이바다,칠판 지우개\n박별,식물 돌봄이\n';
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '우리반_학생명단_양식.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function handleStudentCSVUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById('bulk-student-textarea').value = e.target.result;
    showToast('파일 내용을 불러왔어요. 확인 후 [일괄 등록]을 눌러주세요!');
  };
  reader.readAsText(file, 'UTF-8');
}

function importBulkStudents() {
  const raw = document.getElementById('bulk-student-textarea').value.trim();
  if (!raw) return showToast('명단을 입력하거나 CSV 파일을 올려주세요.');
  const replace = document.getElementById('bulk-replace-mode').checked;
  const avatars = ['🐥', '🐻', '🐰', '🦊', '🐶', '🐱', '🐼', '🐨', '🦁', '🐸', '🐧', '🐯', '🐣', '🦄'];

  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const newStudents = [];

  lines.forEach((line, idx) => {
    const parts = line.split(/\t|,/).map(p => p.trim());
    const name = parts[0];
    if (!name || name === '이름') return; // 헤더 줄 건너뛰기
    const role = parts[1] || '우리 반 보물';
    newStudents.push({
      id: 'st_bulk_' + Date.now() + '_' + idx,
      name,
      avatar: avatars[idx % avatars.length],
      role,
      coins: 5,
      emotion: 'happy',
      coupons: [],
      treasureCounts: {}
    });
  });

  if (newStudents.length === 0) return showToast('등록할 학생 이름을 찾지 못했어요.');
  if (replace) {
    state.students = newStudents;
  } else {
    state.students = state.students.concat(newStudents);
  }
  addLog(`📊 엑셀/CSV 명단으로 ${newStudents.length}명의 학생이 등록되었어요!`);
  document.getElementById('bulk-student-textarea').value = '';
  saveState();
  renderAll();
  closeModal('bulk-student-modal');
  showToast(`${newStudents.length}명의 학생 명단이 등록되었어요!`);
}

// 10. 캐릭터 직접 그리기 & 그림 업로드
let drawColor = '#1F3327';
let isDrawing = false;

function toggleCharDrawBox() {
  const box = document.getElementById('char-draw-box');
  box.style.display = box.style.display === 'none' ? 'block' : 'none';
}

function initDrawCanvas() {
  const canvas = document.getElementById('char-draw-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const start = (e) => {
    isDrawing = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };
  const move = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const pos = getPos(e);
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };
  const end = () => { isDrawing = false; };

  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', end);
  canvas.addEventListener('touchstart', start, { passive: false });
  canvas.addEventListener('touchmove', move, { passive: false });
  window.addEventListener('touchend', end);
}

function setDrawColor(color, dotEl) {
  drawColor = color;
  document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
  if (dotEl) dotEl.classList.add('active');
}

function clearCharCanvas() {
  const canvas = document.getElementById('char-draw-canvas');
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function saveDrawnCharacter() {
  const st = state.students.find(s => s.id === selectedStudentId);
  if (!st) return;
  const canvas = document.getElementById('char-draw-canvas');
  st.avatarImage = canvas.toDataURL('image/jpeg', 0.8);
  saveState();
  renderClassroom();
  document.getElementById('char-draw-box').style.display = 'none';
  showToast(`🎨 ${st.name}의 멋진 캐릭터가 저장되었어요!`);
}

function uploadStudentCharImage(event) {
  const file = event.target.files[0];
  const st = state.students.find(s => s.id === selectedStudentId);
  if (!file || !st) return;
  compressImage(file, 200, (dataUrl) => {
    st.avatarImage = dataUrl;
    saveState();
    renderClassroom();
    showToast(`📷 ${st.name}의 캐릭터 그림이 등록되었어요!`);
  });
}

// 11. 학생 성장 성적표(생활통지표) 인쇄
function printStudentReportCard() {
  const st = state.students.find(s => s.id === selectedStudentId);
  if (!st) return;
  const counts = st.treasureCounts || {};
  const totalTreasures = Object.values(counts).reduce((a, b) => a + b, 0);
  const em = EMOTIONS.find(e => e.id === st.emotion) || EMOTIONS[0];
  const today = new Date().toLocaleDateString('ko-KR');

  // 가장 많이 모은 인성 보물 찾기
  let topTreasure = ALL_TREASURES[0];
  let maxVal = -1;
  ALL_TREASURES.forEach(t => {
    const v = counts[t.id] || 0;
    if (v > maxVal) { maxVal = v; topTreasure = t; }
  });

  const avatarHtml = st.avatarImage
    ? `<img src="${st.avatarImage}" style="width:76px; height:76px; border-radius:50%; object-fit:cover; border:2px solid #2E7D5B;" />`
    : `<div style="font-size:3rem;">${st.avatar}</div>`;

  const pillarRows = Object.values(GEMS_PILLARS).map(p => {
    const items = p.treasures.map(t => {
      const c = counts[t.id] || 0;
      const stars = c > 0 ? '⭐'.repeat(Math.min(5, c)) + (c > 5 ? ` (+${c - 5})` : '') : '🌱 노력 중';
      return `${t.icon} <strong>${t.name}</strong>: ${c}회 (${stars})`;
    }).join('<br/>');
    return `
      <tr>
        <td style="font-weight:800; width:28%;">${p.code} · ${p.title}<br/><small style="color:#526B5C;">${p.sel}</small></td>
        <td>${items}</td>
      </tr>
    `;
  }).join('');

  const printArea = document.getElementById('print-area');
  printArea.innerHTML = `
    <div class="report-card-print">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #2E7D5B; padding-bottom:12px; margin-bottom:14px;">
        <div>
          <h1 style="font-size:1.5rem; color:#1F3327;">🌿 마음·인성 성장 통지표 (G.E.M.S)</h1>
          <p style="color:#526B5C;">${state.settings.className} | 발급일: ${today}</p>
        </div>
        ${avatarHtml}
      </div>

      <table class="report-card-table">
        <tr>
          <th style="width:20%;">학생 이름</th>
          <td style="width:30%;"><strong>${st.name}</strong></td>
          <th style="width:20%;">학급 역할 (1인 1역)</th>
          <td style="width:30%;">${st.role || '우리 반 보물'}</td>
        </tr>
        <tr>
          <th>최근 마음 날씨</th>
          <td>${em.icon} ${em.label}</td>
          <th>학급 경제 (보유 코인)</th>
          <td>🪙 ${st.coins} ${state.settings.coinUnit} (보물 획득 ${totalTreasures}회)</td>
        </tr>
      </table>

      <h3 style="margin-top:14px; color:#2E7D5B;">💎 G.E.M.S 4대 사회정서역량 · 12대 인성 보물 성장 현황</h3>
      <table class="report-card-table">
        <thead>
          <tr><th>사회정서역량 영역</th><th>인성 보물 실천 기록</th></tr>
        </thead>
        <tbody>${pillarRows}</tbody>
      </table>

      <div style="border:1.5px solid #A7D7B8; background:#F6FAF7; border-radius:10px; padding:12px; margin-top:14px;">
        <strong>👩‍🏫 선생님의 따뜻한 성장 이야기</strong>
        <p style="margin-top:6px; line-height:1.6;">
          ${st.name} 학생은 우리 반에서 <strong>‘${st.role || '학급 활동'}’</strong> 역할을 성실히 수행하며,
          특히 <strong>${topTreasure.icon} ${topTreasure.name}</strong> 인성 보물에서 빛나는 모습을 보여주었습니다.
          그림책 보물찾기와 마음챙김 활동에 꾸준히 참여하며 자신과 친구의 마음을 소중히 여기는 멋진 어린이에 한 걸음 더 자랐습니다.
        </p>
        ${(() => {
          const cheer = (state.parentCheers || []).find(c => c.studentId === st.id);
          return cheer ? `<p style="margin-top:8px; color:#0284C7;"><strong>💌 가정에서의 응원 (${cheer.sender}):</strong> "${cheer.message}"</p>` : '';
        })()}
      </div>

      <div style="display:flex; justify-content:space-between; margin-top:18px; font-size:0.9rem; color:#526B5C;">
        <span>담임교사 확인: ________________ (인)</span>
        <span>보호자 확인: ________________ (인)</span>
      </div>
    </div>
  `;
  window.print();
}

function exportAllData() {
  downloadJSON(state, `maeumkong_backup_${new Date().toISOString().split('T')[0]}.json`);
}

function importAllData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      state = JSON.parse(e.target.result);
      normalizeCodes(state.settings);
      saveState();
      renderAll();
      showToast('백업 데이터를 성공적으로 불러왔어요!');
    } catch {
      showToast('올바른 백업 파일이 아닙니다.');
    }
  };
  reader.readAsText(file);
}

function resetAllData() {
  if (!confirm('모든 데이터를 초기 샘플 상태로 되돌릴까요?')) return;
  localStorage.removeItem(STORAGE_KEY);
  loadDefaultState();
  renderAll();
  showToast('초기 샘플 데이터로 리셋되었어요.');
}

// 유틸리티
function openModal(id) {
  document.getElementById(id).classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}
function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// 12. 가정연계 · 다했어요(숙제·학부모 응원)
function renderHomeTab() {
  const pSelect = document.getElementById('parent-student-select');
  const hwStSelect = document.getElementById('hw-student-select');
  const hwSelect = document.getElementById('homework-select');
  if (!pSelect || !hwStSelect || !hwSelect) return;

  const studentOptions = state.students.map(s =>
    `<option value="${s.id}">${s.avatar} ${s.name}</option>`
  ).join('');
  pSelect.innerHTML = studentOptions;
  hwStSelect.innerHTML = studentOptions;

  const prevHw = hwSelect.value;
  hwSelect.innerHTML = state.homeworks.map(h =>
    `<option value="${h.id}">${h.title}</option>`
  ).join('');
  if (prevHw && state.homeworks.some(h => h.id === prevHw)) hwSelect.value = prevHw;

  // 최근 학부모 응원 목록
  const cheersEl = document.getElementById('parent-cheers-list');
  if (!state.parentCheers.length) {
    cheersEl.innerHTML = '<div style="font-size:0.85rem; color:var(--text-muted);">아직 도착한 응원 멘트가 없어요. 첫 번째 응원을 남겨주세요!</div>';
  } else {
    cheersEl.innerHTML = state.parentCheers.slice(0, 10).map(c => `
      <div style="background:white; border:1px solid var(--border-soft); border-radius:8px; padding:8px 10px; font-size:0.88rem;">
        <strong>💎 ${c.studentName}</strong>에게 <span style="color:var(--primary);">(${c.sender})</span>: "${c.message}"
        <small style="color:var(--text-muted); float:right;">${c.date}</small>
      </div>
    `).join('');
  }

  renderHomeworkSubmissions();
}

function sendParentCheer() {
  if (!roles[currentUserRole]?.tabs.includes('tab-family')) return;
  const studentId = document.getElementById('parent-student-select').value;
  const sender = document.getElementById('parent-sender-input').value.trim() || '보호자';
  const message = document.getElementById('parent-message-input').value.trim();
  const st = state.students.find(s => s.id === studentId);
  if (!st) return;
  if (!message) return showToast('아이에게 전할 응원 멘트를 적어주세요!');

  st.coins += 1;
  state.settings.goalCurrent += 1;
  state.parentCheers.unshift({
    id: 'pc_' + Date.now(),
    studentId: st.id,
    studentName: st.name,
    sender,
    message,
    date: new Date().toLocaleDateString('ko-KR')
  });
  addLog(`💌 [${sender}]님이 ${st.name} 학생에게 응원 멘트와 +1${state.settings.coinUnit}을 선물했어요!`);
  document.getElementById('parent-message-input').value = '';
  saveState();
  renderAll();
  showToast(`💎 ${st.name}에게 학부모 응원 보석(+1)이 전달되었어요!`);
}

function addNewHomeworkPrompt() {
  const title = prompt('새로 낼 가정 숙제/인성 미션 이름을 입력하세요:\n(예: 🙇 부모님 어깨 주물러 드리기)');
  if (!title || !title.trim()) return;
  const id = 'hw_' + Date.now();
  state.homeworks.unshift({ id, title: title.trim() });
  saveState();
  renderHomeTab();
  document.getElementById('homework-select').value = id;
  renderHomeworkSubmissions();
  showToast('새 가정 숙제가 등록되었어요!');
}

function submitHomework() {
  const hwId = document.getElementById('homework-select').value;
  const studentId = document.getElementById('hw-student-select').value;
  const note = document.getElementById('hw-note-input').value.trim() || '집에서 즐겁게 실천했어요!';
  const fileInput = document.getElementById('hw-photo-input');
  const st = state.students.find(s => s.id === studentId);
  const hw = state.homeworks.find(h => h.id === hwId);
  if (!st || !hw) return;

  const finalize = (photoUrl) => {
    if (!state.hwSubmissions[hwId]) state.hwSubmissions[hwId] = {};
    const alreadyDone = !!state.hwSubmissions[hwId][studentId];
    state.hwSubmissions[hwId][studentId] = {
      photo: photoUrl,
      note,
      date: new Date().toLocaleDateString('ko-KR')
    };
    if (!alreadyDone) {
      st.coins += 2;
      state.settings.goalCurrent += 2;
      addLog(`🙌 ${st.name} 학생이 [${hw.title}] 숙제를 완료해 +2${state.settings.coinUnit}을 받았어요!`);
    }
    document.getElementById('hw-note-input').value = '';
    fileInput.value = '';
    saveState();
    renderAll();
    showToast(`🌟 ${st.name}의 가정 실천 미션 완료 (+2${state.settings.coinUnit})`);
  };

  if (fileInput.files && fileInput.files[0]) {
    compressImage(fileInput.files[0], 480, finalize);
  } else {
    finalize('');
  }
}

function renderHomeworkSubmissions() {
  const hwId = document.getElementById('homework-select').value;
  const subs = state.hwSubmissions[hwId] || {};
  const doneCount = Object.keys(subs).length;
  const badge = document.getElementById('hw-progress-badge');
  if (badge) badge.textContent = `${doneCount} / ${state.students.length}명 완료`;

  const grid = document.getElementById('hw-submissions-grid');
  if (!grid) return;

  grid.innerHTML = state.students.map(st => {
    const sub = subs[st.id];
    if (sub) {
      return `
        <div class="hw-submission-card done">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong>${st.avatar} ${st.name}</strong>
            <span class="gems-badge gems-S">🌟 실천 완료!</span>
          </div>
          ${sub.photo ? `<img class="hw-photo-thumb" src="${sub.photo}" alt="숙제 인증" />` : ''}
          <p style="font-size:0.85rem; color:var(--text-main);">💬 ${sub.note}</p>
          <small style="color:var(--text-muted);">${sub.date}</small>
        </div>
      `;
    }
    return `
      <div class="hw-submission-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${st.avatar} ${st.name}</strong>
          <span style="font-size:0.82rem; color:var(--text-muted);">⏳ 대기 중</span>
        </div>
        <p style="font-size:0.82rem; color:var(--text-muted);">집에서 미션을 실천하고 인증해 주세요!</p>
      </div>
    `;
  }).join('');
}

// 13. 모바일 접속 링크 & QR 코드 공유
function openQrModal() {
  const urlInput = document.getElementById('qr-url-input');
  const warnEl = document.getElementById('qr-local-warning');
  const codeEl = document.getElementById('qr-student-code-display');

  const currentUrl = window.location.href.split('#')[0];
  if (urlInput) urlInput.value = currentUrl;
  if (codeEl) codeEl.textContent = state.settings.studentCode || '2026';

  const isLocalOnly = currentUrl.startsWith('file://') ||
    currentUrl.includes('://localhost') ||
    currentUrl.includes('://127.0.0.1');
  if (warnEl) warnEl.style.display = isLocalOnly ? 'block' : 'none';

  openModal('qr-modal');
  generateQrCode();
}

function generateQrCode() {
  const box = document.getElementById('qr-code-box');
  const urlInput = document.getElementById('qr-url-input');
  if (!box || !urlInput) return;

  const targetUrl = urlInput.value.trim() || window.location.href;
  box.innerHTML = '';

  if (typeof QRCode === 'undefined') {
    box.innerHTML = '<div style="padding:20px; text-align:center; font-size:0.85rem; color:var(--text-muted);">인터넷 연결 후 새로고침하면<br/>QR 코드가 자동으로 표시됩니다.</div>';
    return;
  }

  new QRCode(box, {
    text: targetUrl,
    width: 180,
    height: 180,
    colorDark: '#18261F',
    colorLight: '#FFFFFF',
    correctLevel: QRCode.CorrectLevel.M
  });
}

function copyShareLink() {
  const urlInput = document.getElementById('qr-url-input');
  if (!urlInput) return;
  const text = urlInput.value.trim();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('📋 접속 링크가 복사되었어요!');
    }).catch(() => {
      urlInput.select();
      document.execCommand('copy');
      showToast('📋 접속 링크가 복사되었어요!');
    });
  } else {
    urlInput.select();
    document.execCommand('copy');
    showToast('📋 접속 링크가 복사되었어요!');
  }
}

function printQrPoster() {
  const box = document.getElementById('qr-code-box');
  const urlInput = document.getElementById('qr-url-input');
  const printArea = document.getElementById('print-area');
  if (!box || !urlInput || !printArea) return;

  const qrImg = box.querySelector('img');
  const qrCanvas = box.querySelector('canvas');
  const qrSrc = qrImg ? qrImg.src : (qrCanvas ? qrCanvas.toDataURL('image/png') : '');
  const url = urlInput.value.trim();
  const code = state.settings.studentCode || '2026';

  printArea.innerHTML = `
    <div class="print-worksheet" style="text-align:center; max-width:480px; margin:40px auto; padding:32px;">
      <h1 style="font-size:1.5rem; margin-bottom:6px;">💎 ${state.settings.className}</h1>
      <p style="color:#5C7066; margin-bottom:20px;">G.E.M.S 그림책 보물찾기 · 모바일 교실 입장 안내</p>
      ${qrSrc ? `<img src="${qrSrc}" style="width:220px; height:220px; margin:0 auto 16px; display:block;" />` : ''}
      <p style="font-size:0.9rem; word-break:break-all; color:#374151; margin-bottom:16px;">${url}</p>
      <div style="background:#EDF6F1; border:1px solid #B7DEC4; border-radius:10px; padding:12px; font-size:1.05rem;">
        학생 입장 코드: <strong>${code}</strong>
      </div>
    </div>
  `;
  window.print();
}

document.addEventListener('DOMContentLoaded', initApp);
