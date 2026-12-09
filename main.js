/* =========================================================
   BUY MORE! — 레트로 방 미디어아트
   진입 화면(overview) → TV 확대(zoomed)
   → 다이얼로 TV 켜기 → 광고 ad1 → ad2 재생 → 자동 꺼짐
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

// 광고 영상 (순서대로 재생)
const ADS = ['assets/ad1.mp4', 'assets/ad2.mp4'];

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
  labelGap: 8,            // 링 아래 "TURN ON" 라벨 간격 (화면 px)
  beamScaleY: 0.01,       // 흰 가로줄 / 꺼질 때 납작한 두께 (화면 높이 대비)
  noise: {
    start: { duration: 0.8, bands: [2, 4], strength: 0.8 },  // 켜질 때 지지직
    end:   { duration: 1.2, bands: [4, 7], strength: 1 },    // 광고 끝 지지직 (더 강하게)
  },
  time: {
    hintDelay: 0.6,       // 확대 끝나고 유도 시작까지
    hintRestart: 1,       // 광고 끝나고 꺼진 뒤 유도 다시 시작까지
    hintIdle: 4,          // 반응 없으면 유도 강화까지
    ringPeriod: 2,        // 링 숨쉬기 주기
    ringPeriodFast: 1,    // 유도 강화 시 주기
    hintFade: 0.3,        // 링/라벨 나타남
    ringOut: 0.2,         // 링/라벨 사라짐
    dialTurn: 0.25,       // 다이얼 회전
    lineGrow: 0.15,       // 흰 가로줄 폭 0 → 100%
    lineOpen: 0.25,       // 가로줄 위아래로 펼침
    noiseFade: 0.3,       // 노이즈 걷힘
    offFlatten: 0.2,      // 꺼짐: 납작해짐
    offShrink: 0.15,      // 꺼짐: 점으로 줄어듦
    quickOff: 0.3,        // 돌아가기 전 빠른 꺼짐 총 시간
    adStartTimeout: 4,    // 광고가 이 시간 안에 안 뜨면 노이즈를 걷어냄
  },
};

// 효과음 (Web Audio)
const SOUND = {
  click: { freq: 1800, duration: 0.03, volume: 0.2 },  // 다이얼 "딸깍" (사각파)
  static: { volume: 0.15, freq: 2400, q: 0.8 },        // 지지직 (화이트노이즈 + 밴드패스)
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
const videos = [$('#ad'), $('#ad2')];
const fx = $('#fx');
const fxCtx = fx.getContext('2d');
const crtOverlay = tvScreen.querySelector('.crt-overlay');
const tvBeam = $('#tv-beam');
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
// TV 전원: off | starting(켜지는 중) | playing(광고) | ending(끝 지지직·꺼지는 중) | stopping(돌아가기용 꺼짐)
let power = 'off';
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

// 켜기 유도
const hint = { delay: null, idle: null, pulse: null, visible: false };

// TV 화면 노이즈 (#fx)
const fxState = { active: false, strength: 1, bands: [] };

// 재생 관련
let powerTl = null;           // 현재 켜기/끄기 타임라인
let audioCtx = null;
let staticSound = null;       // 재생 중인 지지직 소리 (즉시 정지용)
let currentAd = -1;           // 재생 중인 광고 번호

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

  // 노이즈 캔버스: 1/4 해상도 (거친 스노우 느낌 + 가벼움)
  fx.width = Math.ceil(r.w / 4);
  fx.height = Math.ceil(r.h / 4);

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

// BACK / ESC / TV 바깥: 재생 중이면 즉시 정지 → 빠른 꺼짐 → 줌아웃
function goBack() {
  if (state !== 'zoomed' || power === 'stopping') return;
  stopHint();

  if (power === 'off') {
    zoomOut();
    return;
  }

  // 진행 중인 켜기/끄기 타임라인 중단, 영상·소리 즉시 정지
  if (powerTl) powerTl.kill();
  stopAds();
  stopStatic();
  stopFx();
  power = 'stopping';

  crtOff(TV.time.quickOff).then(() => {
    resetTv();
    zoomOut();
  });
}

function zoomOut() {
  if (state !== 'zoomed') return;
  setState('returning');
  body.classList.remove('ui-zoomed');
  cursor.classList.remove('is-dial');

  parTween = gsap.to(par, { w: 1, duration: DURATION.back, ease: EASE });
  animateCamera(compose('overview'), DURATION.back, () => {
    setState('overview');
  });
}

// ---------------------------------------------------------
// 켜기 유도: 다이얼 빛 링 + "TURN ON" 라벨
// ---------------------------------------------------------

function startHint(delay = TV.time.hintDelay) {
  stopHint(0);
  if (state !== 'zoomed' || power !== 'off') return;

  hint.delay = gsap.delayedCall(delay, () => {
    hint.visible = true;
    updateScaleStyles();
    gsap.to([dialRing, dialLabel], { autoAlpha: 1, duration: TV.time.hintFade });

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
  gsap.to([dialRing, dialLabel], {
    autoAlpha: 0,
    duration: fade,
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
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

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

// "지지직": 화이트노이즈 + 밴드패스 필터
function playStatic(duration) {
  stopStatic();
  if (!canPlaySfx()) return;
  const { volume, freq, q } = SOUND.static;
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

function stopStatic() {
  if (staticSound) {
    try { staticSound.stop(); } catch (e) { /* 이미 끝남 */ }
    staticSound = null;
  }
}

