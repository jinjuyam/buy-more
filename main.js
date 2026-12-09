/* =========================================================
   BUY MORE! — 레트로 방 미디어아트
   진입 화면(overview) → TV 확대(zoomed)
   → 다이얼로 TV 켜기 → 광고(ads12) 재생 → 자동 꺼짐
   입력은 click(=tap)만 사용
   ========================================================= */

// ---------------------------------------------------------
// 설정 상수 (여기만 고치면 됨)
// ---------------------------------------------------------

// 장면별 이미지와 좌표 (이미지 원본 픽셀, 좌상단 원점)
const SCENES = {
  pc: {
    src: 'assets/room_4k.png', w: 3840, h: 2161,
    screen: { x: 1534, y: 721,  w: 822,  h: 652 },   // TV 유리 화면
    tv:     { x: 1454, y: 621,  w: 1176, h: 810 },   // TV 본체 전체
    dial:   { x: 2464, y: 712,  size: 96 },          // 위쪽 다이얼 손잡이
  },
  mobile: {
    src: 'assets/room_square.png', w: 3584, h: 3584,
    screen: { x: 1406, y: 1432, w: 822,  h: 652 },
    tv:     { x: 1326, y: 1332, w: 1176, h: 810 },
    dial:   { x: 2336, y: 1423, size: 96 },
  },
};

// 광고 영상 (광고 1+2 합본 14초, 소리 포함)
const AD_VIDEO = 'assets/ads12.mp4';
// 광고 1 → 2 사이 글리치 (VHS 글리치 재사용)
const AD_GLITCH = {
  at: 6.0,                  // 영상 안에서 글리치 시점(초)
  duration: 0.15,           // 글리치 길이(초)
  k: 0.6,                   // 강도
};

// VHS 트래킹 글리치 (켜짐 · 광고 사이 · 잠식 끝 공용) — 크기는 화면 px, 강도 k(0 ~ 1)에 비례
const VHS = {
  bandHeight: [8, 48],      // 가로 띠 높이
  bandShift: 40,            // 띠 좌우 이동 최대 (±40k)
  bandEvery: 0.06,          // 띠 배치 다시 뽑는 간격(초)
  rgbShift: 6,              // 빨강 ← 6k, 파랑 → 6k
  lines: [3, 6],            // 흰 트래킹 선 개수
  lineThick: [1, 3],        // 선 두께
  lineAlpha: [0.5, 0.9],    // 선 opacity
  lineSpeed: 2.5,           // 선이 흐르는 속도 (초당 화면 높이의 몇 배)
  noise: 0.35,              // 흑백 노이즈 opacity (0.35k)
  noiseSize: [160, 120],    // 노이즈 원본 해상도 (늘려서 덮음)
  saturate: 0.6,            // 채도 1 - 0.6k
  bright: [0.9, 1.15],      // 밝기 깜빡임 범위
  maxDpr: 2,                // 캔버스 해상도 = 표시 크기 × devicePixelRatio(최대 2)
};

// 구도 비율
const COMPOSE = {
  mobileOverviewTvWidth: 0.72,   // 모바일 진입: TV 본체 폭 = 화면 폭의 72%
  mobileOverviewTvCenterY: 0.46, // 모바일 진입: TV 본체 중심 = 화면 세로 46%
  pcZoomScreenHeight: 0.72,      // PC 확대: TV 화면 높이 = 화면 높이의 72%
  mobileZoomTvWidth: 0.96,       // 모바일 확대: TV 본체 폭 = 화면 폭의 96% (다이얼이 보이게)
};

// 패럴랙스
const PARALLAX = {
  mouse: 16,          // PC 마우스: 최대 ±16px
  gyro: 12,           // 모바일 자이로/자동 흔들림: 최대 ±12px
  lerp: 0.08,         // 부드럽게 따라가는 정도
  gyroRange: 30,      // 이 각도(도)만큼 기울이면 최대 이동
  swayPeriod: 8,      // 자이로 불가 시 자동 흔들림 주기(초)
};

// 화면 전환 시간(초)
const DURATION = {
  zoomPc: 1.2,
  zoomMobile: 1.0,
  back: 1.0,
  glitch: 0.4,
  loaderFade: 0.6,
};

// TV 켜기/재생/끄기
const TV = {
  screenRadius: '4%',     // 유리 화면 모서리
  dialOnAngle: 90,        // 켜졌을 때 다이얼 각도(도)
  ringSize: 160,          // 빛 링 지름 (이미지 픽셀)
  hitSize: 160,           // 다이얼 누르는 영역 지름 (이미지 픽셀)
  ringBorder: 2,          // 링 선 굵기 (화면 px, 배율 보정)
  ringColor: 'rgba(255, 200, 140, 0.8)',
  ringGlow: 'rgba(255, 168, 96, 0.56)',
  ringScale: [0.9, 1.1],  // 링 숨쉬기 크기
  ringOpacity: [0.4, 1],  // 링 숨쉬기 투명도
  labelOffset: 120,       // "TURN ON" 라벨: 다이얼 중심에서 아래로 (이미지 픽셀)
  beamScaleY: 0.01,       // 흰 가로줄 / 꺼질 때 납작한 두께 (화면 높이 대비)
  noise: {
    end:   { duration: 1.2, bands: [4, 7], strength: 1 },    // 광고 끝 지지직 (더 강하게)
  },
  // 다이얼로 켜짐: 광고 바로 재생 + VHS 글리치 k 1 → 0 (엉킨 화면이 또렷해짐)
  on: {
    duration: 1.0,
    from: 1,
    to: 0,
    ease: 'power2.out',
    sound: { duration: 0.6, freq: 1500, volume: 0.12 }, // 지지직 0.12 → 0
    adFade: 0.8,            // 광고 소리 0 → 1
  },
  time: {
    hintDelay: 0.6,       // 확대 끝나고 유도 시작까지
    hintIdle: 4,          // 반응 없으면 유도 강화까지
    ringPeriod: 2,        // 링 숨쉬기 주기
    ringPeriodFast: 1,    // 유도 강화 시 주기
    hintFade: 0.3,        // 링/라벨 나타남
    ringOut: 0.2,         // 링/라벨 사라짐
    dialTurn: 0.25,       // 다이얼 회전
    offFlatten: 0.2,      // 꺼짐: 납작해짐
    offShrink: 0.15,      // 꺼짐: 점으로 줄어듦
    quickOff: 0.3,        // 돌아가기 전 빠른 꺼짐 총 시간
  },
};

// 광고가 끝난 뒤: 정전 → 정적 → 저절로 켜짐 → BUY MORE!
const AFTER = {
  blackoutDelay: 0.5,                     // 꺼진 뒤 정전까지 대기
  blackoutFade: 0.08,                     // "퐉" 어두워지는 시간
  room: { bright: 0.32, sat: 0.35 },      // 정전된 방 조명 (TV 빛이 물들 여지)
  silence: 1.2,                           // 완전한 정적
  burst: { duration: 0.3, bands: [5, 9], strength: 1 }, // 짧고 강한 지지직
  burstVolume: 0.3,                       // 지지직 소리 볼륨
  flash: 0.08,                            // 흰색 번쩍
  noiseFade: 0.3,                         // 노이즈 걷힘
  ambientNoise: 0.08,                     // 계속 깔리는 옅은 노이즈
  heartbeat: 0.6,                         // 심장 박동 주기
  heartbeatScale: 1.04,                   // 박동 크기
  titleBlinks: 3,                         // 헤더 "BUY MORE!" 깜빡임 횟수
  titleBlink: 0.12,                       // 깜빡임 한 번 (켜짐/꺼짐 각각)
  restore: 0.3,                           // 돌아가기 때 조명 원복
};

// BUY MORE! 화면의 "지금 구매하기" 버튼
const BUY_BTN = {
  bottom: 24,             // TV 화면 아래 끝에서 버튼 아래 끝까지 (화면 px)
  delay: 1.0,             // BUY MORE! 화면이 뜨고 등장까지
  enterY: 16,             // 아래에서 올라오는 거리
  enter: 0.4,             // 등장 시간
  float: -8,              // 둥둥: translateY 0 → -8px → 0
  floatPeriod: 2.4,       // 둥둥 주기
  shadowLow: '0 12px 32px rgba(0, 0, 0, 0.55)',  // 아래일 때 그림자
  shadowHigh: '0 20px 40px rgba(0, 0, 0, 0.35)', // 위일 때 그림자
  idle: 4,                // 이 시간 동안 클릭 없으면 통통
  bounce: -16,            // 통통 높이
  bounceTime: 0.5,        // 통통 시간
  pressScale: 0.94,       // 눌림
  press: 0.2,             // 눌렸다 사라지는 시간
};

// 잠식 영상 → 엔딩 (BUY MORE? → 처음으로)
const CORRUPT_VIDEO = 'assets/ad3.mp4';
const ENDING = {
  flinch: { scale: 0.97, duration: 0.2 },  // 탭 순간 화면 움찔
  glitch: 0.15,                            // 잠식 시작 글리치
  glitchFx: { bands: [6, 10], strength: 1 },
  glowColors: [                            // 재생 중 방 빛: 형광 핑크 ↔ 초록
    'rgba(255, 61, 242, 0.45)',
    'rgba(157, 255, 58, 0.4)',
  ],
  glowPeriod: 2,                           // 핑크 ↔ 초록 주기
  burstAt: 8.15,                           // 영상 안에서 터지는 순간(초)
  burstFlash: 0.1,                         // 하얗게 번쩍
  burstColor: 'rgba(255, 255, 255, 0.7)',
  burstGlow: 0.1,                          // 터진 뒤 방 빛 opacity
  // 영상 끝 → BUY MORE?: 마지막 프레임 위 VHS 글리치 k 0 → 1 (무너짐) → 최대치 유지 → 탁!
  endGlitch: {
    rise: 1.0,              // k 0 → 1
    ease: 'power2.in',
    hold: 0.2,              // k = 1 유지
    lineMul: 2,             // 유지 구간 흰 트래킹 선 2배
    sound: { freq: 1500, volume: 0.2 }, // 지지직 0 → 0.2
  },
  lightsOn: 0.05,                          // "탁!" 방 조명 원복 시간
  questionGlow: 'rgba(255, 170, 220, 0.3)',// BUY MORE? 파스텔 핑크 (살짝 낮춤)
  questionFlash: { peak: 0.8, in: 0.08, out: 0.25 }, // "탁" 흰 번쩍 0 → 0.8 → 0
  questionBeat: 0.8,                       // BUY MORE? 박동 주기
  questionScale: 1.03,
  questionTitle: 'BUY MORE?',
  title: 'BUY MORE!',
  resetFade: 0.3,                          // 처음으로 돌아갈 때 화면·빛 꺼짐
};

