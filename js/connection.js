(async () => {
  'use strict';
  if (CONFIG.gasUrl && CONFIG.gasToken) return;
  const button = document.getElementById('connect-school');
  const picker = document.getElementById('school-file');
  const notice = document.getElementById('storage-notice');
  const start = document.getElementById('btn-start');
  const original = notice.innerHTML;
  notice.textContent = '지금은 인쇄만 할 수 있어요. 학교 구글 드라이브에는 저장되지 않아요.';
  const dialog = document.getElementById('booth-login');
  const key = document.getElementById('booth-key');
  const submit = document.getElementById('booth-submit');
  const error = document.getElementById('booth-error');
  const storageKey = 'booth-ticket-v1';
  let expiryTimer;

  async function activate({url,ticket}) {
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)
      || !ticket || ticket.expires < Date.now()+300000) throw Error();
    const response = await fetch(url,{
      method:'POST', credentials:'omit', signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:'check',ticket})
    });
    const data = await response.json();
    if (!data.ok || data.service !== 'cheongcheon-photo-v1') throw Error();
    CONFIG.gasUrl = url;
    CONFIG.ticket = ticket;
    try { sessionStorage.setItem(storageKey,JSON.stringify({url,ticket})); } catch {}
    notice.innerHTML = original;
    button.hidden = true;
    clearTimeout(expiryTimer);
    expiryTimer = setTimeout(() => {
      button.hidden = false;
      button.textContent = '선생님 · 연결 갱신';
      BoothUpload.report();
    },ticket.expires-Date.now()-300000);
    BoothUpload.report();
  }

  async function useServer() {
    button.hidden = false;
    button.onclick = () => {
      error.textContent = '';
      dialog.showModal();
      key.focus();
    };
    document.getElementById('booth-cancel').onclick = () => dialog.close();
    dialog.onclose = () => { key.value = ''; };
    document.getElementById('booth-form').onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const body = JSON.stringify({key:key.value.trim()});
      key.value = '';
      submit.disabled = start.disabled = true;
      error.textContent = '학교 구글 연결 확인 중…';
      try {
        const response = await fetch('/api/booth',{
          method:'POST', headers:{'Content-Type':'application/json'},
          body, signal:AbortSignal.timeout(15000)
        });
        if (response.status === 403) {
          error.textContent = '행사용 연결 키를 확인해 주세요.';
          return;
        }
        if (!response.ok) throw Error();
        await activate(await response.json());
        dialog.close();
        alert('학교 구글 드라이브에 연결했습니다. 이 탭에서 10시간 동안 사용할 수 있어요.');
      } catch {
        error.textContent = '연결 실패 · GAS 새 버전 배포와 Vercel 환경 변수를 확인하세요.';
      } finally { submit.disabled = start.disabled = false; }
    };
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) await activate(JSON.parse(saved));
    } catch {
      try { sessionStorage.removeItem(storageKey); } catch {}
    }
  }

  let setupHint = '';
  if (location.protocol === 'https:') {
    start.disabled = true;
    try {
      const response = await fetch('/api/booth',{cache:'no-store',signal:AbortSignal.timeout(10000)});
      const data = response.ok && await response.json();
      if (data.configured) {
        await useServer();
        return;
      }
      const notes = [];
      if (data.missing?.length) notes.push('배포에 누락된 항목 · ' + data.missing.join(', '));
      if (data.invalid?.length) notes.push('값을 확인할 항목 · ' + data.invalid.join(', '));
      if (notes.length) setupHint = notes.join('\n') + '\nVercel 설정을 확인하고 Production에 다시 배포해 주세요.\n\n';
    } catch {
      // 서버 인증을 사용하지 않는 배포는 기존 파일 연결 방식을 유지합니다.
    } finally { start.disabled = false; }
  }
  button.hidden = false;
  button.onclick = () => {
    if (confirm(setupHint + '대신 이 PC의 js → config.js 파일로 연결할까요?')) picker.click();
  };
  picker.onchange = async () => {
    const file = picker.files[0];
    picker.value = '';
    if (!file) return;
    start.disabled = button.disabled = true;
    button.textContent = '연결 확인 중…';
    try {
      if (file.size > 30000 || file.name !== 'config.js') throw Error();
      const text = await file.text();
      const url = text.match(/^\s*gasUrl:\s*'(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec)'/m)?.[1];
      const token = text.match(/^\s*gasToken:\s*'([\w-]{32,128})'/m)?.[1];
      if (!url || !token) throw Error();
      const response = await fetch(url, {
        method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(20000),
        headers: {'Content-Type':'text/plain;charset=utf-8'},
        body: JSON.stringify({action:'check',token})
      });
      const data = await response.json();
      if (!data.ok || data.service !== 'cheongcheon-photo-v1') throw Error();
      CONFIG.gasUrl = url;
      CONFIG.gasToken = token;
      notice.innerHTML = original;
      button.hidden = true;
      BoothUpload.report();
      alert('학교 구글 드라이브에 연결했습니다. 새로고침하면 다시 연결해 주세요.');
    } catch {
      alert('연결을 확인하지 못했습니다. 학교 부스의 js/config.js 파일과 GAS 배포 권한을 확인하세요.');
    } finally {
      start.disabled = button.disabled = false;
      button.textContent = '선생님 · 구글 연결';
    }
  };
})();
