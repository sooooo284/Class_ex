// G.E.M.S 4대 실천과제 & 12대 인성 보물 (경기도교육청 2026 SEL 연계)
const GEMS_PILLARS = {
  G: {
    code: 'G',
    name: 'Grow myself',
    title: '나를 가꾸는 성장의 보물',
    sel: '자기인식 · 자기관리 역량',
    colorClass: 'gems-G',
    treasures: [
      { id: 'understand', name: '이해', icon: '🪞', desc: '나를 알고 소중히 여겨요' },
      { id: 'control', name: '조절', icon: '🌬️', desc: '내 감정을 살피고 다스려요' },
      { id: 'diligence', name: '성실', icon: '🐢', desc: '나만의 속도로 꾸준히 노력해요' }
    ]
  },
  E: {
    code: 'E',
    name: 'Embrace you',
    title: '너를 안아주는 공감의 보물',
    sel: '사회적 인식 역량',
    colorClass: 'gems-E',
    treasures: [
      { id: 'empathy', name: '공감', icon: '💗', desc: '친구의 마음을 따뜻하게 느껴요' },
      { id: 'respect', name: '존중', icon: '🪑', desc: '서로의 다름을 인정하고 존중해요' },
      { id: 'courtesy', name: '예·효', icon: '🙇', desc: '가족과 어른께 감사와 예를 전해요' }
    ]
  },
  M: {
    code: 'M',
    name: 'Make us better',
    title: '우리를 만드는 협력의 보물',
    sel: '사회적 협력 역량',
    colorClass: 'gems-M',
    treasures: [
      { id: 'communication', name: '소통', icon: '👂', desc: '마음의 귀로 끝까지 잘 들어요' },
      { id: 'care', name: '배려', icon: '🤝', desc: '먼저 다가가 살피고 도와요' },
      { id: 'cooperation', name: '협력', icon: '🧩', desc: '함께 힘을 모아 목표를 이뤄요' }
    ]
  },
  S: {
    code: 'S',
    name: 'Smart choice',
    title: '공동체 위한 바른 선택의 보물',
    sel: '책임 있는 의사결정 역량',
    colorClass: 'gems-S',
    treasures: [
      { id: 'justice', name: '정의', icon: '⚖️', desc: '공평하고 차별 없이 대하며 행동해요' },
      { id: 'responsibility', name: '책임', icon: '🧭', desc: '내가 맡은 일과 말에 책임을 져요' },
      { id: 'life', name: '생명존중', icon: '🌱', desc: '자연과 모든 생명을 아끼고 지켜요' }
    ]
  }
};

const ALL_TREASURES = Object.values(GEMS_PILLARS).flatMap(p =>
  p.treasures.map(t => ({ ...t, pillar: p.code, pillarTitle: p.title, colorClass: p.colorClass }))
);

// 오늘의 마음 날씨 (저학년용 감정 체크인)
const EMOTIONS = [
  { id: 'happy', icon: '☀️', label: '기쁨', needsCare: false, msg: '햇살처럼 반짝이는 하루를 보내고 있구나!' },
  { id: 'excited', icon: '🌈', label: '설렘', needsCare: false, msg: '무지개처럼 두근두근 멋진 일이 기대되는구나!' },
  { id: 'calm', icon: '☁️', label: '보통', needsCare: false, msg: '구름처럼 편안하고 잔잔한 마음이야.' },
  { id: 'tired', icon: '🐢', label: '피곤', needsCare: true, msg: '조금 지쳤구나. 잠깐 숨을 고르며 쉬어도 괜찮아.' },
  { id: 'sad', icon: '🌧️', label: '속상', needsCare: true, msg: '마음에 비가 오네. 네 마음을 선생님이 꼭 안아줄게.' },
  { id: 'angry', icon: '⚡', label: '화남', needsCare: true, msg: '화가 나는 것도 자연스러운 마음이야. 90초 숨쉬기 해볼까?' }
];