// TV 빛 (화면 테두리 글로우 + 방에 번지는 빛)
const GLOW = {
  colors: {
    ad: 'rgba(255, 190, 120, 0.35)',      // 광고 재생 중: 따뜻한 주황
    buymore: 'rgba(255, 140, 60, 0.45)',  // BUY MORE!
  },
  roomSize: 3.2,          // #room-glow 지름 = TV 화면 크기 × 3.2
  roomOpacity: 0.6,       // 켜졌을 때 방 빛
  shelfWidth: 1.4,        // #shelf-glow 폭 = TV 본체 폭 × 1.4
  shelfHeight: 120,       // #shelf-glow 높이 (이미지 픽셀)
  shelfOffsetY: 24,       // TV 본체 아래 끝에서 반사광 중심까지 (이미지 픽셀)
  shelfOpacity: 0.5,
  flicker: 0.06,          // 깜빡임 폭 (±opacity)
  flickerGap: [0.08, 0.2],// 깜빡임 간격 (초, 랜덤)
  flash: 1.5,             // 켜지는 순간 번쩍 (평소 밝기 대비 배수)
  flashIn: 0.06,
  flashOut: 0.4,
};

// 효과음 (Web Audio)
const SOUND = {
  click: { freq: 1800, duration: 0.03, volume: 0.2 },  // 다이얼 "딸깍" (사각파)
  static: { volume: 0.15, freq: 2400, q: 0.8 },        // 지지직 (화이트노이즈 + 밴드패스)
  thud: { freq: 80, duration: 0.06, volume: 0.3 },     // 정전 "툭" (사인파)
  chime: { freqs: [1320, 1760], duration: 0.08, volume: 0.2 }, // 결제음 "딸랑"
  switch: { duration: 0.025, freq: 1800, volume: 0.5 },        // 불 켜는 "탁"
};

const EASE = 'power3.inOut';

// ---------------------------------------------------------
// 환경 / DOM
// ---------------------------------------------------------

// 터치 기기 여부 (호버 불가 = 커스텀 커서·마우스 패럴랙스 없음)
const IS_TOUCH = window.matchMedia('(hover: none)').matches;

const $ = (sel) => document.querySelector(sel);
const body = document.body;
const viewport = $('#viewport');
const stage = $('#stage');
const imgs = { pc: $('#room-pc'), mobile: $('#room-mobile') };
const tvGlass = $('#tv-glass');
const tvGlare = $('#tv-glare');
const tvScreen = $('#tv-screen');
const adVideo = $('#ad');
const fx = $('#fx');
const fxCtx = fx.getContext('2d');
const crtOverlay = tvScreen.querySelector('.crt-overlay');
const tvBeam = $('#tv-beam');
const tvFlash = $('#tv-flash');
const buyWrap = $('#buy-wrap');
const buyBtn = $('#buy-btn');
const buymore = $('#buymore');
const ad3 = $('#ad3');
const buymoreQ = $('#buymore-q');
const roomGlow = $('#room-glow');
const shelfGlow = $('#shelf-glow');
const headerTitle = $('#header-title');
const root = document.documentElement;
const dialKnob = $('#dial-knob');
const dialRing = $('#dial-ring');
const ringPulse = dialRing.querySelector('.ring-pulse');
const dialLabel = $('#dial-label');
const cursor = $('#cursor');
const noiseCanvas = $('#glitch-noise');
const bandsEl = $('#glitch-bands');
const btnBack = $('#btn-back');
const btnMute = $('#btn-mute');
const loader = $('#loader');

// ---------------------------------------------------------
// 상태
// ---------------------------------------------------------

let sceneKey = null;          // 'pc' | 'mobile'
let scene = null;             // SCENES[sceneKey]
let state = 'overview';       // overview | zooming | zoomed | returning
// TV 단계:
//   off(꺼짐) → starting(켜지는 중) → playing(광고) → ending(끝 지지직·꺼짐)
//   → blackout(정전·정적) → autoOn(저절로 켜짐) → buymore(대기)
//   → corrupting(잠식 영상) → corruptEnd(지지직) → question(BUY MORE? 대기)
//   stopping: 처음으로 돌아가는 중
let power = 'off';
// 입력(화면 바깥 탭 포함)을 무시하는 단계 — BACK/ESC 는 예외
const LOCKED = ['blackout', 'autoOn', 'corrupting', 'corruptEnd', 'stopping'];
let viewW = 0;
let viewH = 0;

// 카메라 기준값 (패럴랙스 제외): 화면좌표 = t + 이미지좌표 * s
const cam = { s: 1, tx: 0, ty: 0 };
// 실제로 적용된 값 (패럴랙스 포함) — 클릭/호버 판정용
const applied = { s: 1, tx: 0, ty: 0 };
// 패럴랙스: 현재값(x,y), 목표값(tx,ty), 가중치(w: 진입 1 / 확대 0)
const par = { x: 0, y: 0, tx: 0, ty: 0, w: 1 };

let motionMode = IS_TOUCH ? 'sway' : 'mouse'; // mouse | gyro | sway
let gyroBase = null;          // 자이로 기준 앞뒤 기울기
let camTween = null;
let parTween = null;
let glitchActive = false;     // 줌인 순간 전체 화면 글리치
const mouse = { x: -999, y: -999, inside: false };

// 구매 버튼 (visible: 위치 갱신 여부)
const buy = { visible: false, float: null, idle: null };

// 켜기 유도
const hint = { delay: null, idle: null, pulse: null, visible: false };

// TV 화면 노이즈 (#fx)
const fxState = { active: false, strength: 1, bands: [] };
let fxLow = { w: 0, h: 0 };   // 스노우 노이즈용 저해상도 크기

// VHS 글리치 상태
const vhs = {
  active: false, source: null, k: 0, d: 1, tween: null,
  bands: [], bandAt: -1, lines: [], lineBase: 3, lineMul: 1, last: 0, bright: 1,
  runs: 0, // 실행 횟수 (확인용)
};
// VHS 작업용 캔버스: 원본 프레임 + R/G/B 채널 + 노이즈
const vhsBase = document.createElement('canvas');
const vhsCh = [0, 1, 2].map(() => document.createElement('canvas'));
const vhsNoise = document.createElement('canvas');

// 재생 관련
let powerTl = null;           // 현재 진행 중인 TV 타임라인
let heartbeatTween = null;    // BUY MORE! 박동
// TV 빛 세기 k (0 꺼짐 ~ 1 평소, 번쩍일 땐 1 초과) + 깜빡임
const glow = { k: 0, jitter: 0, next: 0, last: -1 };
let titleTl = null;           // 헤더 "BUY MORE!" 깜빡임
let qBeatTween = null;        // BUY MORE? 박동
let glowColorTween = null;    // 잠식 중 핑크 ↔ 초록 빛
let activeVideo = null;       // 지금 소리 나는 영상 (음소거 토글 대상)
let burstDone = false;        // 잠식 영상 8.15초 번쩍 처리 여부
let ad3Loaded = false;
let audioCtx = null;
let staticSound = null;       // 재생 중인 지지직 소리 (즉시 정지용)
let adGlitchDone = false;     // 광고 6초 글리치 실행 여부 (한 번만)

// ---------------------------------------------------------
// 유틸
// ---------------------------------------------------------

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const px = (v) => `${v}px`;

function measure() {
  viewW = viewport.clientWidth;
  viewH = viewport.clientHeight;
}

// 이미지 바깥이 보이지 않도록 위치를 제한 (m: 패럴랙스용 여유)
function clampPos(tx, ty, s, m = 0) {
  return {
    tx: clamp(tx, viewW - scene.w * s + m, -m),
    ty: clamp(ty, viewH - scene.h * s + m, -m),
  };
}

// 화면 좌표 → 이미지 좌표
function toImage(x, y) {
  return { x: (x - applied.tx) / applied.s, y: (y - applied.ty) / applied.s };
}

function inRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

// 다이얼 중심 (이미지 픽셀)
function dialCenter() {
  const d = scene.dial;
  return { x: d.x + d.size / 2, y: d.y + d.size / 2 };
}

// 다이얼 누르는 영역 (중심 기준 원형)
function inDial(p) {
  const c = dialCenter();
  return Math.hypot(p.x - c.x, p.y - c.y) <= TV.hitSize / 2;
}

function isMuted() {
  return btnMute.classList.contains('is-muted');
}

// ---------------------------------------------------------
// 구도 계산
// ---------------------------------------------------------

