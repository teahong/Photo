// 행사 전에 선생님이 바꾸는 설정은 모두 여기에 있습니다.
const CONFIG = {
  // 인쇄물 위쪽 행사 이름 (두 줄)
  eventLine1: '2026 맑은 물 청천',
  eventLine2: 'AI교육 페스티벌',

  // 교표가 없거나 불러오지 못할 때 대신 쓰는 학교 이름
  schoolName: '청천초등학교',
  schoolLogo: 'assets/school-logo.png',

  // GAS 웹 앱 주소와 비밀 토큰 (README.md의 "구글 저장 설정" 참고)
  // 주소가 비어 있으면 저장하지 않고 인쇄만 합니다.
  gasUrl: '',
  gasToken: '',

  shotCount: 4,          // 한 명당 직접 찍을 수 있는 최대 장수
  stickerScale: 1.5,     // 얼굴 스티커 크기 배율
  idleResetSeconds: 90,  // 아무 조작이 없으면 처음 화면으로
  doneResetSeconds: 15,  // 인쇄 후 처음 화면으로 돌아가는 시간

  // 드롭다운에 표시할 최대 반 수와 번호
  maxClass: 10,
  maxNumber: 35,
  nicknameMaxLength: 8,

  // 별명에 들어가면 안 되는 낱말 (필요하면 추가하세요)
  bannedWords: ['바보', '멍청', '병신', '시발', '씨발', '개새', '꺼져', '죽어', '미친', '닥쳐'],
};