// 『생각이 보이는 교실』 12가지 사고 루틴
const THINKING_ROUTINES = [
  {
    id: 'csi',
    name: '색깔-기호-이미지 (C-S-I)',
    desc: '이야기나 나를 가장 잘 나타내는 색, 기호, 이미지를 떠올려요.',
    fields: ['🎨 색깔 (Color)과 이유', '🔣 기호 (Symbol)와 이유', '🖼️ 이미지 (Image)와 이유']
  },
  {
    id: 'chalk_talk',
    name: '분필 대화 (Chalk Talk)',
    desc: '주제에 대해 떠오르는 생각과 해결 방법을 조용히 적고 나눠요.',
    fields: ['💭 내가 떠올린 생각', '❓ 친구에게 묻고 싶은 질문', '💡 우리가 찾은 방법']
  },
  {
    id: 'cec',
    name: '연결-확장-도전 (C-E-C)',
    desc: '책 속 이야기를 내 경험과 연결하고 새로운 도전을 세워요.',
    fields: ['🔗 연결 (내 경험과 닮은 점)', '🌱 확장 (새롭게 알게 된 점)', '🚀 도전 (내가 해볼 실천)']
  },
  {
    id: '4c',
    name: '4C 루틴',
    desc: '경험 연결, 다시 생각하기, 핵심 개념, 생각 변화를 정리해요.',
    fields: ['🔗 연결 (Connect)', '🔄 도전 (Challenge)', '💎 핵심 보물 (Concept)', '✨ 변화 (Change)']
  },
  {
    id: 'circle_viewpoints',
    name: '관점의 원 (Circle of Viewpoints)',
    desc: '이야기 속 여러 인물이나 사물의 입장이 되어 생각해 봐요.',
    fields: ['🎭 내가 고른 인물/사물', '👀 그 입장에서 본 생각', '💗 그에게 해주고 싶은 말']
  },
  {
    id: 'bridge_321',
    name: '3-2-1 다리 (3-2-1 Bridge)',
    desc: '읽기 전 생각과 읽은 후 생각이 어떻게 이어지고 바뀌었는지 비교해요.',
    fields: ['📖 읽기 전 생각 (단어·질문)', '🌈 읽은 후 바뀐 생각', '🌉 생각의 다리 (왜 바뀌었을까?)']
  },
  {
    id: 'headline',
    name: '헤드라인 (Headline)',
    desc: '이 이야기에서 가장 중요한 핵심 메시지를 멋진 제목으로 지어요.',
    fields: ['🔑 핵심 단어 2~3개', '📰 우리가 지은 헤드라인', '💬 이 제목을 지은 이유']
  },
  {
    id: 'step_inside',
    name: '안으로 들어가기 (Step Inside)',
    desc: '등장인물의 마음속으로 들어가 보고, 느끼고, 바라는 것을 상상해요.',
    fields: ['👀 무엇을 보고 있나요?', '💗 어떤 마음이 들까요?', '🤲 무엇을 바랄까요?']
  },
  {
    id: 'spw',
    name: '문장-구절-단어 (S-P-W)',
    desc: '마음에 가장 와닿는 문장, 구절, 단어를 하나씩 뽑아 나눠요.',
    fields: ['📝 마음에 닿은 문장', '✨ 기억에 남는 구절', '💎 핵심 보물 단어']
  },
  {
    id: 'used_to_now',
    name: '예전 생각, 지금 생각',
    desc: '책을 읽기 전과 후의 생각 변화를 돌아보며 인성 가치를 찾아요.',
    fields: ['⏪ 예전에는 이렇게 생각했어요', '⏩ 지금은 이렇게 생각해요', '🌟 내가 찾은 바른 선택']
  },
  {
    id: 'compass',
    name: '나침반 침 (E-W-N-S)',
    desc: '흥분(E), 우려(W), 필요(N), 제안(S) 4방향으로 깊이 생각해요.',
    fields: ['E 흥분/기대되는 점', 'W 걱정/우려되는 점', 'N 더 알아야 할 점', 'S 우리의 제안/약속']
  },
  {
    id: 'stw',
    name: 'S-T-W (관찰-생각-질문)',
    desc: '그림과 장면을 자세히 보고(See), 생각하고(Think), 질문해요(Wonder).',
    fields: ['👀 관찰 (See - 보이는 것)', '💭 생각 (Think - 드는 생각)', '❓ 질문 (Wonder - 궁금한 점)']
  }
];

