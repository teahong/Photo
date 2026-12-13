const BoothCard = (() => {
'use strict';
// 엽서(100×148mm, 300dpi) 한 장을 그립니다.
const { getImage } = BoothFilters;

const CARD_W = 1181;   // 100mm
const CARD_H = 1748;   // 148mm

let logoImg = null;
function loadLogo() {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { logoImg = img; resolve(); };
    img.onerror = () => { console.warn('교표를 못 불러옴, 학교 이름 글자로 대신함'); resolve(); };
    img.src = location.protocol === 'file:' ? BOOTH_LOGO : CONFIG.schoolLogo;
  });
}

function loadDataUrl(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitFont(ctx, text, maxSize, maxWidth) {
  let size = maxSize;
  do {
    ctx.font = `${size}px Jua, 'Malgun Gothic', sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  } while (size > 30);
  return size;
}

function todayText() {
  const d = new Date();
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}

// 선택 순서대로 엽서 한 장에 배치합니다. 빈칸은 미리보기 전용입니다.
async function composeCard(sources, nickname, cuts = sources.length) {
  await document.fonts.load('100px Jua').catch(() => {});
  const photos = await Promise.all(sources.map(loadDataUrl));
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d');

  // 배경
  ctx.fillStyle = '#E6F1FB';
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // 물방울 무늬
  ctx.fillStyle = 'rgba(55,138,221,0.10)';
  for (const [x, y, r] of [[90, 90, 70], [1100, 140, 90], [60, 1600, 80], [1130, 1650, 60], [1040, 40, 30]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // 모서리 스티커
  const star = getImage('star'), drop = getImage('droplet');
  if (star) ctx.drawImage(star, 60, 70, 110, 110);
  if (drop) ctx.drawImage(drop, CARD_W - 170, 70, 110, 110);

  // 행사 이름
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#185FA5';
  fitFont(ctx, CONFIG.eventLine1, 68, 820);
  ctx.fillText(CONFIG.eventLine1, CARD_W / 2, 150);
  ctx.fillStyle = '#0C447C';
  fitFont(ctx, CONFIG.eventLine2, 118, 1000);
  ctx.fillText(CONFIG.eventLine2, CARD_W / 2, 268);

  // 사진 (흰 테두리 + 둥근 모서리)
  const px = 70, py = 310, ps = CARD_W - 140;
  const photoGap = 25;
  const side = cuts === 1 ? ps : (ps-photoGap)/2;
  const strip = cuts === 2;
  if (strip) {
    ctx.fillStyle = '#193968';
    roundRect(ctx, (CARD_W-side)/2-78, py-18, side+156, ps+36, 32);
    ctx.fill();
    ctx.fillStyle = '#E6F1FB';
    for (const edge of [-1,1]) {
      const x = CARD_W/2 + edge*(side/2+42);
      for (let i=0;i<16;i++) {
        roundRect(ctx,x-16,py+9+i*65,32,43,7);
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = '#fff';
    roundRect(ctx, px-14, py-14, ps+28, ps+28, 48);
    ctx.fill();
  }
  for (let i=0;i<cuts;i++) {
    const x = strip ? (CARD_W-side)/2 : px+(i%2)*(side+photoGap);
    const y = py+(strip ? i : Math.floor(i/2))*(side+photoGap);
    ctx.save();
    roundRect(ctx,x,y,side,side,cuts===1 ? 36 : 18);
    ctx.clip();
    if (photos[i]) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(photos[i],x,y,side,side);
    } else {
      ctx.fillStyle = '#d8ecff';
      ctx.fillRect(x,y,side,side);
      ctx.fillStyle = '#205ae1';
      ctx.font = '90px Jua, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('+',x+side/2,y+side/2);
    }
    ctx.restore();
  }

  // 별명 (초록 알약 모양)
  const nick = nickname.trim();
  const pillY = py + ps + 40;
  const size = fitFont(ctx, nick, 84, 900);
  const tw = ctx.measureText(nick).width;
  const pillH = size + 44, pillW = tw + 110;
  ctx.fillStyle = '#1D9E75';
  roundRect(ctx, (CARD_W - pillW) / 2, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.fillText(nick, CARD_W / 2, pillY + pillH / 2 + 4);

  // 교표(또는 학교 이름)와 날짜
  const rowY = pillY + pillH + 30;
  ctx.textBaseline = 'middle';
  ctx.font = `44px Jua, 'Malgun Gothic', sans-serif`;
  const date = todayText();
  const dateW = ctx.measureText(date).width;
  const gap = 36;
  if (logoImg) {
    const lh = 76, lw = lh * logoImg.width / logoImg.height;
    const total = lw + gap + dateW;
    const x0 = (CARD_W - total) / 2;
    ctx.drawImage(logoImg, x0, rowY, lw, lh);
    ctx.fillStyle = '#185FA5';
    ctx.textAlign = 'left';
    ctx.fillText(date, x0 + lw + gap, rowY + lh / 2 + 2);
  } else {
    ctx.fillStyle = '#185FA5';
    ctx.textAlign = 'center';
    ctx.fillText(`${CONFIG.schoolName} · ${date}`, CARD_W / 2, rowY + 38);
  }

  return c.toDataURL('image/jpeg', 0.92);
}

return { composeCard, loadLogo };
})();
