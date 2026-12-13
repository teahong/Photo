(() => {
'use strict';
const { FILTERS, loadStickers, getImage, faceInfo } = BoothFilters;
const { composeCard, loadLogo } = BoothCard;
const { saveRecord, setStatusHandler } = BoothUpload;

const MP_VERSION = '0.10.14';
const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const $ = (id) => document.getElementById(id);
const live = $('live');
const liveCtx = live.getContext('2d');
const video = document.createElement('video');
video.playsInline = true;
video.muted = true;

const state = {
  grade: null, cls: null, number: null,
  filter: 'crown',
  shots: [],        // 찍은 사진 dataURL
  cuts: 1,
  selected: [],
  card: null,       // 인쇄할 엽서 dataURL

};

let faceLandmarker = null;
let cameraReady = false;
let lastVideoTime = -1;
let faces = [];

// ---------- 화면 전환 ----------
let current = 'start';
function show(name) {
  if (current === 'camera' && name !== 'camera') stopCamera();
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  $('screen-' + name).classList.add('active');
  current = name;
  if (name === 'start') resetSession();
  if (name === 'camera') {
    previewToken++;
    state.card = null;
    updateCount();
    startCamera();
  }
  if (name === 'done') startDoneTimer();
}

document.querySelectorAll('[data-go]').forEach((b) =>
  b.addEventListener('click', () => show(b.dataset.go)));
document.querySelectorAll('[data-text]').forEach((el) => { el.textContent = CONFIG[el.dataset.text]; });

function resetSession() {
  state.grade = state.cls = state.number = null;
  state.shots = [];
  state.cuts = 1;
  state.selected = [];
  state.card = null;
  state.filter = 'crown';
  BoothBackgrounds.reset();
  guidedToBackground = false;
  setTab(false);
  $('filter-list').scrollTop = 0;
  $('shot-list').replaceChildren();
  for (const id of ['preview','confirm-img','print-img']) $(id).removeAttribute('src');
  previewToken++;
  $('nickname').value = '';
  $('agree').checked = false;
  $('info-error').textContent = '';
  document.querySelectorAll('.field select').forEach((el) => el.value = '');
  renderFilterButtons();
}

// ---------- 1. 시작 ----------
$('btn-start').addEventListener('click', () => {
  if (CONFIG.ticket && CONFIG.ticket.expires < Date.now()+300000) {
    $('connect-school').click();
    return;
  }
  show('info');
});

// ---------- 2. 정보 입력 ----------
function makePicker(el, count, key, unit) {
  el.add(new Option('선택', '', true, true));
  el.options[0].disabled = true;
  for (let i = 1; i <= count; i++) {
    el.add(new Option(i + unit, String(i)));
  }
  el.addEventListener('change', () => {
    state[key] = Number(el.value) || null;
    $('info-error').textContent = '';
  });
}
makePicker($('pick-grade'), 6, 'grade', '학년');
makePicker($('pick-class'), CONFIG.maxClass, 'cls', '반');
makePicker($('pick-number'), CONFIG.maxNumber, 'number', '번');

$('nickname').maxLength = CONFIG.nicknameMaxLength;
$('nickname').addEventListener('input', () => { $('info-error').textContent = ''; });
$('agree').addEventListener('change', () => { $('info-error').textContent = ''; });

function checkInfo() {
  const nick = $('nickname').value.trim();
  if (!state.grade) return '학년을 골라 주세요.';
  if (!state.cls) return '반을 골라 주세요.';
  if (!state.number) return '번호를 골라 주세요.';
  if (!nick) return '별명을 써 주세요.';
  const plain = nick.replace(/\s/g, '');
  if (CONFIG.bannedWords.some((w) => plain.includes(w))) return '다른 별명을 써 주세요. 친구가 들어도 기분 좋은 별명이요!';
  if (!$('agree').checked) return '"알겠어요"에 체크해 주세요.';
  return '';
}

$('btn-info-next').addEventListener('click', () => {
  const err = checkInfo();
  if (err) { $('info-error').textContent = err; return; }
  show('camera');
});

// ---------- 3. 카메라와 필터 ----------
function renderFilterButtons() {
  const list = $('filter-list');
  list.innerHTML = '';
  for (const f of FILTERS) {
    const b = document.createElement('button');
    if (f.id === state.filter) b.classList.add('on');
    const img = f.iconKey && getImage(f.iconKey);
    if (img) {
      const i = document.createElement('img');
      i.src = img.src;
      i.alt = '';
      b.appendChild(i);
    } else {
      const s = document.createElement('span');
      s.className = 'ico';
      s.textContent = f.icon || '⭐';
      b.appendChild(s);
    }
    const label = document.createElement('span');
    label.textContent = f.name;
    b.appendChild(label);
    b.addEventListener('click', () => {
      state.filter = f.id;
      list.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      if (!guidedToBackground) {
        setTab(true);
        $('bg-list').firstElementChild.focus({preventScroll:true});
      } else {
        $('choice-hint').textContent = BoothBackgrounds.chosen() ? '배경도 바꿀 수 있어요!' : '다음은 배경을 골라요!';
      }
    });
    list.appendChild(b);
  }
}

const device = $('camera-device');
const retry = $('camera-retry');
let cameraSession = 0;
let useDefault = false;
let frameId;
function stopCamera() {
  cameraSession++;
  cameraReady = false;
  cancelAnimationFrame(frameId);
  video.srcObject?.getTracks().forEach(track => track.stop());
  video.srcObject = null;
  faces = [];
  lastVideoTime = -1;
  liveCtx.clearRect(0, 0, live.width, live.height);
  $('btn-shoot').disabled = true;
}

async function listCameras(session) {
  const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  if (session !== cameraSession) return;
  const cameras = all.filter(d => d.kind === 'videoinput' && d.deviceId);
  if (!cameras.length) return;
  const previous = device.value;
  device.length = 1;
  cameras.forEach((d,i) => device.add(new Option(d.label || '카메라 ' + (i+1), d.deviceId)));
  device.value = useDefault ? '' : cameras.find(d => d.deviceId === previous)?.deviceId ||
    cameras.find(d => /^LGE Camera\b/i.test(d.label))?.deviceId || '';
}

async function startCamera() {
  stopCamera();
  const session = cameraSession;
  const msg = $('camera-msg');
  msg.textContent = '카메라를 켜는 중이에요…';
  if (!navigator.mediaDevices?.getUserMedia) {
    msg.textContent = '포토부스_시험.bat으로 열어 주세요.';
    return;
  }
  await listCameras(session);
  for (let attempt = 0; attempt < 2 && session === cameraSession; attempt++) {
    const selected = device.value;
    const constraints = selected ? { deviceId: { exact: selected } } : {};
    if (!attempt) Object.assign(constraints, {width:{ideal:1280}, height:{ideal:720}});
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: Object.keys(constraints).length ? constraints : true, audio: false
      });
      if (session !== cameraSession) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();
      if (session !== cameraSession) return;
      cameraReady = true;
      $('btn-shoot').disabled = true;
      msg.textContent = '';
      frameId = requestAnimationFrame(loop);
      const track = stream.getVideoTracks()[0];
      track.onended = () => {
        if (session !== cameraSession) return;
        stopCamera();
        msg.textContent = '카메라 연결이 끊겼어요. 다시 연결을 눌러 주세요.';
      };
      await listCameras(session);
      const actual = track.getSettings().deviceId;
      if (session === cameraSession && actual) device.value = actual;
      return;
    } catch (e) {
      stream?.getTracks().forEach(t => t.stop());
      if (session !== cameraSession) return;
      video.srcObject = null;
      console.warn('카메라 시작 실패', e);
      if (e.name === 'NotAllowedError') {
        msg.textContent = '브라우저와 Windows에서 카메라 사용을 허용해 주세요.';
        return;
      }
      await listCameras(session);
      if (session !== cameraSession) return;
      if (!attempt) {
        msg.textContent = '카메라에 다시 연결하고 있어요…';
        await sleep(700);
      } else {
        msg.textContent = '다른 카메라 앱을 닫고 카메라를 선택한 뒤 다시 연결해 주세요. (' + e.name + ')';
      }
    }
  }
}
device.onchange = () => { useDefault = !device.value; startCamera(); };
retry.onclick = () => startCamera();
window.addEventListener('pagehide', stopCamera);