// 초기 그림책 프리셋 (교사가 자유롭게 추가·수정·삭제 가능)
const DEFAULT_BOOKS = [
  { id: 'b1', title: '나는요,', pillar: 'G', treasureId: 'understand', routineId: 'csi', month: '3월', tip: '동물 특성과 닮은 내 모습을 찾고 C-S-I로 나를 표현해 보아요.', coverEmoji: '🦒', coverUrl: '' },
  { id: 'b2', title: '화난 마음 안아주기', pillar: 'G', treasureId: 'control', routineId: 'chalk_talk', month: '3월', tip: '화가 나는 순간을 돌아보고 90초 감정 조절 방법을 찾아보아요.', coverEmoji: '😡', coverUrl: '' },
  { id: 'b3', title: '슈퍼거북', pillar: 'G', treasureId: 'diligence', routineId: 'cec', month: '4월', tip: '남을 따라하기보다 나다운 목표를 정하고 꾸준히 실천하는 법을 나눠요.', coverEmoji: '🐢', coverUrl: '' },
  { id: 'b4', title: '나와 다른 너에게', pillar: 'E', treasureId: 'empathy', routineId: '4c', month: '4월', tip: '굴토끼와 산토끼의 다름을 이해하며 공감의 보물을 찾아요.', coverEmoji: '🐰', coverUrl: '' },
  { id: 'b5', title: '곰씨의 의자', pillar: 'E', treasureId: 'respect', routineId: 'circle_viewpoints', month: '4월', tip: '곰씨, 의자, 토끼, 꽃의 입장에서 서로의 다름을 존중해요.', coverEmoji: '🐻', coverUrl: '' },
  { id: 'b6', title: '돼지책', pillar: 'E', treasureId: 'courtesy', routineId: 'bridge_321', month: '4~5월', tip: '나를 돌봐주시는 가족과 학교 어른들께 감사를 표현해요.', coverEmoji: '🐷', coverUrl: '' },
  { id: 'b7', title: '친구를 만드는 커다란 귀', pillar: 'M', treasureId: 'communication', routineId: 'headline', month: '5월', tip: '끝까지 귀 기울여 듣는 경청의 비법을 헤드라인으로 정해요.', coverEmoji: '👂', coverUrl: '' },
  { id: 'b8', title: '우리 반 물고기 아이', pillar: 'M', treasureId: 'care', routineId: 'step_inside', month: '4~5월', tip: '물고기 아이의 마음속으로 들어가 먼저 따뜻하게 다가가는 법을 배워요.', coverEmoji: '🐠', coverUrl: '' },
  { id: 'b9', title: '우리 같이', pillar: 'M', treasureId: 'cooperation', routineId: 'spw', month: '5월', tip: '펭귄과 북극곰처럼 힘을 모아 해결하는 협력의 가치를 찾아요.', coverEmoji: '🐧', coverUrl: '' },
  { id: 'b10', title: '거짓말 같은 이야기', pillar: 'S', treasureId: 'justice', routineId: 'used_to_now', month: '6~7월', tip: '지구촌 친구들의 권리를 생각하고 착한 가게·공정무역을 알아봐요.', coverEmoji: '🌍', coverUrl: '' },
  { id: 'b11', title: '감기 걸린 물고기', pillar: 'S', treasureId: 'responsibility', routineId: 'compass', month: '7~8월', tip: '거짓 소문과 디지털 공간에서 책임 있게 행동하는 약속을 세워요.', coverEmoji: '🐟', coverUrl: '' },
  { id: 'b12', title: '할머니의 용궁 여행', pillar: 'S', treasureId: 'life', routineId: 'stw', month: '3~4월', tip: '바다 생물의 아픔을 살피고 일상 속 생명 존중 실천을 다짐해요.', coverEmoji: '🌊', coverUrl: '' }
];

