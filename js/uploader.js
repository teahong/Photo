const BoothUpload = (() => {
'use strict';
// 학년/반/번호/별명과 인쇄한 사진을 GAS로 보냅니다.
// 인터넷이 끊겨도 인쇄는 되고, 보내지 못한 기록은 모아 두었다가 다시 보냅니다.

const queue = [];
let sending = false;
let onStatus = () => {};

function setStatusHandler(fn) { onStatus = fn; report(); }

function report() {
  if (!CONFIG.gasUrl) onStatus('구글 저장 꺼짐 · 인쇄만 가능');
  else if (CONFIG.ticket && CONFIG.ticket.expires < Date.now()+300000) onStatus('선생님 · 구글 연결 갱신 필요 · 대기 ' + queue.length + '건');
  else if (queue.length) onStatus(`구글 저장 대기 ${queue.length}건`);
  else onStatus('구글 저장 준비됨');
}

function saveRecord(record) {
  if (!CONFIG.gasUrl) { report(); return; }
  queue.push({ ...record, savedAt: new Date().toISOString() });
  report();
  flush();
}

async function flush() {
  if (sending || !queue.length) return;
  sending = true;
  while (queue.length) {
    try {
      // text/plain으로 보내야 브라우저가 사전 요청(CORS preflight) 없이 GAS로 보냄
      const auth = CONFIG.ticket ? {ticket:CONFIG.ticket} : {token:CONFIG.gasToken};
      const res = await fetch(CONFIG.gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({...queue[0], ...auth}),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || '저장 실패');
      queue.shift();
      report();
    } catch (e) {
      console.warn('구글 저장 실패, 30초 뒤 다시 시도:', e);
      onStatus(`구글 저장 실패 (대기 ${queue.length}건, 30초 뒤 다시 시도)`);
      sending = false;
      setTimeout(flush, 30000);
      return;
    }
  }
  sending = false;
}

// 창을 닫으려 할 때 아직 못 보낸 기록이 있으면 알림
window.addEventListener('beforeunload', (e) => {
  if (queue.length) { e.preventDefault(); e.returnValue = ''; }
});

return { saveRecord, setStatusHandler, report };
})();
