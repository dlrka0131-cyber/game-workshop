// 연습 모드에서만 쓰는 예시 데이터
import * as api from './api.js';
import { composeNumbers } from './items.js';
const { S } = api;
const mk = (title, intro, win, lose, control, nums, harder, scene) => ({ title, nums, answers:{ intro, win, lose, control, numbers:composeNumbers(nums), harder, scene } });
const LIST = [
  [2, mk('우주 쓰레기 청소', '우주선을 움직여 떠다니는 깡통을 모으는 게임', '60초 안에 깡통 20개를 모으면 이긴다', '운석에 3번 부딪히면 끝난다', '화살표 키를 누르면 그 방향으로 움직인다', { time:60, goal:20, goalUnit:'개', lives:3, xname:'운석 수', x:4, xunit:'개' }, '15초마다 운석이 1개씩 늘어난다', '깡통 10개를 모으면 우주선 색이 노랑으로 바뀐다')],
  [3, mk('계단 오르는 두부', '두부가 부서지지 않게 계단을 올라가는 게임', '계단 30칸을 올라가면 이긴다', '2번 떨어지면 두부가 부서져서 진다', '스페이스 키를 누르면 한 칸 뛰어오른다', { time:0, goal:30, goalUnit:'단계', lives:2, xname:'한 번에 뛰는 높이', x:1, xunit:'칸' }, '10칸을 오를 때마다 계단이 더 좁아진다', '끝까지 오르면 두부가 총알처럼 3번 튀어 오른다')],
];
function picture(t) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 640, 400); g.strokeStyle = '#1d2b2a'; g.lineWidth = 4; g.strokeRect(20, 20, 600, 360); g.strokeRect(40, 36, 150, 24);
  for (let i = 0; i < 6; i++) { g.fillStyle = ['#f7c821', '#2b6fd6', '#e0392e'][i % 3]; g.beginPath(); g.arc(110 + i * 85, 220 + (i % 2) * 70, 28, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = '#1d2b2a'; g.font = '700 26px sans-serif'; g.fillText(t, 220, 58); return c.toDataURL('image/webp', .8);
}
export async function seed() {
  if (S.mode !== 'local') throw new Error('연습 모드에서만 쓸 수 있어요.');
  if ((await S.list('classes')).some(c => c.id === 'practice')) throw new Error('이미 연습반이 있어요. 비밀번호는 모두 123456이에요.');
  await S.commit([{ t:'set', col:'classes', id:'practice', data:{ name:'연습반', seats:{} } }]);
  const cls = { id:'practice', seats:{} };
  for (const [i, n] of ['반달', '고래', '연필', '구름', '단추'].entries()) await api.makeStudent(cls, i + 1, n, '123456');
  for (const [num, d] of LIST) {
    const a = (await S.list('accounts', [['studentId', '==', 'practice-' + num]]))[0];
    await S.commit([{ t:'set', col:'proposals', id:a.studentId + '_1', data:{ ...d, studentId:a.studentId, classId:a.classId, author:a.author, n:1, status:'submitted', round:1, reviews:{}, submittedAt:Date.now() + num, savedAt:Date.now() } },
      { t:'set', col:'drawings', id:a.studentId + '_1', data:{ studentId:a.studentId, data:picture(d.title), updatedAt:Date.now() } }]);
  }
}