function compose(mode) {
  const { w: W, h: H, tv, screen } = scene;
  const portrait = sceneKey === 'mobile';

  // 진입 상태는 패럴랙스로 움직일 여유를 남겨둠
  const m = mode === 'overview' ? (IS_TOUCH ? PARALLAX.gyro : PARALLAX.mouse) : 0;
  // 어떤 경우에도 화면을 꽉 채우는 최소 배율 (cover)
  const minS = Math.max((viewW + m * 2) / W, (viewH + m * 2) / H);

  let s, cx, cy, anchorY;

  if (mode === 'overview') {
    cx = tv.x + tv.w / 2;
    cy = tv.y + tv.h / 2;
    if (portrait) {
      // 모바일: TV 본체 폭 72%, 중심은 세로 46%
      s = (viewW * COMPOSE.mobileOverviewTvWidth) / tv.w;
      anchorY = viewH * COMPOSE.mobileOverviewTvCenterY;
    } else {
      // PC: 화면 꽉 채움, TV 가로 중앙 근처
      s = minS;
      anchorY = viewH / 2;
    }
  } else if (portrait) {
    // 모바일 확대: TV 본체 폭 96%, TV 본체 중심을 화면 정중앙에
    cx = tv.x + tv.w / 2;
    cy = tv.y + tv.h / 2;
    s = (viewW * COMPOSE.mobileZoomTvWidth) / tv.w;
    anchorY = viewH / 2;
  } else {
    // PC 확대: TV 화면 중심을 정중앙에, 화면 높이 72%
    cx = screen.x + screen.w / 2;
    cy = screen.y + screen.h / 2;
    s = (viewH * COMPOSE.pcZoomScreenHeight) / screen.h;
    anchorY = viewH / 2;
  }

  s = Math.max(s, minS);
  const pos = clampPos(viewW / 2 - cx * s, anchorY - cy * s, s, m);
  return { s, tx: pos.tx, ty: pos.ty };
}

// 현재 상태에 맞는 구도로 즉시 맞춤
function snapCamera() {
  const mode = state === 'zoomed' || state === 'zooming' ? 'zoomed' : 'overview';
  Object.assign(cam, compose(mode));
}

// 카메라 이동 애니메이션
// 배율은 로그 보간, 화면 중심이 가리키는 이미지 지점은 선형 보간 → 자연스러운 줌
function animateCamera(to, duration, onDone) {
  const from = { ...cam };
  const vw = viewW;
  const vh = viewH;
  const c0 = { x: (vw / 2 - from.tx) / from.s, y: (vh / 2 - from.ty) / from.s };
  const c1 = { x: (vw / 2 - to.tx) / to.s, y: (vh / 2 - to.ty) / to.s };
  const p = { t: 0 };

  camTween = gsap.to(p, {
    t: 1,
    duration,
    ease: EASE,
    onUpdate() {
      const t = p.t;
      const s = from.s * Math.pow(to.s / from.s, t);
      cam.s = s;
      cam.tx = vw / 2 - (c0.x + (c1.x - c0.x) * t) * s;
      cam.ty = vh / 2 - (c0.y + (c1.y - c0.y) * t) * s;
    },
    onComplete() {
      Object.assign(cam, to);
      camTween = null;
      onDone();
    },
  });
}

// ---------------------------------------------------------
// 장면(이미지) 전환: 가로 → PC 이미지 / 세로 → 모바일 이미지
// ---------------------------------------------------------

function setScene(key) {
  sceneKey = key;
  scene = SCENES[key];

  Object.entries(imgs).forEach(([k, img]) => {
    img.classList.toggle('is-active', k === key);
  });
  const img = imgs[key];
  if (!img.getAttribute('src')) img.src = scene.src;
  img.style.width = px(scene.w);
  img.style.height = px(scene.h);

  stage.style.width = px(scene.w);
  stage.style.height = px(scene.h);

  // TV 유리 화면을 같은 좌표에 배치
  const r = scene.screen;
  Object.assign(tvGlass.style, {
    left: px(r.x),
    top: px(r.y),
    width: px(r.w),
    height: px(r.h),
    borderRadius: TV.screenRadius,
  });

  // 방에 번지는 빛: TV 화면 중심 기준 원형
  const glowD = Math.max(r.w, r.h) * GLOW.roomSize;
  Object.assign(roomGlow.style, {
    left: px(r.x + r.w / 2 - glowD / 2),
    top: px(r.y + r.h / 2 - glowD / 2),
    width: px(glowD),
    height: px(glowD),
  });

  // TV장 윗면 반사광: TV 본체 바로 아래 가로로 긴 타원
  const tv = scene.tv;
  const shelfW = tv.w * GLOW.shelfWidth;
  Object.assign(shelfGlow.style, {
    left: px(tv.x + tv.w / 2 - shelfW / 2),
    top: px(tv.y + tv.h + GLOW.shelfOffsetY - GLOW.shelfHeight / 2),
    width: px(shelfW),
    height: px(GLOW.shelfHeight),
  });

  // 노이즈 캔버스: 1/4 해상도 (거친 스노우 느낌 + 가벼움)
  fxLow = { w: Math.ceil(r.w / 4), h: Math.ceil(r.h / 4) };
  if (!vhs.active) {
    fx.width = fxLow.w;
    fx.height = fxLow.h;
  }

  // 다이얼 손잡이
  const d = scene.dial;
  Object.assign(dialKnob.style, {
    left: px(d.x),
    top: px(d.y),
    width: px(d.size),
    height: px(d.size),
  });

  // 빛 링: 다이얼 중심 기준
  const c = dialCenter();
  Object.assign(dialRing.style, {
    left: px(c.x - TV.ringSize / 2),
    top: px(c.y - TV.ringSize / 2),
    width: px(TV.ringSize),
    height: px(TV.ringSize),
  });
}

function sceneKeyForView() {
  return viewW / viewH < 1 ? 'mobile' : 'pc';
}

// 배율에 따라 화면 px 기준으로 보여야 하는 것들 (링 선·글로우, 스캔라인)
function updateScaleStyles() {
  const k = 1 / (applied.s || 1); // 화면 1px = 이미지 k px
  ringPulse.style.borderColor = TV.ringColor;
  ringPulse.style.borderWidth = px(TV.ringBorder * k);
  ringPulse.style.boxShadow =
    `0 0 ${16 * k}px ${4 * k}px ${TV.ringGlow},` +
    `inset 0 0 ${12 * k}px rgba(255, 200, 140, 0.4)`;
  crtOverlay.style.setProperty('--px', px(k));
}

// ---------------------------------------------------------
// 상태 클래스
// ---------------------------------------------------------

function setState(next) {
  body.classList.remove(`state-${state}`);
  state = next;
  body.classList.add(`state-${state}`);
}

// ---------------------------------------------------------
// 확대 / 돌아가기
// ---------------------------------------------------------

function zoomIn() {
  if (state !== 'overview') return; // 애니메이션 중 중복 클릭 방지
  setState('zooming');
  resetTv(); // 다시 확대하면 항상 꺼진 상태로 시작
  cursor.classList.remove('is-hover');
  tvGlare.classList.remove('is-bright');

  const duration = IS_TOUCH ? DURATION.zoomMobile : DURATION.zoomPc;
  glitch();

  // 패럴랙스는 서서히 0으로
  parTween = gsap.to(par, { w: 0, duration, ease: EASE });
  animateCamera(compose('zoomed'), duration, () => {
    setState('zoomed');
    body.classList.add('ui-zoomed');
    updateScaleStyles();
    startHint();
  });
}

// BACK / ESC / TV 바깥 / BUY MORE? 탭: 어느 단계든 처음으로
// 영상·소리·연출 즉시 정지 → 방 조명·헤더 원복 → 1초 줌아웃 → 꺼진 상태로 리셋
function goBack() {
  if (state !== 'zoomed' || power === 'stopping') return;
  stopHint();

  stopSequence();
  stopFx();
  power = 'stopping';
  restoreRoom(AFTER.restore);
  restoreTitle();

  // 화면과 방 빛은 줌아웃과 함께 서서히 꺼짐
  gsap.to(tvScreen, { autoAlpha: 0, duration: ENDING.resetFade, overwrite: true });
  gsap.to(glow, { k: 0, duration: ENDING.resetFade, overwrite: true });

  zoomOut(resetTv);
}

function zoomOut(onDone) {
  if (state !== 'zoomed') return;
  setState('returning');
  body.classList.remove('ui-zoomed');
  cursor.classList.remove('is-dial');

  parTween = gsap.to(par, { w: 1, duration: DURATION.back, ease: EASE });
  animateCamera(compose('overview'), DURATION.back, () => {
    setState('overview');
    if (onDone) onDone();
  });
}

// ---------------------------------------------------------
// 켜기 유도: 다이얼 빛 링 + "TURN ON" 라벨
// ---------------------------------------------------------

function startHint(delay = TV.time.hintDelay) {
  stopHint(0);
  if (state !== 'zoomed' || power !== 'off') return;

  hint.delay = gsap.delayedCall(delay, () => {
    hint.delay = null;
    if (state !== 'zoomed' || power !== 'off') return; // 그 사이 켜졌으면 띄우지 않음
    hint.visible = true;
    updateScaleStyles();
    gsap.to([dialRing, dialLabel], { autoAlpha: 1, duration: TV.time.hintFade, overwrite: true });

    // 숨쉬기: scale 0.9 ↔ 1.1, opacity 0.4 ↔ 1
    hint.pulse = gsap.fromTo(
      ringPulse,
      { scale: TV.ringScale[0], opacity: TV.ringOpacity[0] },
      {
        scale: TV.ringScale[1],
        opacity: TV.ringOpacity[1],
        duration: TV.time.ringPeriod / 2,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      },
    );

    // 반응 없으면 유도 강화: 주기 빨라지고 라벨 깜빡임
    hint.idle = gsap.delayedCall(TV.time.hintIdle, () => {
      hint.pulse.timeScale(TV.time.ringPeriod / TV.time.ringPeriodFast);
      dialLabel.classList.add('is-urgent');
    });
  });
}

