const BoothFilters = (() => {
'use strict';
// 얼굴 스티커 필터
// 스티커 그림: Microsoft Fluent Emoji (MIT) https://github.com/microsoft/fluentui-emoji
// 고양이 귀, 토끼 귀는 그림 파일 없이 코드로 그립니다.

const EMOJI_BASE = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';
function emojiUrl(name) {
  const file = name.toLowerCase().replace(/ /g, '_') + '_3d.png';
  return EMOJI_BASE + encodeURIComponent(name) + '/3D/' + file;
}

const IMAGES = {};
function loadImage(key, name) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { IMAGES[key] = img; resolve(); };
    img.onerror = () => { console.warn('스티커를 못 불러옴:', name); resolve(); };
    img.src = emojiUrl(name);
  });
}

function loadStickers() {
  return Promise.all([
    loadImage('crown', 'Crown'),
    loadImage('sunglasses', 'Sunglasses'),
    loadImage('seedling', 'Seedling'),
    loadImage('heart', 'Sparkling heart'),
    loadImage('star', 'Glowing star'),
    loadImage('rainbow', 'Rainbow'),
    loadImage('droplet', 'Droplet'),
    loadImage('ribbon', 'Ribbon'),
    loadImage('cat', 'Cat face'),
    loadImage('rabbit', 'Rabbit face'),
  ]);
}

function getImage(key) { return IMAGES[key]; }

// ---------- 얼굴 정보 계산 ----------
// pts: 캔버스 좌표로 바꾼 랜드마크 배열 [{x,y}, ...]
function faceInfo(pts) {
  let a = pts[234], b = pts[454];            // 얼굴 양쪽 끝
  if (b.x < a.x) [a, b] = [b, a];            // 거울 모드여도 왼→오른쪽 순서로
  const width = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const up = { x: Math.sin(angle), y: -Math.cos(angle) };       // 머리 위쪽 방향
  const right = { x: Math.cos(angle), y: Math.sin(angle) };
  const top = pts[10], chin = pts[152];
  const height = Math.hypot(chin.x - top.x, chin.y - top.y);
  let eyeA = pts[33], eyeB = pts[263];
  if (eyeB.x < eyeA.x) [eyeA, eyeB] = [eyeB, eyeA];
  let cheekA = pts[205], cheekB = pts[425];
  if (cheekB.x < cheekA.x) [cheekA, cheekB] = [cheekB, cheekA];
  return {
    pts, width, height, angle, up, right, top, chin,
    eyeMid: { x: (eyeA.x + eyeB.x) / 2, y: (eyeA.y + eyeB.y) / 2 },
    cheekL: cheekA, cheekR: cheekB,
    nose: pts[4],
  };
}

function move(p, dir, d) { return { x: p.x + dir.x * d, y: p.y + dir.y * d }; }