// 우리 반 행복 상점 & 착한 가게 기본 품목
const DEFAULT_SHOP_ITEMS = [
  { id: 's1', name: '선생님과 함께 책 읽기권', icon: '📚', price: 10, type: 'normal', desc: '점심시간에 선생님과 1:1 책 읽기' },
  { id: 's2', name: '원하는 자리 하루 선택권', icon: '🪑', price: 15, type: 'normal', desc: '오늘 하루 내가 앉고 싶은 자리에 앉기' },
  { id: 's3', name: '1일 학급 도우미 체험권', icon: '🌟', price: 12, type: 'normal', desc: '선생님 옆에서 학급 일을 도와주는 멋진 날' },
  { id: 's4', name: '친구에게 칭찬 방송하기권', icon: '🎙️', price: 8, type: 'normal', desc: '아침 시간에 친구의 장점을 방송으로 소개하기' },
  { id: 's5', name: '착한 가게: 공정무역 간식 교환권', icon: '🍌', price: 20, type: 'ethical', desc: '정당한 대가를 지불하는 착한 소비 체험' },
  { id: 's6', name: '지구촌 친구 응원 기부권', icon: '💝', price: 10, type: 'ethical', desc: '내 코인으로 학급 공동체 기부함에 10콩 보태기' }
];

// 초기 샘플 학생 (2학년 12명)
const DEFAULT_STUDENTS = [
  { id: 'st1', name: '김보물', avatar: '🐥', role: '우유 도우미', coins: 12, emotion: 'happy', coupons: [] },
  { id: 'st2', name: '안보물', avatar: '🐻', role: '칠판 지우개', coins: 10, emotion: 'calm', coupons: [] },
  { id: 'st3', name: '이보물', avatar: '🐰', role: '식물 돌봄이', coins: 15, emotion: 'excited', coupons: [] },
  { id: 'st4', name: '박보물', avatar: '🦊', role: '도서 정리', coins: 9, emotion: 'sad', coupons: [] },
  { id: 'st5', name: '정보물', avatar: '🐶', role: '줄 세우기', coins: 14, emotion: 'happy', coupons: [] },
  { id: 'st6', name: '한보물', avatar: '🐱', role: '환기 지킴이', coins: 11, emotion: 'calm', coupons: [] },
  { id: 'st7', name: '신보물', avatar: '🐼', role: '인사 반장', coins: 13, emotion: 'happy', coupons: [] },
  { id: 'st8', name: '장보물', avatar: '🐨', role: '에너지 지킴이', coins: 8, emotion: 'tired', coupons: [] },
  { id: 'st9', name: '임보물', avatar: '🦁', role: '마음 우체부', coins: 10, emotion: 'angry', coupons: [] },
  { id: 'st10', name: '최보물', avatar: '🐸', role: '분리수거', coins: 16, emotion: 'happy', coupons: [] },
  { id: 'st11', name: '강보물', avatar: '🐧', role: '알림장 도우미', coins: 11, emotion: 'excited', coupons: [] },
  { id: 'st12', name: '윤보물', avatar: '🐯', role: '체육 도우미', coins: 12, emotion: 'calm', coupons: [] },
  { id: 'st13', name: '서보물', avatar: '🦄', role: '책상 정돈', coins: 10, emotion: 'happy', coupons: [] },
  { id: 'st14', name: '조보물', avatar: '🐰', role: '물컵 도우미', coins: 13, emotion: 'excited', coupons: [] },
  { id: 'st15', name: '백보물', avatar: '🦔', role: '배려 지킴이', coins: 11, emotion: 'calm', coupons: [] }
];

// KEDI형 사전-사후 검사 기본 데이터 (보고서 2학년 실제 변화 흐름 반영)
const DEFAULT_KEDI_SURVEY = [
  { pillar: 'G', name: '이해', pre: 3.81, post: 4.33 },
  { pillar: 'G', name: '조절', pre: 3.44, post: 3.72 },
  { pillar: 'G', name: '성실', pre: 3.61, post: 3.86 },
  { pillar: 'E', name: '공감', pre: 4.06, post: 4.22 },
  { pillar: 'E', name: '존중', pre: 3.67, post: 4.08 },
  { pillar: 'E', name: '예·효', pre: 3.67, post: 3.97 },
  { pillar: 'M', name: '소통', pre: 3.75, post: 3.94 },
  { pillar: 'M', name: '배려', pre: 4.25, post: 4.33 },
  { pillar: 'M', name: '협력', pre: 3.64, post: 4.14 },
  { pillar: 'S', name: '정의', pre: 3.50, post: 4.39 },
  { pillar: 'S', name: '책임', pre: 4.00, post: 4.61 },
  { pillar: 'S', name: '생명존중', pre: 4.19, post: 4.28 }
];