// 유도 숨김
function stopHint(fade = TV.time.ringOut) {
  if (hint.delay) hint.delay.kill();
  if (hint.idle) hint.idle.kill();
  hint.delay = hint.idle = null;
  hint.visible = false;
  dialLabel.classList.remove('is-urgent');
  const pulse = hint.pulse;
  hint.pulse = null;
  // overwrite: 나타나는 중이던 트윈을 끊어야 링이 남지 않음
  gsap.to([dialRing, dialLabel], {
    autoAlpha: 0,
    duration: fade,
    overwrite: true,
    onComplete: () => { if (pulse) pulse.kill(); },
  });
}

// ---------------------------------------------------------
// 소리 (Web Audio 효과음) — 음소거 토글이 모두에 적용
// ---------------------------------------------------------

// 사용자 클릭 안에서 생성/resume (모바일 자동재생 제한)
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
  }
  // iOS 는 'suspended' 외에 'interrupted' 상태도 있음 → running 이 아니면 깨움
  if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
}

// 무음 WAV (0.05초) — iOS 무음 스위치 우회용
function makeSilentWav() {
  const rate = 8000;
  const len = 400;
  const buf = new ArrayBuffer(44 + len);
  const dv = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + len, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
  str(36, 'data'); dv.setUint32(40, len, true);
  for (let i = 0; i < len; i++) dv.setUint8(44 + i, 128); // 8bit 무음 = 128
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

// 첫 탭에서 오디오 잠금 해제
// - iOS 는 무음(진동) 모드면 Web Audio 효과음이 안 남
//   → 오디오 세션을 'playback' 으로 바꾸거나(사파리 16.4+), 무음 <audio> 를 한 번 재생해 우회
// - AudioContext 도 첫 탭 안에서 만들고 무음 버퍼를 한 번 재생해 확실히 깨움
let audioUnlocked = false;
function unlockAudio() {
  ensureAudio();
  if (audioUnlocked || !audioCtx) return;
  audioUnlocked = true;

  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 미지원 */ }

  const el = document.createElement('audio');
  el.setAttribute('playsinline', '');
  el.src = makeSilentWav();
  const p = el.play();
  if (p && p.catch) p.catch(() => {});

  const src = audioCtx.createBufferSource();
  src.buffer = audioCtx.createBuffer(1, 1, 22050);
  src.connect(audioCtx.destination);
  src.start(0);
}

// 다른 앱 갔다 오면 다시 깨움
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && audioCtx && audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
});

function canPlaySfx() {
  return audioCtx && !isMuted();
}

