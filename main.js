/* =========================================================
   BUY MORE! — 레트로 방 미디어아트
   진입 화면(overview) → TV 확대(zoomed) → 돌아가기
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
  },
  mobile: {
    src: 'assets/room_square.png', w: 3584, h: 3584,
    screen: { x: 1406, y: 1432, w: 822,  h: 652 },
    tv:     { x: 1326, y: 1332, w: 1176, h: 810 },
  },
};

// 구도 비율
const COMPOSE = {
  mobileOverviewTvWidth: 0.72,   // 모바일 진입: TV 본체 폭 = 화면 폭의 72%
  mobileOverviewTvCenterY: 0.46, // 모바일 진입: TV 본체 중심 = 화면 세로 46%
  pcZoomScreenHeight: 0.72,      // PC 확대: TV 화면 높이 = 화면 높이의 72%
  mobileZoomScreenWidth: 0.88,   // 모바일 확대: TV 화면 폭 = 화면 폭의 88%
};

// 패럴랙스
const PARALLAX = {
  mouse: 16,          // PC 마우스: 최대 ±16px
  gyro: 12,           // 모바일 자이로/자동 흔들림: 최대 ±12px
  lerp: 0.08,         // 부드럽게 따라가는 정도
  gyroRange: 30,      // 이 각도(도)만큼 기울이면 최대 이동
  swayPeriod: 8,      // 자이로 불가 시 자동 흔들림 주기(초)
};

// 애니메이션 시간(초)
const DURATION = {
  zoomPc: 1.2,
  zoomMobile: 1.0,
  back: 1.0,
  glitch: 0.4,
  loaderFade: 0.6,
};

const EASE = 'power3.inOut';

// ---------------------------------------------------------
// 환경 / DOM
// ---------------------------------------------------------

// 터치 기기 여부 (호버 불가 = 모바일 인터랙션)
const IS_TOUCH = window.matchMedia('(hover: none)').matches;

const $ = (sel) => document.querySelector(sel);
const body = document.body;
const viewport = $('#viewport');
const stage = $('#stage');
const tvScreen = $('#tv-screen');
const imgs = { pc: $('#room-pc'), mobile: $('#room-mobile') };
const cursor = $('#cursor');
const noiseCanvas = $('#glitch-noise');
const noiseCtx = noiseCanvas.getContext('2d');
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
let noiseActive = false;
const mouse = { x: -999, y: -999, inside: false };

// ---------------------------------------------------------
// 유틸
// ---------------------------------------------------------

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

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
  } else {
    // 확대: TV 화면 중심을 화면 정중앙에
    cx = screen.x + screen.w / 2;
    cy = screen.y + screen.h / 2;
    s = portrait
      ? (viewW * COMPOSE.mobileZoomScreenWidth) / screen.w
      : (viewH * COMPOSE.pcZoomScreenHeight) / screen.h;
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
  img.style.width = `${scene.w}px`;
  img.style.height = `${scene.h}px`;

  stage.style.width = `${scene.w}px`;
  stage.style.height = `${scene.h}px`;

  // TV 화면 placeholder 를 같은 좌표에 배치
  const r = scene.screen;
  Object.assign(tvScreen.style, {
    left: `${r.x}px`,
    top: `${r.y}px`,
    width: `${r.w}px`,
    height: `${r.h}px`,
  });
}

function sceneKeyForView() {
  return viewW / viewH < 1 ? 'mobile' : 'pc';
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
  cursor.classList.remove('is-hover');
  tvScreen.classList.remove('is-bright');

  const duration = IS_TOUCH ? DURATION.zoomMobile : DURATION.zoomPc;
  glitch();

  // 패럴랙스는 서서히 0으로
  parTween = gsap.to(par, { w: 0, duration, ease: EASE });
  animateCamera(compose('zoomed'), duration, () => {
    setState('zoomed');
    body.classList.add('ui-zoomed');
  });
}

function zoomOut() {
  if (state !== 'zoomed') return;
  setState('returning');
  body.classList.remove('ui-zoomed');

  parTween = gsap.to(par, { w: 1, duration: DURATION.back, ease: EASE });
  animateCamera(compose('overview'), DURATION.back, () => {
    setState('overview');
  });
}

// ---------------------------------------------------------
// 글리치 (0.4초): 흑백 노이즈 + 가로 띠 밀림
// ---------------------------------------------------------

function glitch() {
  const d = DURATION.glitch;

  // 노이즈 캔버스: 1/4 해상도로 그려 확대 (가볍고 거친 느낌)
  noiseCanvas.width = Math.ceil(viewW / 4);
  noiseCanvas.height = Math.ceil(viewH / 4);
  noiseActive = true;
  gsap.timeline({ onComplete: () => { noiseActive = false; } })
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
    band.style.top = `${top}px`;
    band.style.height = `${h}px`;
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

// 노이즈 한 프레임 그리기
function drawNoise() {
  const { width: w, height: h } = noiseCanvas;
  const data = noiseCtx.createImageData(w, h);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  noiseCtx.putImageData(data, 0, 0);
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

  // PC 커서
  if (!IS_TOUCH) {
    cursor.style.transform = `translate3d(${mouse.x}px, ${mouse.y}px, 0)`;
    const hover = state === 'overview' && mouse.inside && inRect(toImage(mouse.x, mouse.y), scene.tv);
    cursor.classList.toggle('is-hover', hover);
    tvScreen.classList.toggle('is-bright', hover);
  }

  // 글리치
  if (noiseActive) drawNoise();
  updateBands();

  requestAnimationFrame(tick);
}

// ---------------------------------------------------------
// 입력: 클릭/탭, 키보드, 버튼
// ---------------------------------------------------------

viewport.addEventListener('click', (e) => {
  const p = toImage(e.clientX, e.clientY);
  if (state === 'overview' && inRect(p, scene.tv)) {
    zoomIn();
  } else if (state === 'zoomed' && !inRect(p, scene.screen)) {
    // TV 화면 바깥 클릭/탭 → 돌아가기
    zoomOut();
  }
});

btnBack.addEventListener('click', (e) => {
  e.stopPropagation();
  zoomOut();
});

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  // 지금은 UI 토글만 (소리는 다음 단계)
  const muted = btnMute.classList.toggle('is-muted');
  btnMute.setAttribute('aria-pressed', String(muted));
  btnMute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') zoomOut();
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
    // iOS: 사용자 제스처 안에서 권한 요청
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
  // 첫 터치 때 권한 요청 (iOS 는 touchend 제스처 필요)
  window.addEventListener('touchend', enableGyro, { once: true });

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

  // 진행 중인 애니메이션은 끝 상태로 바로 보냄
  if (camTween) camTween.progress(1);
  if (parTween) { parTween.progress(1); parTween = null; }
  par.w = state === 'zoomed' ? 0 : 1;
  gyroBase = null; // 회전하면 기울기 기준 다시 잡기

  snapCamera();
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

  measure();
  setScene(sceneKeyForView());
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
        other.style.width = `${SCENES[otherKey].w}px`;
        other.style.height = `${SCENES[otherKey].h}px`;
      }
    });
}

init();