// 그림을 (cx, cy) 가운데에, 가로 w 크기로, 얼굴 기울기만큼 돌려서 그림
function drawImg(ctx, key, cx, cy, w, angle) {
  const img = IMAGES[key];
  if (!img) return;
  const h = w * img.height / img.width;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

// 아래쪽 가운데를 기준점(anchor)에 맞춰 그림 (머리 위에 얹는 스티커용)
function drawOnHead(ctx, f, key, anchor, w) {
  const img = IMAGES[key];
  if (!img) return;
  const h = w * img.height / img.width;
  const c = move(anchor, f.up, h / 2);
  drawImg(ctx, key, c.x, c.y, w, f.angle);
}

// ---------- 코드로 그리는 귀 ----------
function drawEar(ctx, f, side, outer, inner) {
  // side: -1 왼쪽, 1 오른쪽
  const base = move(move(f.top, f.right, side * f.width * 0.3), f.up, f.height * 0.02);
  const tip = move(move(base, f.up, f.width * 0.45), f.right, side * f.width * 0.08);
  const b1 = move(base, f.right, -f.width * 0.17);
  const b2 = move(base, f.right, f.width * 0.17);
  ctx.beginPath();
  ctx.moveTo(b1.x, b1.y);
  ctx.quadraticCurveTo(tip.x, tip.y, tip.x, tip.y);
  ctx.lineTo(b2.x, b2.y);
  ctx.closePath();
  ctx.fillStyle = outer;
  ctx.fill();
  ctx.lineWidth = f.width * 0.02;
  ctx.strokeStyle = '#3C3489';
  ctx.stroke();
  const i1 = move(move(base, f.right, -f.width * 0.09), f.up, f.width * 0.03);
  const i2 = move(move(base, f.right, f.width * 0.09), f.up, f.width * 0.03);
  const it = move(base, f.up, f.width * 0.33);
  const itx = move(it, f.right, side * f.width * 0.06);
  ctx.beginPath();
  ctx.moveTo(i1.x, i1.y);
  ctx.lineTo(itx.x, itx.y);
  ctx.lineTo(i2.x, i2.y);
  ctx.closePath();
  ctx.fillStyle = inner;
  ctx.fill();
}

function drawCat(ctx, f) {
  drawEar(ctx, f, -1, '#F0997B', '#F4C0D1');
  drawEar(ctx, f, 1, '#F0997B', '#F4C0D1');
  // 코
  const n = f.nose;
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.rotate(f.angle);
  ctx.beginPath();
  ctx.ellipse(0, 0, f.width * 0.06, f.width * 0.04, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#D4537E';
  ctx.fill();
  // 수염
  ctx.strokeStyle = '#2C2C2A';
  ctx.lineWidth = f.width * 0.012;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * f.width * 0.12, f.width * 0.05 + k * f.width * 0.035);
      ctx.lineTo(side * f.width * 0.42, f.width * 0.02 + k * f.width * 0.08);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBunny(ctx, f) {
  for (const side of [-1, 1]) {
    const base = move(move(f.top, f.right, side * f.width * 0.18), f.up, f.height * 0.05);
    const c = move(move(base, f.up, f.width * 0.42), f.right, side * f.width * 0.07);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(f.angle + side * 0.18);
    ctx.beginPath();
    ctx.ellipse(0, 0, f.width * 0.13, f.width * 0.45, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = f.width * 0.02;
    ctx.strokeStyle = '#B4B2A9';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, f.width * 0.03, f.width * 0.06, f.width * 0.33, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#F4C0D1';
    ctx.fill();
    ctx.restore();
  }
  // 볼터치
  for (const c of [f.cheekL, f.cheekR]) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, f.width * 0.09, f.width * 0.055, f.angle, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(237,147,177,0.55)';
    ctx.fill();
  }
}

// 얼굴 좌표는 유지하고 각 스티커의 크기만 변경합니다.
function drawSticker(ctx, f, filter) {
  filter.draw(ctx, {...f, width:f.width * CONFIG.stickerScale});
}

function emoji(ctx, text, point, size, angle) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(angle);
  ctx.font = size + 'px "Segoe UI Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// ---------- 필터 목록 ----------
const FILTERS = [
  { id: 'none', name: '없음', icon: '🙂', draw: () => {} },
  {
    id: 'crown', name: '왕관', iconKey: 'crown',
    draw: (ctx, f) => drawOnHead(ctx, f, 'crown', move(f.top, f.up, f.height * 0.08), f.width * 0.85),
  },
  { id: 'cat', name: '고양이', iconKey: 'cat', draw: drawCat },
  { id: 'bunny', name: '토끼', iconKey: 'rabbit', draw: drawBunny },
  {
    id: 'sunglasses', name: '선글라스', iconKey: 'sunglasses',
    draw: (ctx, f) => {
      const c = move(f.eyeMid, f.up, -f.height * 0.02);
      drawImg(ctx, 'sunglasses', c.x, c.y, f.width * 1.1, f.angle);
    },
  },
  {
    id: 'sprout', name: '새싹', iconKey: 'seedling',
    draw: (ctx, f) => drawOnHead(ctx, f, 'seedling', move(f.top, f.up, f.height * 0.04), f.width * 0.5),
  },
  {
    id: 'heart', name: '하트 볼', iconKey: 'heart',
    draw: (ctx, f) => {
      drawImg(ctx, 'heart', f.cheekL.x, f.cheekL.y, f.width * 0.3, f.angle);
      drawImg(ctx, 'heart', f.cheekR.x, f.cheekR.y, f.width * 0.3, f.angle);
    },
  },
  {
    id: 'water', name: '맑은 물', iconKey: 'rainbow',
    draw: (ctx, f) => {
      const r = move(move(f.top, f.right, f.width * 0.3), f.up, f.height * 0.02);
      drawOnHead(ctx, f, 'rainbow', r, f.width * 0.7);
      drawImg(ctx, 'droplet', f.cheekL.x, f.cheekL.y, f.width * 0.22, f.angle);
      drawImg(ctx, 'droplet', f.cheekR.x, f.cheekR.y, f.width * 0.22, f.angle);
    },
  },
  {
    id: 'ribbon', name: '리본', iconKey: 'ribbon',
    draw: (ctx, f) => {
      const a = move(move(f.top, f.right, f.width * 0.28), f.up, f.height * 0.02);
      drawImg(ctx, 'ribbon', a.x, a.y, f.width * 0.55, f.angle + 0.35);
    },
  },
  {
    id: 'star', name: '반짝 별', iconKey: 'star',
    draw: (ctx, f) => {
      const t = performance.now() / 1000;
      for (let i = 0; i < 5; i++) {
        const ang = t * 0.8 + i * (Math.PI * 2 / 5);
        const c = move(move(f.top, f.up, f.height * 0.12 + Math.sin(ang) * f.height * 0.05),
          f.right, Math.cos(ang) * f.width * 0.6);
        drawImg(ctx, 'star', c.x, c.y, f.width * 0.2, 0);
      }
    },
  },
];

// 얼굴 크기와 기울기에 맞춰 모자와 뿔을 이마에 고정합니다.
function holidayHead(ctx,f,reindeer) {
  if (f.width<=0) return;
  ctx.save();
  ctx.translate(f.top.x,f.top.y);
  ctx.rotate(f.angle);
  ctx.scale(f.width,f.width);
  ctx.lineCap='round';
  ctx.lineJoin='round';
  if (reindeer) {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      ctx.beginPath();
      ctx.moveTo(.17,.03);
      ctx.quadraticCurveTo(.37,-.16,.29,-.44);
      ctx.moveTo(.30,-.19);
      ctx.quadraticCurveTo(.45,-.23,.46,-.33);
      ctx.moveTo(.31,-.31);
      ctx.lineTo(.21,-.39);
      ctx.lineWidth=.075;
      ctx.strokeStyle='#72361e';
      ctx.stroke();
      ctx.lineWidth=.043;
      ctx.strokeStyle='#d88a42';
      ctx.stroke();
      ctx.restore();
    }
  } else {
    const red=ctx.createLinearGradient(-.33,0,.38,0);
    red.addColorStop(0,'#ff5751');
    red.addColorStop(1,'#b8082e');
    ctx.fillStyle=red;
    ctx.strokeStyle='#971535';
    ctx.lineWidth=.012;
    ctx.beginPath();
    ctx.moveTo(-.34,0);
    ctx.bezierCurveTo(-.25,-.56,.24,-.67,.44,-.18);
    ctx.lineTo(.25,-.26);
    ctx.lineTo(.35,0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle='white';
    ctx.strokeStyle='#d6deef';
    ctx.beginPath();
    ctx.roundRect(-.38,-.085,.76,.15,.075);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(.43,-.18,.098,0,Math.PI*2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  if (reindeer) emoji(ctx,'🔴',f.nose,f.width*.16,f.angle);
}
const holidays = [
  {id:'santa',name:'산타 모자',icon:'🎅',draw:(ctx,f)=>holidayHead(ctx,f,false)},
  {id:'rudolph',name:'루돌프',icon:'🦌',draw:(ctx,f)=>holidayHead(ctx,f,true)}
];
const extras = [
  ['tree','트리','🎄'], ['present','선물 상자','🎁','side'],
  ['bells','징글벨','🔔','pair'], ['snowman','눈사람','⛄'],
  ['cookies','쿠키 볼','🍪','pair'], ['sleigh','썰매','🛷'],
  ['robot','AI 로봇','🤖'], ['ufo','우주선','🛸'], ['dino','공룡','🦖'],
  ['hat','마술사','🎩'], ['unicorn','유니콘','🦄'], ['whale','고래','🐳'],
  ['frog','개구리','🐸'], ['panda','판다','🐼'], ['cake','생일','🎂'],
  ['butterfly','나비','🦋','side'], ['flower','해바라기','🌻','side'],
  ['cherry','체리','🍒','side'], ['bow','벚꽃 볼','🌸','pair'],
  ['fire','불꽃 볼','🔥','pair'], ['snow','눈꽃 볼','❄️','pair'],
  ['peach','복숭아 볼','🍑','pair'], ['bolt','번개 볼','⚡','pair'],
  ['clown','빨간 코','🔴','nose']
];
for (const [id,name,icon,place] of extras) {
  FILTERS.push({id,name,icon,draw(ctx,f) {
    if (place === 'pair') {
      for (const p of [f.cheekL,f.cheekR]) emoji(ctx,icon,p,f.width*.21,f.angle);
    } else if (place === 'nose') {
      emoji(ctx,icon,f.nose,f.width*.19,f.angle);
    } else if (place === 'side') {
      emoji(ctx,icon,move(f.top,f.right,f.width*.27),f.width*.36,f.angle+.25);
    } else {
      emoji(ctx,icon,move(f.top,f.up,f.width*.25),f.width*.55,f.angle);
    }
  }});
}
// 계절 스티커를 '없음' 바로 다음에 모아 표시합니다.
const holidayIds = new Set(['tree','present','bells','snowman','cookies','sleigh']);
const ordered = [FILTERS[0], ...holidays, ...FILTERS.filter(f=>holidayIds.has(f.id)),
  ...FILTERS.slice(1).filter(f=>!holidayIds.has(f.id))];
return { FILTERS:ordered, loadStickers, getImage, faceInfo, drawSticker };
})();