// "딸깍": 짧은 사각파
function playClick() {
  if (!canPlaySfx()) return;
  const { freq, duration, volume } = SOUND.click;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

// 정전 "툭": 낮은 사인파
function playThud() {
  if (!canPlaySfx()) return;
  const { freq, duration, volume } = SOUND.thud;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

// 결제음 "딸랑": 사인파 1320Hz → 1760Hz
function playChime() {
  if (!canPlaySfx()) return;
  const { freqs, duration, volume } = SOUND.chime;
  const t0 = audioCtx.currentTime;
  freqs.forEach((f, i) => {
    const t = t0 + i * duration;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + duration);
  });
}

// 스위치 "탁": 아주 짧은 고음 노이즈
function playSwitch() {
  if (!canPlaySfx()) return;
  const { duration, freq, volume } = SOUND.switch;
  const t = audioCtx.currentTime;
  const len = Math.ceil(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  src.buffer = buffer;
  filter.type = 'highpass';
  filter.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  src.connect(filter).connect(gain).connect(audioCtx.destination);
  src.start(t);
}

// "지지직": 화이트노이즈 + 밴드패스 필터
function playStatic(duration, volume = SOUND.static.volume) {
  stopStatic();
  if (!canPlaySfx()) return;
  const { freq, q } = SOUND.static;
  const t = audioCtx.currentTime;
  const len = Math.ceil(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  const src = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.setValueAtTime(volume, t + duration * 0.7);
  gain.gain.linearRampToValueAtTime(0, t + duration);
  src.connect(filter).connect(gain).connect(audioCtx.destination);
  src.start(t);
  src.onended = () => { if (staticSound === src) staticSound = null; };
  staticSound = src;
}

// 지지직 (볼륨 from → to 로 선형 변화) — 밴드패스 주파수 지정
function playNoise(duration, freq, from, to) {
  stopStatic();
  if (!canPlaySfx()) return;
  const t = audioCtx.currentTime;
  const len = Math.ceil(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

  const src = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  src.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = SOUND.static.q;
  gain.gain.setValueAtTime(from, t);
  gain.gain.linearRampToValueAtTime(to, t + duration);
  src.connect(filter).connect(gain).connect(audioCtx.destination);
  src.start(t);
  src.onended = () => { if (staticSound === src) staticSound = null; };
  staticSound = src;
}

function stopStatic() {
  if (staticSound) {
    try { staticSound.stop(); } catch (e) { /* 이미 끝남 */ }
    staticSound = null;
  }
}

// ---------------------------------------------------------
// 광고 영상
// ---------------------------------------------------------

function stopAds() {
  if (activeVideo === adVideo) activeVideo = null;
  adVideo.onended = null;
  adVideo.onplaying = null;
  adVideo.ontimeupdate = null;
  adVideo.pause();
  adVideo.muted = true;
  gsap.killTweensOf(adVideo);
  adVideo.volume = 1;
  try { adVideo.currentTime = 0; } catch (e) { /* 아직 로드 전 */ }
  adVideo.classList.remove('is-front');
  adGlitchDone = false; // 나갔다 다시 들어오면 글리치도 다시
}

// 광고 재생 — 다이얼 클릭 이벤트 안에서 호출 (모바일 자동재생 제한)
// 끝나면 지지직 → 정전
function playAd() {
  const v = adVideo;
  activeVideo = v;
  adGlitchDone = false;
  v.muted = isMuted();
  v.currentTime = 0;

  v.onplaying = () => {
    v.onplaying = null;
    v.classList.add('is-front');
  };

  // 6초 지점: 광고 1 → 2 사이 VHS 글리치 (한 번만)
  v.ontimeupdate = () => {
    if (!adGlitchDone && power === 'playing' && !vhs.active && v.currentTime >= AD_GLITCH.at) {
      adGlitchDone = true;
      startVhs(v, { from: AD_GLITCH.k, to: AD_GLITCH.k, duration: AD_GLITCH.duration });
    }
  };

  v.onended = () => {
    v.onended = null;
    v.ontimeupdate = null;
    if (power === 'playing') endSequence(); // 지지직 → 꺼짐 → 정전
  };

  const p = v.play();
  if (p && p.catch) {
    p.catch(() => {
      // 소리 있는 재생이 막히면 음소거로라도 재생
      v.muted = true;
      v.play().catch(() => {});
    });
  }
}

// ---------------------------------------------------------
// VHS 트래킹 글리치 (#fx 캔버스에 영상/정지 화면을 매 프레임 그리며 왜곡)
// startVhs(소스, { from, to, duration, ease, hold, holdLineMul, onDone })
//   소스: <video> 또는 <canvas>(정지 화면)
//   강도 k: from → to (duration, ease) → hold 동안 유지 → onDone (없으면 캔버스 숨김)
// 캔버스는 불투명하게 덮으므로 그동안 아래 <video> 는 보이지 않음
// ---------------------------------------------------------

function startVhs(source, { from, to, duration, ease = 'none', hold = 0, holdLineMul = 1, onDone = null }) {
  stopVhs();
  fxState.active = false;

  // 캔버스 = #tv-screen 표시 크기 × dpr(최대 2)
  const d = Math.min(window.devicePixelRatio || 1, VHS.maxDpr);
  const r = scene.screen;
  const W = Math.max(1, Math.round(r.w * applied.s * d));
  const H = Math.max(1, Math.round(r.h * applied.s * d));
  fx.width = W;
  fx.height = H;
  [vhsBase, ...vhsCh].forEach((c) => { c.width = W; c.height = H; });
  vhsNoise.width = VHS.noiseSize[0];
  vhsNoise.height = VHS.noiseSize[1];

  vhs.active = true;
  vhs.runs++;
  vhs.source = source;
  vhs.d = d;
  vhs.k = from;
  vhs.bandAt = -1;
  vhs.lineMul = 1;
  vhs.lineBase = randInt(VHS.lines[0], VHS.lines[1]);
  vhs.last = performance.now();
  vhs.lines = [];
  resetVhsLines();

  gsap.killTweensOf(fx);
  gsap.set(fx, { opacity: 1 });

  const tl = gsap.timeline();
  vhs.tween = tl;
  tl.fromTo(vhs, { k: from }, { k: to, duration, ease });
  if (hold > 0) {
    tl.call(() => { vhs.lineMul = holdLineMul; resetVhsLines(); })
      .to({}, { duration: hold });
  }
  tl.call(() => { if (onDone) onDone(); else stopVhs(); });
}

function stopVhs() {
  if (vhs.tween) vhs.tween.kill();
  vhs.tween = null;
  if (!vhs.active) return;
  vhs.active = false;
  vhs.source = null;
  fx.style.filter = '';
  gsap.set(fx, { opacity: 0 });
  // 스노우 노이즈용 저해상도로 복귀
  fx.width = fxLow.w;
  fx.height = fxLow.h;
}

// 흰 트래킹 선 개수 맞추기 (평소 3~6개, 유지 구간엔 2배)
function resetVhsLines() {
  const n = vhs.lineBase * vhs.lineMul;
  while (vhs.lines.length < n) vhs.lines.push(newVhsLine(true));
  vhs.lines.length = n;
}

function newVhsLine(anywhere) {
  const H = fx.height;
  const d = vhs.d;
  const th = randInt(VHS.lineThick[0], VHS.lineThick[1]) * d;
  return {
    y: anywhere ? Math.random() * H : -th,
    th,
    alpha: VHS.lineAlpha[0] + Math.random() * (VHS.lineAlpha[1] - VHS.lineAlpha[0]),
    speed: H * VHS.lineSpeed * (0.6 + Math.random() * 0.8),
  };
}

// 화면을 8~48px 띠로 나눠 띠마다 좌우 이동량(-1 ~ 1) 뽑기 + 밝기 깜빡임
function pickVhsBands() {
  const H = fx.height;
  const d = vhs.d;
  const bands = [];
  let y = 0;
  while (y < H) {
    const h = Math.min(randInt(VHS.bandHeight[0], VHS.bandHeight[1]) * d, H - y);
    bands.push({ y, h, u: Math.random() * 2 - 1 });
    y += h;
  }
  vhs.bands = bands;
  const [b0, b1] = VHS.bright;
  vhs.bright = b0 + Math.random() * (b1 - b0);
}

// 매 프레임
function drawVhs(now) {
  const W = fx.width;
  const H = fx.height;
  const d = vhs.d;
  const k = clamp(vhs.k, 0, 1);
  const dt = Math.min((now - vhs.last) / 1000, 0.1);
  vhs.last = now;

  if (vhs.bandAt < 0 || now - vhs.bandAt >= VHS.bandEvery * 1000) {
    vhs.bandAt = now;
    pickVhsBands();
  }

  fxCtx.globalCompositeOperation = 'source-over';
  fxCtx.globalAlpha = 1;
  fxCtx.fillStyle = '#000';
  fxCtx.fillRect(0, 0, W, H);

  // 1) 원본 프레임 (object-fit: cover 로 잘라서)
  const src = vhs.source;
  const sw = src.videoWidth || src.width;
  const sh = src.videoHeight || src.height;
  const ready = sw && sh && (!(src instanceof HTMLVideoElement) || src.readyState >= 2);
  if (ready) {
    const sc = Math.max(W / sw, H / sh);
    const cw = W / sc;
    const ch = H / sc;
    const bctx = vhsBase.getContext('2d');
    bctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, W, H);

    // 2) R/G/B 채널 분리 (multiply 로 한 채널만 남김)
    ['#f00', '#0f0', '#00f'].forEach((color, i) => {
      const c = vhsCh[i].getContext('2d');
      c.globalCompositeOperation = 'source-over';
      c.drawImage(vhsBase, 0, 0);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = color;
      c.fillRect(0, 0, W, H);
    });

    // 3) 띠마다 좌우로 찢고, 빨강은 왼쪽 · 파랑은 오른쪽으로 어긋나게 'lighter' 합성
    const rgb = VHS.rgbShift * k * d;
    const offs = [-rgb, 0, rgb];
    fxCtx.globalCompositeOperation = 'lighter';
    for (const b of vhs.bands) {
      const shift = b.u * VHS.bandShift * k * d;
      for (let i = 0; i < 3; i++) {
        fxCtx.drawImage(vhsCh[i], 0, b.y, W, b.h, shift + offs[i], b.y, W, b.h);
      }
    }
    fxCtx.globalCompositeOperation = 'source-over';
  }

  // 4) 흰 트래킹 선: 위에서 아래로 빠르게 흐름
  fxCtx.fillStyle = '#fff';
  for (let i = 0; i < vhs.lines.length; i++) {
    const l = vhs.lines[i];
    l.y += l.speed * dt;
    if (l.y > H) vhs.lines[i] = newVhsLine(false);
    fxCtx.globalAlpha = l.alpha * k;
    fxCtx.fillRect(0, l.y, W, l.th);
  }

  // 5) 흑백 노이즈 (opacity 0.35k)
  if (k > 0.01) {
    const nctx = vhsNoise.getContext('2d');
    const img = nctx.createImageData(vhsNoise.width, vhsNoise.height);
    const p = img.data;
    for (let i = 0; i < p.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      p[i] = p[i + 1] = p[i + 2] = v;
      p[i + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
    fxCtx.imageSmoothingEnabled = false;
    fxCtx.globalAlpha = VHS.noise * k;
    fxCtx.drawImage(vhsNoise, 0, 0, W, H);
    fxCtx.imageSmoothingEnabled = true;
  }
  fxCtx.globalAlpha = 1;

  // 6) 색 바램 + 밝기 깜빡임 (CSS filter 로 가볍게)
  const bright = 1 + (vhs.bright - 1) * k;
  fx.style.filter = `saturate(${(1 - VHS.saturate * k).toFixed(3)}) brightness(${bright.toFixed(3)})`;
}

// 영상의 현재(마지막) 프레임을 정지 화면 캔버스로 복사
function snapshotVideo(v) {
  const c = document.createElement('canvas');
  c.width = v.videoWidth || 2;
  c.height = v.videoHeight || 2;
  try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch (e) { /* 프레임 없음 → 검은 화면 */ }
  return c;
}

// ---------------------------------------------------------
// TV 화면 노이즈 (#fx): 흑백 스노우 + 가로 띠 밀림
// ---------------------------------------------------------

function startFx(cfg) {
  stopVhs();
  fxState.active = true;
  fxState.strength = cfg.strength;
  fxState.bandCount = cfg.bands;
  gsap.killTweensOf(fx);
  gsap.set(fx, { opacity: 1 });
}

function stopFx() {
  stopVhs();
  fxState.active = false;
  gsap.killTweensOf(fx);
  gsap.set(fx, { opacity: 0 });
}

// 노이즈가 걷힘
function fadeFx(duration) {
  gsap.to(fx, {
    opacity: 0,
    duration,
    ease: 'power1.in',
    onComplete: () => { fxState.active = false; },
  });
}

// 매 프레임 랜덤 스노우
function drawFx() {
  const { width: w, height: h } = fx;
  const img = fxCtx.createImageData(w, h);
  const p = img.data;
  const k = fxState.strength;
  for (let i = 0; i < p.length; i += 4) {
    const v = (Math.random() * 255 * k) | 0;
    p[i] = p[i + 1] = p[i + 2] = v;
    p[i + 3] = 255;
  }
  fxCtx.putImageData(img, 0, 0);

  // 가로 띠: 밝게 번진 줄이 좌우로 밀린 모양
  const [minB, maxB] = fxState.bandCount;
  const n = randInt(minB, maxB);
  for (let b = 0; b < n; b++) {
    const bh = randInt(1, 6);
    const by = randInt(0, h - bh);
    const shift = randInt(-w / 8, w / 8);
    fxCtx.drawImage(fx, 0, by, w, bh, shift, by, w, bh);
    fxCtx.fillStyle = `rgba(255, 255, 255, ${0.12 + Math.random() * 0.24 * k})`;
    fxCtx.fillRect(0, by, w, bh);
  }
}

// ---------------------------------------------------------
// TV 켜기 → 광고 → 꺼짐
// ---------------------------------------------------------

// ---------------------------------------------------------
// TV 빛 (화면 글로우 색 + 방에 번지는 빛 세기)
// ---------------------------------------------------------

// 현재 화면 대표색
function setGlowColor(color) {
  stage.style.setProperty('--screen-glow', color);
}

// 켜지는 순간 번쩍이며 확 밝아짐 (타임라인 tl 의 at 지점)
function addGlowFlash(tl, at) {
  tl.to(glow, { k: GLOW.flash, duration: GLOW.flashIn, ease: 'power2.out', overwrite: true }, at)
    .to(glow, { k: 1, duration: GLOW.flashOut, ease: 'power1.out' }, at + GLOW.flashIn);
}

// 매 프레임: 불규칙 깜빡임 + opacity 반영 (값이 바뀔 때만 DOM 갱신)
function updateGlow(time) {
  const t = time / 1000;
  if (t >= glow.next) {
    glow.jitter = (Math.random() * 2 - 1) * GLOW.flicker;
    const [a, b] = GLOW.flickerGap;
    glow.next = t + a + Math.random() * (b - a);
  }
  if (glow.k <= 0 && glow.last === 0) return;
  const k = Math.max(glow.k, 0);
  const room = k > 0 ? clamp(k * (GLOW.roomOpacity + glow.jitter), 0, 1) : 0;
  const shelf = k > 0 ? clamp(k * (GLOW.shelfOpacity + glow.jitter), 0, 1) : 0;
  roomGlow.style.opacity = room.toFixed(3);
  shelfGlow.style.opacity = shelf.toFixed(3);
  glow.last = k > 0 ? 1 : 0;
}

// 즉시 처음 상태(꺼짐)로 되돌림
function resetTv() {
  stopSequence();
  power = 'off';
  body.classList.remove('tv-on');
  stopFx();
  restoreRoom(0);
  restoreTitle();
  gsap.set(dialKnob, { rotation: 0 });
  gsap.set(tvScreen, { autoAlpha: 0, scaleX: 1, scaleY: 1 });
  gsap.set(tvBeam, { autoAlpha: 0, scaleX: 1, scaleY: 1 });
  gsap.set(buymore, { autoAlpha: 0, scale: 1, scaleX: 1, x: 0, skewX: 0, clearProps: 'filter' });
  gsap.set(buymoreQ, { autoAlpha: 0, scale: 1 });
  gsap.killTweensOf(tvFlash);
  gsap.set(tvFlash, { autoAlpha: 0 });
  gsap.killTweensOf(glow);
  glow.k = 0;
  setGlowColor(GLOW.colors.ad);
}

function powerOn() {
  if (state !== 'zoomed' || power !== 'off') return; // 재생 중엔 무시
  power = 'playing';
  body.classList.add('tv-on');
  ensureAudio();

  const T = TV.time;
  const O = TV.on;

  // 링·라벨 사라짐 (예약된 유도도 바로 취소)
  stopHint(T.ringOut);

  // ※ 이 클릭 안에서 바로 광고 재생 (모바일 자동재생 제한), 소리 0 → 1 페이드인
  gsap.set(tvScreen, { autoAlpha: 1, scaleX: 1, scaleY: 1 });
  setGlowColor(GLOW.colors.ad);
  adVideo.volume = 0;
  playAd();
  gsap.to(adVideo, { volume: 1, duration: O.adFade, ease: 'none' });

  // VHS 트래킹이 엉킨 화면 → 1초 동안 또렷해짐 + 지지직 0.12 → 0
  startVhs(adVideo, { from: O.from, to: O.to, duration: O.duration, ease: O.ease });
  playNoise(O.sound.duration, O.sound.freq, O.sound.volume, 0);

  // 다이얼 0° → 90° + 딸깍, 방에 빛이 확 번짐
  const tl = gsap.timeline();
  powerTl = tl;
  tl.to(dialKnob, { rotation: TV.dialOnAngle, duration: T.dialTurn, ease: 'back.out(2)' }, 0)
    .call(playClick, null, 0);
  addGlowFlash(tl, 0);
}

// CRT 꺼짐 연출을 타임라인 tl 의 at 지점에 추가
// 가로줄로 납작 → 가운데 점 → 사라짐, 다이얼 원위치
function addCrtOff(tl, at) {
  const T = TV.time;
  tl.call(() => { stopStatic(); playClick(); }, null, at)
    .set(tvBeam, { autoAlpha: 0, scaleX: 1, scaleY: 1 }, at)
    // 납작해지며 하얗게
    .to(tvScreen, { scaleY: TV.beamScaleY, duration: T.offFlatten, ease: 'power2.in' }, at)
    .to(tvBeam, { autoAlpha: 1, duration: T.offFlatten, ease: 'power2.in' }, at)
    // 가운데 점으로 줄어듦
    .to(tvScreen, { scaleX: 0, duration: T.offShrink, ease: 'power2.in' }, at + T.offFlatten)
    .set(tvScreen, { autoAlpha: 0 }, at + T.offFlatten + T.offShrink)
    // 방에 번진 빛도 화면과 같이 꺼짐
    .to(glow, { k: 0, duration: T.offFlatten + T.offShrink, ease: 'power2.in', overwrite: true }, at)
    // 다이얼 90° → 0°
    .to(dialKnob, { rotation: 0, duration: T.dialTurn, ease: 'back.out(2)' }, at);
  return tl;
}

// 광고가 모두 끝나면:
// 강한 지지직 → CRT 꺼짐 → 0.5초 → 정전 "퐉"+"툭" → 1.2초 정적 → 저절로 켜짐
function endSequence() {
  power = 'ending';
  const N = TV.noise.end;
  const A = AFTER;
  const tl = gsap.timeline();
  powerTl = tl;

  // 강한 지지직
  tl.call(() => { startFx(N); playStatic(N.duration); }, null, 0);

  // CRT 꺼짐
  tl.call(stopAds, null, N.duration);
  addCrtOff(tl, N.duration);
  tl.call(() => {
    stopFx();
    gsap.set(tvScreen, { scaleX: 1, scaleY: 1 });
    gsap.set(tvBeam, { autoAlpha: 0 });
    power = 'blackout'; // 여기부터 입력 무시
  });

  // 정전: 0.5초 뒤 0.08초 만에 방이 어두워짐 + "툭"
  tl.addLabel('blackout', `+=${A.blackoutDelay}`)
    .call(playThud, null, 'blackout')
    .to(root, {
      '--room-bright': A.room.bright,
      '--room-sat': A.room.sat,
      duration: A.blackoutFade,
      ease: 'none',
    }, 'blackout')
    // 완전한 정적 뒤 저절로 켜짐
    .call(autoOn, null, `blackout+=${A.blackoutFade + A.silence}`);
}

// 저절로 켜짐: 짧고 강한 지지직 + 번쩍 → 노이즈가 걷히며 BUY MORE!
function autoOn() {
  power = 'autoOn';
  const A = AFTER;
  const tl = gsap.timeline();
  powerTl = tl;

  // 잠식 영상 미리 받아두기 (탭 후 끊김 없게)
  if (!ad3Loaded) {
    ad3Loaded = true;
    ad3.preload = 'auto';
    ad3.src = CORRUPT_VIDEO;
    ad3.load();
  }

  // 노이즈 아래에 BUY MORE! 를 미리 깔아둠
  gsap.set(tvScreen, { autoAlpha: 1, scaleX: 1, scaleY: 1 });
  gsap.set(buymore, { autoAlpha: 1, scale: 1, x: 0, skewX: 0, clearProps: 'filter' });
  setGlowColor(GLOW.colors.buymore);
  startFx(A.burst);
  playStatic(A.burst.duration, A.burstVolume);

  // 흰색 번쩍 + 어두운 방에 빛이 확 번짐
  addGlowFlash(tl, 0);
  tl.set(tvBeam, { autoAlpha: 1, scaleX: 1, scaleY: 1 }, 0)
    .to(tvBeam, { autoAlpha: 0, duration: A.flash, ease: 'power1.out' }, 0)
    // 노이즈가 걷히되 옅게 계속 깔림
    .to(fx, { opacity: A.ambientNoise, duration: A.noiseFade, ease: 'power1.in' }, A.burst.duration)
    .call(() => {
      power = 'buymore'; // 화면을 누르면 다음 단계
      startHeartbeat();
      blinkTitle();
    }, null, A.burst.duration)
    // 1초 뒤 "지금 구매하기" 버튼 등장
    .call(showBuyBtn, null, A.burst.duration + BUY_BTN.delay);
}

// BUY MORE! 박동: 0.6초 주기 scale 1 ↔ 1.04
function startHeartbeat() {
  if (heartbeatTween) heartbeatTween.kill();
  heartbeatTween = gsap.fromTo(
    buymore,
    { scale: 1 },
    {
      scale: AFTER.heartbeatScale,
      duration: AFTER.heartbeat / 2,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    },
  );
}

// 헤더 "BUY MORE!": 두세 번 깜빡이다가 숨김
function blinkTitle() {
  if (titleTl) titleTl.kill();
  const t = AFTER.titleBlink;
  titleTl = gsap.timeline();
  for (let i = 0; i < AFTER.titleBlinks; i++) {
    titleTl.set(headerTitle, { autoAlpha: 0 }, i * t * 2)
      .set(headerTitle, { autoAlpha: 1 }, i * t * 2 + t);
  }
  titleTl.set(headerTitle, { autoAlpha: 0 }, AFTER.titleBlinks * t * 2);
}

function restoreTitle() {
  if (titleTl) titleTl.kill();
  titleTl = null;
  headerTitle.textContent = ENDING.title;
  gsap.set(headerTitle, { autoAlpha: 1 });
}

// 방 조명 원복
function restoreRoom(duration = 0) {
  gsap.killTweensOf(root);
  gsap.to(root, { '--room-bright': 1, '--room-sat': 1, duration, ease: 'power1.out' });
}

// ---------------------------------------------------------
// 잠식: BUY MORE! 탭 → ad3 재생 → 지지직 → 탁! 불 켜짐 + BUY MORE?
// ---------------------------------------------------------

// BUY MORE! 탭 — 반드시 탭 이벤트 안에서 호출 (ad3.play() 자동재생 제한)
function corrupt() {
  if (power !== 'buymore') return;
  power = 'corrupting';
  const E = ENDING;
  ensureAudio();

  // ※ 탭 이벤트 안에서 바로 재생 (소리 켜서)
  burstDone = false;
  activeVideo = ad3;
  ad3.muted = isMuted();
  ad3.currentTime = 0;
  ad3.onended = corruptEnd;
  const p = ad3.play();
  if (p && p.catch) {
    p.catch(() => {
      // 소리 있는 재생이 막히면 음소거로라도 재생
      ad3.muted = true;
      ad3.play().catch(() => {});
    });
  }

  // "딸랑" + 헤더 숨김 + 박동 멈춤 + 구매 버튼 눌렸다 사라짐
  playChime();
  pressBuyBtn();
  if (heartbeatTween) heartbeatTween.kill();
  heartbeatTween = null;
  if (titleTl) titleTl.kill();
  gsap.set(headerTitle, { autoAlpha: 0 });

  const tl = gsap.timeline();
  powerTl = tl;

  // 화면 움찔
  tl.fromTo(tvScreen, { scale: E.flinch.scale }, { scale: 1, duration: E.flinch.duration, ease: 'back.out(3)' }, 0);

  // 0.15초 글리치: 띠 밀림 + 번쩍
  tl.call(() => { startFx(E.glitchFx); gsap.set(fx, { opacity: 0.48 }); }, null, 0)
    .set(tvBeam, { autoAlpha: 0.8, scaleX: 1, scaleY: 1 }, 0)
    .to(tvBeam, { autoAlpha: 0, duration: E.glitch, ease: 'power1.out' }, 0);
  for (let i = 0; i < 4; i++) {
    tl.set(buymore, { x: randInt(-6, 6) * 4, skewX: randInt(-8, 8) }, i * (E.glitch / 4));
  }

  // 글리치 끝: BUY MORE! 숨기고 영상 표시, 깔린 노이즈·소리 정지, 방 빛 핑크 ↔ 초록
  tl.call(() => {
    gsap.set(buymore, { autoAlpha: 0, x: 0, skewX: 0 });
    hideBuyBtn(); // 잠식 영상 시작 → 버튼 숨김
    ad3.classList.add('is-front');
    stopFx();
    stopStatic();
    startGlowCycle();
  }, null, E.glitch);
}

// ---------------------------------------------------------
// "지금 구매하기" 버튼
// ---------------------------------------------------------

// 등장: 아래에서 16px 올라오며 opacity 0 → 1, 이후 둥둥
function showBuyBtn() {
  if (power !== 'buymore') return;
  const B = BUY_BTN;
  hideBuyBtn();
  buy.visible = true;
  placeBuyBtn();
  gsap.set(buyWrap, { visibility: 'visible' });
  gsap.fromTo(buyBtn,
    { autoAlpha: 0, y: B.enterY, scale: 1, boxShadow: B.shadowLow },
    { autoAlpha: 1, y: 0, duration: B.enter, ease: 'power2.out', onComplete: startBuyFloat });
}

// 둥둥: 0 → -8px → 0 (위에선 그림자 넓고 옅게), 4초 클릭 없으면 통통
function startBuyFloat() {
  const B = BUY_BTN;
  if (buy.float) buy.float.kill();
  buy.float = gsap.timeline({ repeat: -1 })
    .to(buyBtn, { y: B.float, boxShadow: B.shadowHigh, duration: B.floatPeriod / 2, ease: 'sine.inOut' })
    .to(buyBtn, { y: 0, boxShadow: B.shadowLow, duration: B.floatPeriod / 2, ease: 'sine.inOut' });
  if (buy.idle) buy.idle.kill();
  buy.idle = gsap.delayedCall(B.idle, bounceBuyBtn);
}

// 통통: 위로 -16px 튀었다 내려옴 (0.5초) → 다시 둥둥
function bounceBuyBtn() {
  const B = BUY_BTN;
  if (!buy.visible || power !== 'buymore') return;
  if (buy.float) buy.float.kill();
  buy.float = gsap.timeline({ onComplete: startBuyFloat })
    .to(buyBtn, { y: B.bounce, boxShadow: B.shadowHigh, duration: B.bounceTime * 0.4, ease: 'power2.out' })
    .to(buyBtn, { y: 0, boxShadow: B.shadowLow, duration: B.bounceTime * 0.6, ease: 'bounce.out' });
}

// 클릭 순간: scale 0.94 로 눌렸다가 사라짐 (0.2초)
function pressBuyBtn() {
  if (!buy.visible) return;
  const B = BUY_BTN;
  if (buy.float) buy.float.kill();
  if (buy.idle) buy.idle.kill();
  buy.float = buy.idle = null;
  gsap.killTweensOf(buyBtn);
  gsap.timeline()
    .to(buyBtn, { scale: B.pressScale, duration: B.press / 2, ease: 'power2.out' })
    .to(buyBtn, { autoAlpha: 0, duration: B.press / 2, ease: 'power1.in' });
}

// 숨김 + 상태 초기화 (다음에 BUY MORE! 에 오면 처음부터 등장)
function hideBuyBtn() {
  if (buy.float) buy.float.kill();
  if (buy.idle) buy.idle.kill();
  buy.float = buy.idle = null;
  buy.visible = false;
  gsap.killTweensOf(buyBtn);
  gsap.set(buyBtn, { autoAlpha: 0, y: 0, scale: 1, boxShadow: BUY_BTN.shadowLow });
  gsap.set(buyWrap, { visibility: 'hidden' });
}

// TV 화면 하단 중앙(아래 끝에서 24px 위)으로 버튼 옮김 — 매 프레임
function placeBuyBtn() {
  const { s, tx, ty } = applied;
  const r = scene.screen;
  const x = tx + (r.x + r.w / 2) * s;
  const y = ty + (r.y + r.h) * s - BUY_BTN.bottom;
  buyWrap.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
}

// 잠식 중 방 빛: 형광 핑크 ↔ 초록
function startGlowCycle() {
  const [pink, green] = ENDING.glowColors;
  if (glowColorTween) glowColorTween.kill();
  setGlowColor(pink);
  glowColorTween = gsap.to(stage, {
    '--screen-glow': green,
    duration: ENDING.glowPeriod / 2,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: -1,
  });
}

// 영상 8.15초(터지는 순간): 화면·방 빛 0.1초 하얗게 번쩍 → 방 빛 아주 어둡게
function corruptBurst() {
  const E = ENDING;
  if (glowColorTween) glowColorTween.pause();
  setGlowColor(E.burstColor);

  const tl = gsap.timeline();
  powerTl = tl;
  tl.set(tvBeam, { autoAlpha: 1, scaleX: 1, scaleY: 1 }, 0)
    .to(tvBeam, { autoAlpha: 0, duration: E.burstFlash, ease: 'power1.in' }, 0)
    .set(glow, { k: GLOW.flash }, 0)
    .call(() => { if (glowColorTween) glowColorTween.resume(); }, null, E.burstFlash)
    .to(glow, { k: E.burstGlow / GLOW.roomOpacity, duration: E.burstFlash, ease: 'power2.out' }, E.burstFlash);
}

// 영상 끝: 마지막 프레임을 정지 화면으로 VHS 글리치 k 0 → 1 (무너짐) → 최대치 0.2초 → 탁!
function corruptEnd() {
  if (power !== 'corrupting') return;
  power = 'corruptEnd';
  ad3.onended = null;
  const G = ENDING.endGlitch;
  startVhs(snapshotVideo(ad3), {
    from: 0, to: 1, duration: G.rise, ease: G.ease,
    hold: G.hold, holdLineMul: G.lineMul,
    onDone: lightsOn, // 노이즈·소리 즉시 끊고 탁!
  });
  playNoise(G.rise + G.hold, G.sound.freq, 0, G.sound.volume);
}

// 탁! 한 번에: 노이즈·소리 끊김, 방 조명 원복, BUY MORE? 표시
function lightsOn() {
  const E = ENDING;
  power = 'question';

  stopFx();
  stopStatic();
  stopAd3();
  if (glowColorTween) glowColorTween.kill();
  glowColorTween = null;

  gsap.killTweensOf(root);
  gsap.to(root, { '--room-bright': 1, '--room-sat': 1, duration: E.lightsOn, ease: 'none' });
  playSwitch();

  setGlowColor(E.questionGlow);
  gsap.killTweensOf(glow);
  glow.k = 1;

  gsap.set(buymoreQ, { autoAlpha: 1, scale: 1 });

  // "탁": 화면 위 흰 오버레이 0 → 0.8 → 0
  const F = E.questionFlash;
  gsap.killTweensOf(tvFlash);
  gsap.timeline()
    .fromTo(tvFlash, { autoAlpha: 0 }, { autoAlpha: F.peak, duration: F.in, ease: 'power1.out' })
    .to(tvFlash, { autoAlpha: 0, duration: F.out, ease: 'power1.in' });

  headerTitle.textContent = E.questionTitle;
  gsap.set(headerTitle, { autoAlpha: 1 });

  // 대기: 0.8초 주기 scale 1 ↔ 1.03
  qBeatTween = gsap.fromTo(
    buymoreQ,
    { scale: 1 },
    { scale: E.questionScale, duration: E.questionBeat / 2, ease: 'sine.inOut', yoyo: true, repeat: -1 },
  );
}

function stopAd3() {
  ad3.onended = null;
  ad3.pause();
  ad3.muted = true;
  try { ad3.currentTime = 0; } catch (e) { /* 아직 로드 전 */ }
  ad3.classList.remove('is-front');
  if (activeVideo === ad3) activeVideo = null;
}

// 진행 중인 모든 TV 연출·소리·영상 정지
function stopSequence() {
  if (powerTl) powerTl.kill();
  powerTl = null;
  [heartbeatTween, qBeatTween, glowColorTween, titleTl].forEach((t) => { if (t) t.kill(); });
  heartbeatTween = qBeatTween = glowColorTween = titleTl = null;
  burstDone = false;
  stopVhs();
  hideBuyBtn();
  stopAds();
  stopAd3();
  stopStatic();
}

// ---------------------------------------------------------
// 줌인 순간 글리치 (0.4초): 전체 화면 흑백 노이즈 + 가로 띠 밀림
// ---------------------------------------------------------

function glitch() {
  const d = DURATION.glitch;

  noiseCanvas.width = Math.ceil(viewW / 4);
  noiseCanvas.height = Math.ceil(viewH / 4);
  glitchActive = true;
  gsap.timeline({ onComplete: () => { glitchActive = false; } })
    .fromTo(noiseCanvas, { opacity: 0 }, { opacity: 0.6, duration: d * 0.3, ease: 'none' })
    .to(noiseCanvas, { opacity: 0, duration: d * 0.7, ease: 'power1.in' });

  // 가로 띠 3~5개
  bandsEl.innerHTML = '';
  const count = randInt(3, 5);
  for (let i = 0; i < count; i++) {
    const band = document.createElement('div');
    band.className = 'glitch-band';
    const h = randInt(2, 16) * 4;                        // 8~64px
    const top = randInt(0, Math.floor((viewH - h) / 4)) * 4;
    band.style.top = px(top);
    band.style.height = px(h);
    band.dataset.top = top;
    bandsEl.appendChild(band);

    const shift = randInt(2, 6) * 4 * (Math.random() < 0.5 ? -1 : 1); // 8~24px
    const start = Math.random() * d * 0.5;
    const hold = d * (0.2 + Math.random() * 0.3);
    gsap.timeline()
      .set(band, { x: shift, visibility: 'visible' }, start)
      .set(band, { x: 0 }, start + hold)
      .set(band, { visibility: 'hidden' }, d);
  }
  gsap.delayedCall(d + 0.05, () => { bandsEl.innerHTML = ''; });
}

function drawGlitchNoise() {
  const ctx = noiseCanvas.getContext('2d');
  const { width: w, height: h } = noiseCanvas;
  const img = ctx.createImageData(w, h);
  const p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    p[i] = p[i + 1] = p[i + 2] = v;
    p[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

// 띠 배경을 현재 카메라 위치와 맞춤 (밀리기 전엔 원래 장면과 똑같이 보이도록)
function updateBands() {
  const bands = bandsEl.children;
  if (!bands.length) return;
  const { s, tx, ty } = applied;
  for (const band of bands) {
    const top = Number(band.dataset.top);
    band.style.backgroundImage = `url("${scene.src}")`;
    band.style.backgroundSize = `${scene.w * s}px ${scene.h * s}px`;
    band.style.backgroundPosition = `${tx}px ${ty - top}px`;
  }
}

// ---------------------------------------------------------
// 렌더 루프
// ---------------------------------------------------------

function tick(time) {
  // 모바일 자이로 불가 시: 8초 주기로 천천히 좌우 흔들림
  if (motionMode === 'sway') {
    par.tx = PARALLAX.gyro * Math.sin((time / 1000) * (Math.PI * 2 / PARALLAX.swayPeriod));
    par.ty = 0;
  }

  // 패럴랙스 lerp
  par.x += (par.tx - par.x) * PARALLAX.lerp;
  par.y += (par.ty - par.y) * PARALLAX.lerp;

  // 최종 위치 = 카메라 + 패럴랙스, 이미지 범위 안으로 clamp
  const s = cam.s;
  const pos = clampPos(cam.tx + par.x * par.w, cam.ty + par.y * par.w, s);
  applied.s = s;
  applied.tx = pos.tx;
  applied.ty = pos.ty;
  stage.style.transform = `translate3d(${pos.tx}px, ${pos.ty}px, 0) scale(${s})`;

  // "TURN ON" 라벨: 다이얼 중심에서 아래로 120px(이미지 픽셀) 지점에 가운데 정렬
  // 화면 고정 레이어라 배율과 상관없이 항상 12px
  if (hint.visible) {
    const c = dialCenter();
    const lx = pos.tx + c.x * s;
    const ly = pos.ty + (c.y + TV.labelOffset) * s;
    dialLabel.style.transform = `translate3d(${lx}px, ${ly}px, 0) translate(-50%, -50%)`;
  }

  // "지금 구매하기" 버튼: TV 화면 하단을 따라감
  if (buy.visible) placeBuyBtn();

  // PC 커서
  if (!IS_TOUCH) {
    cursor.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
    const p = toImage(mouse.x, mouse.y);
    const tvHover = state === 'overview' && mouse.inside && inRect(p, scene.tv);
    const dialHover = state === 'zoomed' && power === 'off' && mouse.inside && inDial(p);
    cursor.classList.toggle('is-hover', tvHover);
    cursor.classList.toggle('is-dial', dialHover);
    tvGlare.classList.toggle('is-bright', tvHover);
  }

  // 잠식 영상이 터지는 순간 (영상 시간 기준이라 버퍼링돼도 정확)
  if (power === 'corrupting' && !burstDone && ad3.currentTime >= ENDING.burstAt) {
    burstDone = true;
    corruptBurst();
  }

  // 방에 번지는 TV 빛 깜빡임
  updateGlow(time);

  // 노이즈
  if (glitchActive) drawGlitchNoise();
  if (vhs.active) drawVhs(time);
  else if (fxState.active) drawFx();
  updateBands();

  requestAnimationFrame(tick);
}

// ---------------------------------------------------------
// 입력: click(=tap) 만 사용
// ---------------------------------------------------------

// 어디를 탭하든 첫 탭에서 오디오 잠금 해제 (touchend 가 iOS 에서 가장 확실한 제스처)
window.addEventListener('touchend', unlockAudio, { capture: true, passive: true });
window.addEventListener('click', unlockAudio, { capture: true });

viewport.addEventListener('click', (e) => {
  const p = toImage(e.clientX, e.clientY);

  if (state === 'overview') {
    if (inRect(p, scene.tv)) zoomIn();
    return;
  }
  if (state !== 'zoomed') return;

  const onScreen = inRect(p, scene.screen);
  if (inDial(p) || onScreen) {
    if (power === 'off') {
      powerOn();                        // 다이얼 또는 화면 → 켜기
    } else if (power === 'buymore' && onScreen) {
      corrupt();                        // BUY MORE! 화면 → 잠식 영상
    } else if (power === 'question' && onScreen) {
      goBack();                         // BUY MORE? 화면 → 처음으로
    }
    // 그 외(재생·연출 중)는 무시
  } else if (!LOCKED.includes(power)) {
    goBack();                           // TV 바깥 → 처음으로 (연출 중엔 무시)
  }
});

// 구매 버튼 = TV 화면 클릭과 똑같이 잠식 시작 (탭 이벤트 안에서 ad3.play())
buyBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (state === 'zoomed' && power === 'buymore') corrupt();
});

btnBack.addEventListener('click', (e) => {
  e.stopPropagation();
  goBack();
});

// 음소거 토글: 광고·잠식 영상 소리 + 효과음
btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  const muted = btnMute.classList.toggle('is-muted');
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  if (activeVideo) activeVideo.muted = muted;
  if (muted) stopStatic();
  else ensureAudio();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') goBack();
});

// ---------------------------------------------------------
// PC: 마우스 패럴랙스 + 커스텀 커서
// ---------------------------------------------------------

if (!IS_TOUCH) {
  body.classList.add('has-cursor');

  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (!mouse.inside) {
      mouse.inside = true;
      body.classList.add('cursor-visible');
    }
    // 마우스 반대 방향으로 최대 ±16px
    par.tx = -((e.clientX / viewW) - 0.5) * 2 * PARALLAX.mouse;
    par.ty = -((e.clientY / viewH) - 0.5) * 2 * PARALLAX.mouse;
  });

  document.documentElement.addEventListener('mouseleave', () => {
    mouse.inside = false;
    body.classList.remove('cursor-visible');
  });
}

// ---------------------------------------------------------
// 모바일: 자이로 패럴랙스 (불가 시 자동 흔들림)
// ---------------------------------------------------------

function onOrientation(e) {
  if (e.gamma == null || e.beta == null) return;
  motionMode = 'gyro';
  if (gyroBase == null) gyroBase = e.beta; // 처음 들고 있던 각도를 기준으로
  const nx = clamp(e.gamma / PARALLAX.gyroRange, -1, 1);
  const ny = clamp((e.beta - gyroBase) / PARALLAX.gyroRange, -1, 1);
  par.tx = -nx * PARALLAX.gyro;
  par.ty = -ny * PARALLAX.gyro;
}

function enableGyro() {
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) return; // 미지원 → 자동 흔들림 유지
  if (typeof DOE.requestPermission === 'function') {
    // iOS: 사용자 제스처(click) 안에서 권한 요청
    DOE.requestPermission()
      .then((res) => {
        if (res === 'granted') window.addEventListener('deviceorientation', onOrientation);
      })
      .catch(() => { /* 거부 → 자동 흔들림 유지 */ });
  } else {
    // 안드로이드 등: 권한 없이 바로 수신 (값이 안 오면 자동 흔들림 유지)
    window.addEventListener('deviceorientation', onOrientation);
  }
}

