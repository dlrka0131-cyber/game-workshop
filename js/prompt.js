// 승인된 기획서와 수정 요청을 AI에게 그대로 붙여 넣을 수 있는 글로 바꿉니다.
import { PROPOSAL, REQUEST, answerText } from './items.js';
const COMMON = `[꼭 지킬 것]
- HTML 파일 하나로 만들어 주세요. CSS와 자바스크립트를 모두 그 안에 넣고, 바깥 파일이나 인터넷 주소는 불러오지 마세요.
- 파일 크기는 800KB보다 작게 해 주세요.
- 학교 컴퓨터(PC)에서 마우스와 키보드로 합니다. 화면은 16:9 틀에 꽉 차게, 창 크기가 달라져도 잘리지 않게 해 주세요.
- localStorage, 쿠키, alert, confirm, prompt는 쓰지 마세요. (막힌 틀 안에서 실행됩니다)
- 시작 화면, 게임 화면, 결과 화면이 있고 결과 화면에서 다시 시작할 수 있어야 합니다.
- 한 판이 끝날 때마다(이겼을 때와 졌을 때 모두) 이 코드를 한 번 실행해 주세요: parent.postMessage('game-workshop:end', '*');
- 초등학생이 합니다. 화면의 글은 모두 한글로 쓰고, 피나 죽는 장면은 넣지 마세요. 부딪히면 튕겨 나가거나 사라지게 해 주세요.
- 기획서에 없는 기능은 더하지 마세요.`;
export const newGame = p => `초등학생이 쓴 게임 기획서입니다. 이 기획서대로 웹 게임을 만들어 주세요.

[게임 이름] ${p.title}
${PROPOSAL.filter(i => i.type !== 'drawing').map(i => `[${i.name}] ${answerText(i, p)}`).join('\n')}
[화면 그림] 함께 올린 그림처럼 배치해 주세요. 그림은 학생이 직접 그렸습니다.

${COMMON}`;
export const update = (g, v, reqs) => `함께 올린 HTML 파일은 "${g.title}" 게임의 v${g.version}입니다. 아래 수정 요청만 반영해서 v${v}를 만들어 주세요. 요청하지 않은 것은 그대로 두세요.

${reqs.map((r, i) => `[수정 요청 ${i + 1}]\n${REQUEST.map(it => `- ${it.name}: ${r.answers[it.k]}`).join('\n')}`).join('\n\n')}

다 고친 뒤에 요청마다 "나빠질 수 있는 점"이 실제로 생기지 않는지 살펴보고, 무엇을 어떤 숫자로 바꿨는지 짧게 알려 주세요.

${COMMON}`;