async function initFaceLandmarker() {
  try {
    const { FaceLandmarker, FilesetResolver } = await import(`${MP_URL}/vision_bundle.mjs`);
    const fileset = await FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numFaces: 4,
    });
    try {
      faceLandmarker = await FaceLandmarker.createFromOptions(fileset, opts('GPU'));
    } catch {
      faceLandmarker = await FaceLandmarker.createFromOptions(fileset, opts('CPU'));
    }
    setStatus('얼굴 인식 준비됨');
  } catch (e) {
    console.error('얼굴 인식을 불러오지 못함', e);
    setStatus('얼굴 인식을 불러오지 못함 (인터넷 확인)');
  }
}

// 영상 가운데를 정사각형으로 잘라 좌우 반전(거울)해서 그림
function cropBox() {
  const vw = video.videoWidth, vh = video.videoHeight;
  const side = Math.min(vw, vh);
  return { sx: (vw - side) / 2, sy: (vh - side) / 2, side, vw, vh };
}

function loop() {
  if (!cameraReady) return;
  if (current !== 'camera') { requestAnimationFrame(loop); return; }  // 다른 화면에서는 쉬기
  const W = live.width;
  const { sx, sy, side, vw, vh } = cropBox();

  if (faceLandmarker && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try {
      const r = faceLandmarker.detectForVideo(video, performance.now());
      faces = (r.faceLandmarks || []).map((lm) =>
        faceInfo(lm.map((p) => ({
          x: W - ((p.x * vw - sx) / side) * W,   // 거울 모드
          y: ((p.y * vh - sy) / side) * W,
        }))));
    } catch (e) { faces = []; }
  }

  liveCtx.save();
  liveCtx.translate(W, 0);
  liveCtx.scale(-1, 1);
  liveCtx.drawImage(video, sx, sy, side, side, 0, 0, W, W);
  liveCtx.restore();

  const bgMessage = BoothBackgrounds.draw(liveCtx);
  $('btn-shoot').disabled = !BoothBackgrounds.ready();
  const filter = FILTERS.find((f) => f.id === state.filter);
  for (const f of faces) BoothFilters.drawSticker(liveCtx, f, filter);
  $('camera-msg').textContent = bgMessage || (faceLandmarker && !faces.length && state.filter !== 'none'
    ? '얼굴이 화면 안에 들어오게 해 주세요' : '');
  frameId = requestAnimationFrame(loop);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let guidedToBackground = false;
function setTab(background) {
  $('choice-hint').classList.remove('required');
  if (background) guidedToBackground = true;
  $('choice-hint').textContent = background ? '마음에 드는 배경을 골라요!'
    : guidedToBackground ? '스티커를 바꿔 볼까요?' : '먼저 스티커를 골라요!';
  $('filter-list').hidden = background;
  $('bg-list').hidden = !background;
  $('choose-filter').setAttribute('aria-pressed', !background);
  $('choose-bg').setAttribute('aria-pressed', background);
}
$('choose-filter').onclick = () => setTab(false);
$('choose-bg').onclick = () => setTab(true);
BoothBackgrounds.build(MP_URL);
$('bg-list').addEventListener('click', (event) => {
  if (!event.target.closest('button')) return;
  $('choice-hint').classList.remove('required');
  $('choice-hint').textContent = '준비되면 ‘한 장 찍기’를 눌러요!';
});

function updateCount() {
  $('shot-counter').textContent = state.shots.length + ' / ' + CONFIG.shotCount;
  $('finish-shots').disabled = !state.shots.length;
}
function finishShots() {
  if (current !== 'camera' || !state.shots.length) return;
  renderShots();
  show('select');
}
$('finish-shots').onclick = finishShots;
$('btn-shoot').addEventListener('click', () => {
  if (!cameraReady || current !== 'camera' || !BoothBackgrounds.ready()) return;
  if (!BoothBackgrounds.chosen()) {
    setTab(true);
    $('choice-hint').textContent = '배경을 선택해 주세요.';
    $('choice-hint').classList.add('required');
    $('bg-list').scrollTop = 0;
    return;
  }
  state.shots.push(live.toDataURL('image/jpeg', 0.92));
  updateCount();
  const flash = $('flash');
  flash.classList.remove('on');
  void flash.offsetWidth;
  flash.classList.add('on');
  if (state.shots.length >= CONFIG.shotCount) finishShots();
});

// ---------- 4. 사진 고르기 ----------
const layouts = document.querySelectorAll('#layouts button');
function chooseLayout(cuts) {
  if (cuts > state.shots.length) return;
  state.cuts = cuts;
  const order = new Set([...state.selected, ...state.shots.keys()]);
  state.selected = [...order].slice(0,cuts);
  for (const button of layouts) {
    button.disabled = Number(button.dataset.cuts) > state.shots.length;
    button.setAttribute('aria-pressed', Number(button.dataset.cuts) === cuts);
  }
  updatePreview();
}
for (const button of layouts) {
  button.onclick = () => chooseLayout(Number(button.dataset.cuts));
}

function renderShots() {
  const list = $('shot-list');
  list.innerHTML = '';
  $('btn-more').hidden = state.shots.length >= CONFIG.shotCount;
  state.shots.forEach((src, i) => {
    const b = document.createElement('button');
    const img = document.createElement('img');
    img.src = src;
    img.alt = `${i + 1}번 사진`;
    b.appendChild(img);
    b.addEventListener('click', () => {
      if (state.cuts === 1) {
        state.selected = [i];
      } else if (state.selected.includes(i)) {
        state.selected = state.selected.filter(index => index !== i);
      } else {
        if (state.selected.length === state.cuts) state.selected.shift();
        state.selected.push(i);
      }
      updatePreview();
    });
    list.appendChild(b);
  });
  chooseLayout(state.cuts);
}

let previewToken = 0;
async function updatePreview() {
  const token = ++previewToken;
  state.card = null;
  $('btn-to-confirm').disabled = true;
  Array.from($('shot-list').children).forEach((button,i) => {
    const order = state.selected.indexOf(i)+1;
    button.classList.toggle('on',order>0);
    button.setAttribute('aria-pressed',order>0);
    button.dataset.order = order;
  });
  const missing = state.cuts-state.selected.length;
  const hint = $('layout-hint');
  if (missing) hint.textContent = '사진을 ' + missing + '장 더 골라요!';
  else if (state.shots.length < Math.min(4,CONFIG.shotCount)) {
    hint.textContent = '더 많은 컷을 원하면 ‘더 찍기’를 눌러요!';
  } else if (state.cuts === 1) hint.textContent = '마음에 드는 사진 한 장을 골라요!';
  else hint.textContent = '번호 순서대로 인쇄돼요. 다시 누르면 선택이 풀려요.';
  try {
    const sources = state.selected.map(i => state.shots[i]);
    const card = await composeCard(sources,$('nickname').value,state.cuts);
    if (token !== previewToken) return;
    $('preview').src = card;
    if (!missing) {
      state.card = card;
      $('btn-to-confirm').disabled = false;
    }
  } catch (error) {
    if (token !== previewToken) return;
    console.error(error);
    hint.textContent = '미리보기를 만들지 못했어요. 컷 수를 다시 눌러 주세요.';
  }
}

$('btn-more').onclick = () => show('camera');
$('btn-retake').onclick = () => {
  state.shots = [];
  state.selected = [];
  state.cuts = 1;
  show('camera');
};
$('btn-to-confirm').addEventListener('click', () => {
  if (!state.card || state.selected.length !== state.cuts) return;
  $('confirm-cuts').textContent = state.cuts;
  $('confirm-img').src = state.card;
  show('confirm');
});

// ---------- 5. 인쇄 ----------
let printing = false;
$('btn-print').addEventListener('click', async () => {
  if (printing || !state.card) return;
  printing = true;
  $('btn-print').disabled = true;
  const img = $('print-img');
  img.src = state.card;
  await img.decode().catch(() => {});

  saveRecord({
    grade: state.grade,
    cls: state.cls,
    number: state.number,
    nickname: $('nickname').value.trim(),
    image: state.card,
  });

  window.print();
  printing = false;
  $('btn-print').disabled = false;
  show('done');
});

// ---------- 6. 완료 ----------
let doneTimer = null;
function startDoneTimer() {
  clearInterval(doneTimer);
  let left = CONFIG.doneResetSeconds;
  $('done-timer').textContent = `${left}초 뒤에 처음 화면으로 가요`;
  doneTimer = setInterval(() => {
    left--;
    if (current !== 'done') { clearInterval(doneTimer); return; }
    if (left <= 0) { clearInterval(doneTimer); show('start'); return; }
    $('done-timer').textContent = `${left}초 뒤에 처음 화면으로 가요`;
  }, 1000);
}

// ---------- 오래 조작이 없으면 처음으로 ----------
let lastAction = Date.now();
['pointerdown', 'keydown'].forEach((ev) =>
  window.addEventListener(ev, () => { lastAction = Date.now(); }, true));
setInterval(() => {
  if (current === 'start' || current === 'done') return;
  if (Date.now() - lastAction > CONFIG.idleResetSeconds * 1000) show('start');
}, 2000);

// ---------- 상태 표시 (화면 왼쪽 아래 작은 글씨) ----------
const statusParts = { face: '얼굴 인식 불러오는 중…', save: '' };
function setStatus(text) { statusParts.face = text; drawStatus(); }
function drawStatus() { $('status').textContent = [statusParts.face, statusParts.save].filter(Boolean).join(' · '); }
setStatusHandler((text) => { statusParts.save = text; drawStatus(); });

// ---------- 시작 ----------
drawStatus();
renderFilterButtons();
Promise.all([loadStickers(), loadLogo()]).then(renderFilterButtons);
initFaceLandmarker();
})();
