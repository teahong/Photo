const BoothBackgrounds = (() => {
'use strict';
const themes = [
  ['원래 배경'],
  ['산타 마을','#182664','#ed91ac','#f9fcff','🎅','🏠','🎄','village'],
  ['트리 숲','#064b44','#36aa91','#edfffa','🎄','🎄','🎁','forest'],
  ['선물 파티','#961734','#ff846b','#fff2cf','🎁','🧸','🍬','party'],
  ['맑은 물','#53caff','#d3fcff','#16b3cf','🐬','🫧','🐠'],
  ['우주 여행','#141850','#6c48bb','#482987','🪐','🚀','🌙'],
  ['벚꽃 동산','#ffafcd','#fff3db','#ff94b5','🌸','🦋','🌷'],
  ['AI 세상','#153a85','#19c5ca','#185893','🤖','💡','⚙️','circuit'],
  ['무지개','#5ac7ff','#fff8bf','#fafcff','🌈','☁️','🎈'],
  ['눈꽃 나라','#778feb','#e7ffff','#ffffff','❄️','☃️','🎄'],
  ['공룡 숲','#6be5c9','#fff9be','#57c48d','🦕','🌴','🦖'],
  ['달콤 나라','#c391ff','#ffe5fa','#f989bf','🍭','🍩','🍬']
];
function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
function scene(index,size) {
  const c = canvas(size), ctx = c.getContext('2d');
  ctx.scale(size/1080,size/1080);
  const [,a,b,d,left,right,extra,style] = themes[index];
  const grad = ctx.createLinearGradient(0,0,0,1000);
  grad.addColorStop(0,a);
  grad.addColorStop(1,b);
  ctx.fillStyle = grad;
  ctx.fillRect(0,0,1080,1080);
  for (let i=0;i<75;i++) {
    const x = (i*379+29)%1080, y = (i*i*73+21)%1080;
    ctx.fillStyle = i%3 ? '#ffffff70' : '#ffffffbb';
    ctx.beginPath();
    if (style==='circuit') ctx.rect(x,y,16,16);
    else ctx.arc(x,y,3+i%8,0,2*Math.PI);
    ctx.fill();
  }
  if (style==='circuit') {
    ctx.strokeStyle='#96fff866';
    ctx.lineWidth=4;
    for (let i=0;i<10;i++) {
      ctx.beginPath();
      ctx.moveTo(i*120,0);
      ctx.lineTo(i*120,220+i*40);
      ctx.lineTo(i*120-90,310+i*40);
      ctx.lineTo(i*120-90,1080);
      ctx.stroke();
    }
  }
  for (let i=0;i<3;i++) {
    ctx.fillStyle=d;
    ctx.globalAlpha=.42+i*.27;
    ctx.beginPath();
    ctx.moveTo(0,1080);
    for (let x=0;x<=1080;x+=5) ctx.lineTo(x,675+i*135+Math.sin(x/155+i*3)*70);
    ctx.lineTo(1080,1080);
    ctx.fill();
  }
  ctx.globalAlpha=1;
  ctx.textBaseline='middle';
  ctx.textAlign='center';
  if (style && style!=='circuit') {
    // 전구 아래 양옆으로 장식을 배치해 가운데 얼굴이 가리지 않게 합니다.
    const yAt=x=>20+84*Math.sin(x*Math.PI/540)**2;
    ctx.save();
    ctx.strokeStyle='#243337';
    ctx.lineWidth=6;
    ctx.beginPath();
    for(let x=0;x<=1080;x+=4) ctx.lineTo(x,yAt(x));
    ctx.stroke();
    for(let x=30,i=0;x<1080;x+=60,i++) {
      ctx.fillStyle=ctx.shadowColor=['#ffe35a','#ff5c69','#99fff0','#fff3c5'][i%4];
      ctx.shadowBlur=size*.025;
      ctx.beginPath();
      ctx.ellipse(x,yAt(x)+15,11,17,0,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    const ornaments = {
      village:[[left,160,285,225],['🌙',943,235,144],['🦌',925,490,182],
        [extra,75,650,150],[right,160,818,252],[extra,937,802,305]],
      forest:[['⭐',145,219,126],['❄️',941,252,136],[left,140,496,363],
        [right,945,603,400],[extra,102,851,180],['☃️',905,900,175]],
      party:[['🔔',160,258,165],[extra,950,274,145],['🍭',75,561,135],
        [right,908,654,280],[left,145,826,280],[left,982,907,175]]
    };
    for (const [icon,x,y,w] of ornaments[style]) {
      ctx.font=w+'px "Segoe UI Emoji",sans-serif';
      ctx.fillText(icon,x,y);
    }
    return c;
  }
  for (const [icon,x,y,w] of [[left,165,195,220],[right,920,340,202],[extra,112,785,145],[extra,965,95,90],[left,960,917,135],[right,60,475,80]]) {
    ctx.font=w+'px "Segoe UI Emoji",sans-serif';
    ctx.fillText(icon,x,y);
  }
  return c;
}

const sample=canvas(256), mask=canvas(256);
const sampleCtx=sample.getContext('2d'), maskCtx=mask.getContext('2d');
const pixels=maskCtx.createImageData(256,256);
// 인물과 스티커는 선명하게 유지하고 분리 마스크의 경계만 부드럽게 합니다.
const rowBlur=new Float32Array(256*256);
function softenMask(values, reuse) {
  const alpha=pixels.data;
  for (let y=0;y<256;y++) {
    const left=y*256, right=left+255;
    for (let i=left;i<=right;i++) {
      const confidence=(values[Math.max(left,i-2)] + 4*values[Math.max(left,i-1)]
        + 6*values[i] + 4*values[Math.min(right,i+1)] + values[Math.min(right,i+2)])/16;
      rowBlur[i]=confidence;
    }
  }
  for (let y=0;y<256;y++) {
    const a=Math.max(0,y-2)*256, b=Math.max(0,y-1)*256;
    const c=y*256, d=Math.min(255,y+1)*256, e=Math.min(255,y+2)*256;
    for (let x=0;x<256;x++) {
      const p=(rowBlur[a+x]+4*rowBlur[b+x]+6*rowBlur[c+x]+4*rowBlur[d+x]+rowBlur[e+x])/16;
      const t=Math.min(1,Math.max(0,(p-.08)/.84));
      const next=255*t*t*(3-2*t);
      const k=(c+x)*4+3;
      // 작은 흔들림만 완화하고 크게 움직인 부분은 즉시 새 값으로 바꿉니다.
      const diff=alpha[k]-next;
      alpha[k]=reuse ? next+diff*.42*Math.max(0,1-Math.abs(diff)/90) : next;
    }
  }
  maskCtx.putImageData(pixels,0,0);
}
// null은 미선택, 0은 학생이 직접 고른 원래 배경입니다.
let model, loading, active=null, backdrop, last=0, valid=false;
const list=document.getElementById('bg-list');
const shoot=document.getElementById('btn-shoot');
function select(index) {
  active=index;
  valid=false;
  last=0;
  backdrop=index ? scene(index,1080) : null;
  Array.from(list.children).forEach((button,i)=>{
    button.classList.toggle('on',i===index);
    button.setAttribute('aria-pressed',i===index);
  });
}
function build(base) {
  themes.forEach(([title],i)=>{
    const button=document.createElement('button');
    const icon=i ? scene(i,160) : document.createElement('span');
    if (!i) {icon.className='ico';icon.textContent='📷';}
    button.append(icon,document.createTextNode(title));
    button.onclick=async()=>{
      select(i);
      if (!i || model) return;
      shoot.disabled=true;
      try {
        loading ||= (async()=>{
          const {ImageSegmenter,FilesetResolver}=await import(base+'/vision_bundle.mjs');
          const files=await FilesetResolver.forVisionTasks(base+'/wasm');
          model=await ImageSegmenter.createFromOptions(files,{
            baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite'},
            runningMode:'VIDEO',outputCategoryMask:false,outputConfidenceMasks:true
          });
        })();
        await loading;
      } catch(e) {
        loading=null;
        if (active) fail(e);
      }
    };
    list.append(button);
  });
  select(null);
}
let errorUntil=0;
function fail(e) {
  console.warn('배경 합성 실패',e);
  select(null);
  errorUntil=performance.now()+5000;
}
function draw(ctx) {
  if (!active) return performance.now()<errorUntil ? '배경을 불러오지 못해 원래 배경으로 돌아왔어요.' : '';
  if (!model) return 'AI 배경 준비 중… 원래 배경을 누르면 취소돼요.';
  const now=performance.now();
  try {
    if (!valid || now-last>40) {
      sampleCtx.drawImage(ctx.canvas,0,0,256,256);
      model.segmentForVideo(sample,now,result=>{
        const masks=result.confidenceMasks;
        const values=masks[masks.length-1].getAsFloat32Array();
        if (values.length!==256*256) throw Error('mask size');
        softenMask(values, valid && now-last<150);
        valid=true;
      });
      last=now;
    }
    ctx.save();
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(mask,0,0,1080,1080);
    ctx.globalCompositeOperation='destination-over';
    ctx.drawImage(backdrop,0,0);
    ctx.restore();
  } catch(e) {fail(e);}
  return '';
}
return {build,draw,chosen:()=>active!==null,ready:()=>!active||valid,
  reset:()=>{select(null);errorUntil=0;list.scrollTop=0;}};
})();
