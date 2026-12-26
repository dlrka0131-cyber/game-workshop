// 자동 검사 시험: node tests/check.test.mjs
import { PROPOSAL, REQUEST, check, teacherFlags } from '../js/items.js';
import assert from 'node:assert/strict';
const P = k => PROPOSAL.find(i => i.k === k), R = k => REQUEST.find(i => i.k === k);
const run = (it, t, title = '붕어빵 뒤집기') => check(it, { title, answers: { [it.k]: t } });
for (const it of [...PROPOSAL, ...REQUEST]) if (it.ex) assert.ok(run(it, it.ex).ok, '예시가 막힘: ' + it.ex + JSON.stringify(run(it, it.ex).lines));
const bad = [
  ['intro', '총게임 만들어 주세요'], ['intro', '총게임 만들어 주세요 진짜로 부탁드려요'], ['intro', '재미있는 게임을 하고 싶어요 정말로'],
  ['intro', '마인크래프트처럼 블록을 쌓는 게임이에요'], ['intro', 'ㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋ'], ['intro', '아아아아아아아아아아아아아아아아아'],
  ['win', '적을 많이 잡으면 이기는 게임이다'], ['harder', '시간이 갈수록 점점 빨리 떨어지고 어려워진다'],
  ['scene', '손님이 멋지게 좋아하는 모습이 나온다'], ['scene', '적을 죽이면 화면이 빨갛게 변하면서 끝난다'], ['scene', '나머지는 선생님이 알아서 넣으면 됩니다'],
  ['intro', '제 번호는 010-1234-5678 이고 별을 모으는 게임'],
];
for (const [k, t] of bad) assert.ok(!run(P(k), t).ok, '통과되면 안 됨: ' + t);
const good = [
  ['intro', '우주에서 떨어지는 쓰레기를 피하는 우주선 게임'], ['win', '별 20개를 모으면 이긴다. 총 60초이다'],
  ['control', '왼쪽 화살표를 누르면 왼쪽으로 한 칸 움직인다'], ['scene', '공룡이 “저를 구해 주세요!”라고 말하고 두 번 점프한다'],
  ['harder', '10초마다 돌이 1개씩 더 빨리 떨어진다'], ['scene', '토끼가 피하면 당근이 피어나고 종이 한 번 울린다'],
];
for (const [k, t] of good) assert.ok(run(P(k), t).ok, '막히면 안 됨: ' + t + JSON.stringify(run(P(k), t).lines));
assert.ok(!run(R('what'), '시간을 늘리고 싶다 그리고 배경도 바꾸고 싶다').ok);
assert.ok(!run(P('intro'), P('intro').ex, '').ok, '이름 없음');
assert.ok(!check(P('win'), { answers:{ win:P('win').ex } }, { answer:P('win').ex }).ok, '지난번과 같은 답');
assert.deepEqual(teacherFlags('총을 쏘면 칼이 나온다'), ['총', '칼']);
assert.deepEqual(teacherFlags('물총으로 총 10개, 총점'), []);
const n = nums => check(P('numbers'), { nums }).ok;
assert.ok(n({ time:0, goal:10, lives:0, xname:'속도', x:3 })); assert.ok(!n({ time:10, goal:10, lives:3 })); assert.ok(!n({}));
console.log('자동 검사 시험 통과');