// ---------------------------------------------------------
// 광고 영상
// ---------------------------------------------------------

// 클릭 순간 재생 준비: 사용자 제스처 안에서 play() 를 한 번 불러둬야
// 나중에 (타임라인 안에서) 소리와 함께 재생할 수 있음 (iOS 등 자동재생 제한)
function primeAds() {
  videos.forEach((v) => {
    v.muted = true;
    const p = v.play();
    if (p && p.catch) p.catch(() => { /* 바로 멈추므로 AbortError 는 무시 */ });
    v.pause();
  });
}

function stopAds() {
  currentAd = -1;
  videos.forEach((v) => {
    v.onended = null;
    v.onplaying = null;
    v.pause();
    v.muted = true;
    try { v.currentTime = 0; } catch (e) { /* 아직 로드 전 */ }
    v.classList.remove('is-front');
  });
}

// i 번째 광고 재생. 첫 프레임이 나오면 onStarted 호출
function playAd(i, onStarted) {
  const v = videos[i];
  currentAd = i;
  v.muted = isMuted();
  v.currentTime = 0;

  // 영상이 늦게 뜨면(느린 회선) 노이즈를 유지하다가, 너무 늦으면 그냥 걷어냄
  let started = false;
  const fallback = gsap.delayedCall(TV.time.adStartTimeout, () => {
    if (!started && onStarted && currentAd === i) { started = true; onStarted(); }
  });

  v.onplaying = () => {
    v.onplaying = null;
    fallback.kill();
    // 화면에 나온 뒤에 이전 영상을 숨김 → 끊김 없이 전환
    v.classList.add('is-front');
    videos.forEach((o, k) => { if (k !== i) o.classList.remove('is-front'); });
    if (!started && onStarted) { started = true; onStarted(); }
  };

  v.onended = () => {
    v.onended = null;
    if (power !== 'playing') return;
    if (i + 1 < videos.length) {
      playAd(i + 1);           // 다음 광고 바로 이어서
    } else {
      endSequence();           // 마지막 광고 끝 → 지지직 → 꺼짐
    }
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
// TV 화면 노이즈 (#fx): 흑백 스노우 + 가로 띠 밀림
// ---------------------------------------------------------

function startFx(cfg) {
  fxState.active = true;
  fxState.strength = cfg.strength;
  fxState.bandCount = cfg.bands;
  gsap.killTweensOf(fx);
  gsap.set(fx, { opacity: 1 });
}

function stopFx() {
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

// 즉시 꺼진 상태로 되돌림
function resetTv() {
  if (powerTl) powerTl.kill();
  powerTl = null;
  power = 'off';
  body.classList.remove('tv-on');
  stopAds();
  stopStatic();
  stopFx();
  gsap.set(dialKnob, { rotation: 0 });
  gsap.set(tvScreen, { autoAlpha: 0, scaleX: 1, scaleY: 1 });
  gsap.set(tvBeam, { autoAlpha: 0, scaleX: 1, scaleY: 1 });
}

function powerOn() {
  if (state !== 'zoomed' || power !== 'off') return; // 재생 중엔 무시
  power = 'starting';
  body.classList.add('tv-on');

  // ※ 이 클릭 안에서: 오디오 생성/resume + 광고 재생 준비
  ensureAudio();
  primeAds();

  const T = TV.time;
  const N = TV.noise.start;
  const tl = gsap.timeline();
  powerTl = tl;

  // 1) 다이얼 0° → 90° + 딸깍, 링·라벨 사라짐
  tl.to(dialKnob, { rotation: TV.dialOnAngle, duration: T.dialTurn, ease: 'back.out(2)' }, 0)
    .call(playClick, null, 0)
    .call(() => stopHint(T.ringOut), null, 0);

  // 2) CRT 켜짐: 흰 가로줄 폭 0 → 100% → 위아래로 펼쳐지며 번쩍
  tl.set(tvScreen, { autoAlpha: 1, scaleX: 1, scaleY: 1 }, T.dialTurn)
    .set(tvBeam, { autoAlpha: 1, scaleX: 0, scaleY: TV.beamScaleY }, T.dialTurn)
    .to(tvBeam, { scaleX: 1, duration: T.lineGrow, ease: 'power2.out' })
    .to(tvBeam, { scaleY: 1, duration: T.lineOpen, ease: 'power2.in' });

  // 3) 지지직: 스노우 노이즈 + 띠 + 소리
  tl.addLabel('static')
    .call(() => { startFx(N); playStatic(N.duration); }, null, 'static')
    .to(tvBeam, { autoAlpha: 0, duration: 0.12, ease: 'power1.out' }, 'static');

  // 4) 노이즈가 걷히며 ad1 재생
  tl.call(() => {
    power = 'playing';
    playAd(0, () => fadeFx(T.noiseFade));
  }, null, `static+=${N.duration}`);
}

// 5) → 6) 마지막 광고가 끝나면: 강한 지지직 → 꺼짐 → 유도 다시
function endSequence() {
  power = 'ending';
  const N = TV.noise.end;
  const tl = gsap.timeline();
  powerTl = tl;

  tl.call(() => { startFx(N); playStatic(N.duration); })
    .call(() => {
      stopAds();
      crtOff().then(() => {
        resetTv();
        startHint(TV.time.hintRestart); // 8) 1초 뒤 유도 다시 (반복 가능)
      });
    }, null, N.duration);
}

// 7) CRT 꺼짐: 가로줄로 납작 → 가운데 점 → 사라짐, 다이얼 원위치
//    total 을 주면 그 시간에 맞춰 빠르게
function crtOff(total) {
  return new Promise((resolve) => {
    const T = TV.time;
    stopStatic();
    playClick();

    const tl = gsap.timeline({ onComplete: resolve });
    powerTl = tl;

    tl.set(tvBeam, { autoAlpha: 0, scaleX: 1, scaleY: 1 }, 0)
      // 납작해지며 하얗게
      .to(tvScreen, { scaleY: TV.beamScaleY, duration: T.offFlatten, ease: 'power2.in' }, 0)
      .to(tvBeam, { autoAlpha: 1, duration: T.offFlatten, ease: 'power2.in' }, 0)
      // 가운데 점으로 줄어듦
      .to(tvScreen, { scaleX: 0, duration: T.offShrink, ease: 'power2.in' }, T.offFlatten)
      .set(tvScreen, { autoAlpha: 0 })
      // 다이얼 90° → 0°
      .to(dialKnob, { rotation: 0, duration: T.dialTurn, ease: 'back.out(2)' }, 0);

    if (total) tl.timeScale(tl.duration() / total);
  });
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

  // "TURN ON" 라벨: 링 바로 아래 가운데를 화면 좌표로 따라감 (항상 12px)
  if (hint.visible) {
    const c = dialCenter();
    const lx = pos.tx + c.x * s;
    const ly = pos.ty + (c.y + TV.ringSize / 2) * s + TV.labelGap;
    dialLabel.style.transform = `translate3d(${lx}px, ${ly}px, 0) translateX(-50%)`;
  }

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

  // 노이즈
  if (glitchActive) drawGlitchNoise();
  if (fxState.active) drawFx();
  updateBands();

  requestAnimationFrame(tick);
}

// ---------------------------------------------------------
// 입력: click(=tap) 만 사용
// ---------------------------------------------------------

viewport.addEventListener('click', (e) => {
  const p = toImage(e.clientX, e.clientY);

  if (state === 'overview') {
    if (inRect(p, scene.tv)) zoomIn();
    return;
  }
  if (state !== 'zoomed') return;

  if (inDial(p) || inRect(p, scene.screen)) {
    // 다이얼 또는 화면 → 켜기 (재생 중이면 무시)
    if (power === 'off') powerOn();
  } else {
    // TV 바깥 → 돌아가기
    goBack();
  }
});

btnBack.addEventListener('click', (e) => {
  e.stopPropagation();
  goBack();
});

// 음소거 토글: 광고 소리 + 효과음
btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  const muted = btnMute.classList.toggle('is-muted');
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  if (currentAd >= 0) videos[currentAd].muted = muted;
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
  videos.forEach((v, i) => { v.src = ADS[i]; });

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
