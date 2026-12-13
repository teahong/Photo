/**
 * 청천 AI 포토부스 - 기록 저장용 Google Apps Script
 *
 * 독립 Apps Script 프로젝트 또는 시트에 연결된 프로젝트에서 setup을 한 번 실행합니다.
 * - 시트: 저장 시각, 학년, 반, 번호, 별명, 사진 링크
 * - 사진: 구글 드라이브의 "청천 AI 포토부스 사진" 폴더
 */

// 연결 도우미의 코드 복사 버튼을 쓰면 자동으로 채워집니다.
const TOKEN = '여기에-비밀-토큰을-쓰세요';

const SHEET_NAME = '포토부스 기록';
const FOLDER_NAME = '청천 AI 포토부스 사진';

function validTicket(ticket) {
  if (!ticket || !Number.isSafeInteger(ticket.expires) || typeof ticket.signature !== 'string') return false;
  const remaining = ticket.expires - Date.now();
  if (remaining <= 0 || remaining > 10 * 3600000 + 60000) return false;
  const signature = Utilities.base64Encode(Utilities.computeHmacSha256Signature(
    'photo-upload-v1:' + ticket.expires, TOKEN));
  if (ticket.signature.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < signature.length; i++) diff |= signature.charCodeAt(i) ^ ticket.signature.charCodeAt(i);
  return diff === 0;
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (TOKEN.length < 32 || (data.token !== TOKEN && !validTicket(data.ticket)))
      return reply({ ok: false, error: '토큰을 설정하고 확인하세요' });
    if (data.action === 'check') {
      const sheet = getSheet();
      const folder = getFolder();
      if (folder.isTrashed() || !sheet.getLastRow()) throw new Error('저장소 확인 실패');
      return reply({ ok: true, service: 'cheongcheon-photo-v1' });
    }

    const grade = Number(data.grade), cls = Number(data.cls), number = Number(data.number);
    const nickname = String(data.nickname || '').slice(0, 20);
    if (![grade, cls, number].every(n => Number.isInteger(n) && n > 0) || grade > 6 || !nickname)
      return reply({ ok: false, error: '빠진 정보가 있음' });
    if (typeof data.image !== 'string' || data.image.length > 8000000 ||
        !data.image.startsWith('data:image/jpeg;base64,/9j/'))
      return reply({ ok: false, error: 'JPEG 사진을 확인하세요' });

    // 사진 저장
    let url = '';
    if (data.image && data.image.indexOf('data:image/jpeg;base64,') === 0) {
      const bytes = Utilities.base64Decode(data.image.split(',')[1]);
      const stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd-HHmmss');
      const name = `${stamp}_${Utilities.getUuid().slice(0,8)}.jpg`;
      const file = getFolder().createFile(Utilities.newBlob(bytes, 'image/jpeg', name));
      url = file.getUrl();
    }

    // 시트 기록
    const savedAt = data.savedAt ? new Date(data.savedAt) : new Date();
    getSheet().appendRow([savedAt, grade, cls, number, nickname.startsWith('=') ? "'" + nickname : nickname, url]);

    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: 'setup 실행 및 드라이브·시트 권한을 확인하세요.' });
  }
}

// 주소를 브라우저로 열었을 때 동작 확인용
function doGet() {
  return reply({ ok: true, message: '포토부스 저장 스크립트가 동작 중이에요.' });
}

function getSheet() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('Apps Script 편집기에서 setup을 먼저 실행하세요.');
  const ss = SpreadsheetApp.openById(id);
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(['저장 시각', '학년', '반', '번호', '별명', '사진']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function getFolder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  const folder = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// 처음 한 번 실행해서 권한을 허용하고, 시트와 폴더를 만들어 둡니다.
function setup() {
  if (TOKEN.length < 32) throw new Error('연결 도우미에서 복사한 코드를 사용하세요.');
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  let ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    ss = SpreadsheetApp.create('2026 청천 AI 포토부스 기록');
    ss.setSpreadsheetTimeZone('Asia/Seoul');
    const sheet = ss.getSheets()[0];
    sheet.setName(SHEET_NAME);
    sheet.appendRow(['저장 시각', '학년', '반', '번호', '별명', '사진']);
    sheet.setFrozenRows(1);
  }
  props.setProperty('SHEET_ID', ss.getId());
  getSheet();
  const folder = getFolder();
  Logger.log('기록 시트: ' + ss.getUrl());
  Logger.log('준비 완료. 사진 폴더: ' + folder.getUrl());
}
