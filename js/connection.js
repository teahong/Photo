(() => {
  'use strict';
  if (CONFIG.gasUrl && CONFIG.gasToken) return;
  const button = document.getElementById('connect-school');
  const picker = document.getElementById('school-file');
  const notice = document.getElementById('storage-notice');
  const start = document.getElementById('btn-start');
  const original = notice.innerHTML;
  notice.textContent = '지금은 인쇄만 할 수 있어요. 학교 구글 드라이브에는 저장되지 않아요.';
  button.hidden = false;
  button.onclick = () => {
    if (confirm('이 PC의 포토부스 폴더에서 js → config.js를 선택하세요. 파일 내용은 실행하지 않으며, 학교 GAS에만 연결을 확인합니다.')) picker.click();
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
