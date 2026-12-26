// 선생님이 고치는 파일입니다. 자세한 순서는 "선생님-할일.md"에 있습니다.

// 사이트 이름: 여기 한 곳만 바꾸면 모든 화면에서 바뀝니다.
export const SITE_NAME = '게임 공작소';

// Firebase 프로젝트 설정입니다. 공개되어도 되는 값이고, 지키는 일은 firestore.rules 가 합니다.
// null 로 바꾸면 모든 곳이 "연습 모드"가 됩니다.
// 연습하기.bat 주소(127.0.0.1)에서는 이 값이 있어도 연습 모드로 열립니다.
export const FIREBASE = {
  apiKey: 'AIzaSyC81Az7QOlqrY57Z4nGYm72lb2gabb1OUk',
  authDomain: 'game-workshop-c645a.firebaseapp.com',
  projectId: 'game-workshop-c645a',
  appId: '1:186212667697:web:d575761d9f5514637d6010'
};

// 처음 시작할 때의 숫자입니다. 그 뒤에는 선생님 화면의 "설정"에서 바꿉니다.
export const DEFAULTS = { weeklyLimit: 3, minPlays: 3, maxVersion: 5 };