if (IS_TOUCH) {
  body.classList.add('is-touch');
  // 첫 탭 때 자이로 권한 요청
  window.addEventListener('click', enableGyro, { once: true, capture: true });

  // iOS 사파리 핀치/더블탭 확대·스크롤 방지
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());
}

// ---------------------------------------------------------
// 리사이즈 / 회전: 현재 상태 유지한 채 구도 재계산
// ---------------------------------------------------------

function onResize() {
  measure();
  if (!viewW || !viewH) return;

  const key = sceneKeyForView();
  if (key !== sceneKey) setScene(key);

  // 진행 중인 카메라 애니메이션은 끝 상태로 바로 보냄
  if (camTween) camTween.progress(1);
  if (parTween) { parTween.progress(1); parTween = null; }
  par.w = state === 'zoomed' ? 0 : 1;
  gyroBase = null; // 회전하면 기울기 기준 다시 잡기

  snapCamera();
  applied.s = cam.s;
  updateScaleStyles();
}

window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

// ---------------------------------------------------------
// 시작: 이미지 로드 → 로딩 화면 페이드아웃
// ---------------------------------------------------------

function init() {
  // Lucide 아이콘 (모두 16px → 선 굵기 1.5)
  if (window.lucide) {
    lucide.createIcons({ attrs: { width: 16, height: 16, 'stroke-width': 1.5 } });
  }

  // 광고 영상 소스 (미리 받아두기: preload="auto")
  adVideo.src = AD_VIDEO;

  // 엔딩 이미지는 처음 보일 때 디코딩하느라 멈칫함 → 미리 디코딩 ("탁" 번쩍이 묻히지 않게)
  const qImg = buymoreQ.querySelector('img.content');
  if (qImg && qImg.decode) qImg.decode().catch(() => {});

  measure();
  setScene(sceneKeyForView());
  resetTv(); // 처음엔 꺼짐
  snapCamera();
  requestAnimationFrame(tick);

  const img = imgs[sceneKey];
  const ready = img.decode ? img.decode() : new Promise((r) => { img.onload = r; });

  ready
    .catch(() => {})
    .then(() => {
      gsap.to(loader, {
        opacity: 0,
        duration: DURATION.loaderFade,
        ease: 'power1.out',
        onComplete: () => {
          loader.remove();
          body.classList.remove('is-loading');
        },
      });

      // 회전 시 즉시 바뀌도록 다른 이미지도 미리 받아둠
      const otherKey = sceneKey === 'pc' ? 'mobile' : 'pc';
      const other = imgs[otherKey];
      if (!other.getAttribute('src')) {
        other.src = SCENES[otherKey].src;
        other.style.width = px(SCENES[otherKey].w);
        other.style.height = px(SCENES[otherKey].h);
      }
    });
}

init();
