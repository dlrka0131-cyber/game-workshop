// 기획서·수정 요청서의 항목과 자동 검사. min 값은 firestore.rules 의 숫자와 같아야 합니다.
export const PROPOSAL = [
  { k:'intro', name:'한 줄 소개', q:'어떤 게임인가요?', min:15, hint:'누가, 어디에서, 무엇을 하는 게임인지 적어요.', ex:'겨울 포장마차에서 붕어빵이 타기 전에 뒤집는 게임' },
  { k:'win', name:'이기는 조건', q:'어떻게 하면 이기나요?', min:12, num:true, hint:'몇 초, 몇 개, 몇 점처럼 숫자를 꼭 넣어요.', ex:'40초 안에 노릇한 붕어빵 12개를 굽는다' },
  { k:'lose', name:'지는 조건', q:'어떻게 하면 지나요?', min:10, num:true, hint:'게임이 끝나는 순간을 숫자로 적어요.', ex:'붕어빵 3개를 태우면 바로 끝난다' },
  { k:'control', name:'조작 방법', q:'무엇을 누르면 어떻게 움직이나요?', min:12, hint:'마우스나 키보드의 어떤 키인지 적어요.', ex:'붕어빵을 마우스로 한 번 누르면 뒤집힌다' },
  { k:'numbers', name:'게임 속 숫자', q:'게임에 쓸 숫자를 정해요', min:5, num:true, type:'numbers', hint:'시간 제한이나 목숨이 없는 게임이면 0을 적어요.' },
  { k:'drawing', name:'화면 그림', q:'게임 화면을 그려요', type:'drawing', hint:'무엇이 어디에 있는지 알 수 있게 그려요. 종이에 그린 사진을 올려도 돼요.' },
  { k:'harder', name:'점점 어려워지는 방법', q:'게임이 어떻게 어려워지나요?', min:15, num:true, hint:'무엇이, 언제, 얼마나 바뀌는지 숫자로 적어요.', ex:'20초가 지나면 4초가 아니라 3초 만에 타기 시작한다' },
  { k:'scene', name:'꼭 넣고 싶은 장면', q:'꼭 넣고 싶은 장면은 무엇인가요?', min:15, hint:'눈에 보이고 귀에 들리는 것을 적어요. 몇 번 움직이나요? 무슨 말을 하나요?', ex:'다 구우면 손님이 두 번 뛰면서 “하나 더 주세요!”라고 말한다' },
];
export const REQUEST = [
  { k:'what', name:'바꿀 것 한 가지', q:'무엇을 바꾸고 싶나요?', min:10, one:true, hint:'한 번에 한 가지만 적어요. 다른 것은 다음 버전에서 요청해요.', ex:'붕어빵이 타는 시간을 바꾸고 싶다' },
  { k:'how', name:'지금과 바뀐 뒤', q:'지금은 어떻고, 어떻게 바뀌나요?', min:12, num:true, hint:'지금 숫자와 바꿀 숫자를 둘 다 적어요.', ex:'지금은 4초 만에 타는데 5초 만에 타게 한다' },
  { k:'why', name:'바꾸는 까닭', q:'플레이하면서 무엇을 보았나요?', min:15, hint:'직접 해 본 판에서 있었던 일을 적어요.', ex:'3판을 했는데 뒤집으러 가는 동안 모두 타 버렸다' },
  { k:'side', name:'나빠질 수 있는 점', q:'이걸 바꾸면 무엇이 나빠질 수 있나요?', min:12, hint:'하나를 바꾸면 다른 것도 바뀌어요. 너무 쉬워지지는 않을까요?', ex:'너무 쉬워져서 12개를 금방 구울 수도 있다' },
  { k:'check', name:'확인 방법', q:'잘 바뀌었는지 어떻게 확인하나요?', min:12, num:true, hint:'새 버전을 몇 판 해 보고 무엇을 볼지 숫자로 적어요.', ex:'새 버전을 3판 해서 1판이나 2판만 이기면 알맞다' },
];

// ---- 말 검사 ----
const BLOCK = [
  { re:/만들어\s*(주세요|줘|주라|달라)|해\s*(주세요|줘)(?=[\s.!~]*$)/g, msg:'부탁하는 말이에요. 게임에서 일어나는 일을 적어 보세요.' },
  { re:/재미(있|나|난)[가-힣]*|재밌[가-힣]*|신나[가-힣]*|신난[가-힣]*|멋(지|진|져|있|짐)[가-힣]*|예쁘[가-힣]*|예쁜|예뻐[가-힣]*|대박[가-힣]*|쩌는|쩔[가-힣]*|좋은\s*게임/g, msg:'사람마다 다르게 생각하는 말이에요. 눈에 보이는 모습으로 바꿔 보세요.' },
  { re:/알아서|아무거나|아무렇게나|대충|적당히|그냥|이것저것|여러\s*가지|등등/g, msg:'아직 정하지 않은 말이에요. 하나로 정해서 적어 보세요.' },
  { re:/마인크래프트|로블록스|브롤스타즈|브롤|포켓몬|배틀그라운드|배그|오버워치|쿠키런|어몽어스|피파/g, msg:'다른 게임 이름 대신 규칙을 직접 적어 보세요.' },
  { re:/피(가|를)\s*(나|흘|튀)[가-힣]*|피투성이|죽이[가-힣]*|죽여[가-힣]*|살인|시체|찌르[가-힣]*|찔러[가-힣]*/g, msg:'이런 장면은 만들지 않아요. 튕겨 나가거나 사라지는 모습으로 바꿔 보세요.' },
  { re:/01\d[-\s]?\d{3,4}[-\s]?\d{4}/g, msg:'전화번호는 적지 않아요.' },
  { re:/(.)\1{4,}|[ㄱ-ㅎㅏ-ㅣ]{2,}/g, msg:'뜻을 알 수 없는 글자예요.' },
];
const AMOUNT = { re:/많이|조금|엄청|빨리|빠르게|천천히|느리게|자주|가끔|점점|오래/g, msg:'얼마나인지 숫자로 적어 보세요.' };
const MULTI = { re:/그리고|또한|(?<=^|\s)또(?=\s)|(?<=^|\s)그리구/g, msg:'한 번에 한 가지만 요청해요. 하나만 골라 보세요.' };
const VIOLENT = /(?<!물|비눗방울)총(?!\s*\d|점|합|정리)|칼(?!국수|로리)|폭탄|때리|때려|죽|싸우|싸움|전쟁|좀비/g;

export const composeNumbers = n => {
  if (!n) return '';
  const p = [];
  if (n.time != null) p.push(n.time > 0 ? `시간 ${n.time}초` : '시간 제한 없음');
  if (n.goal) p.push(`목표 ${n.goal}${n.goalUnit || '개'}`);
  if (n.lives != null) p.push(n.lives > 0 ? `목숨 ${n.lives}개` : '목숨 없음');
  if (n.xname && n.x) p.push(`${n.xname} ${n.x}${n.xunit || '초'}`);
  return p.join(', ');
};

/** st = {title, answers, nums, drawing}. prev = 지난번 보완 도장. 돌려주는 값: ok, lines[{ok,text}], marks[[시작,끝]] */
export function check(item, st, prev) {
  const lines = [], marks = [];
  const add = (ok, text) => lines.push({ ok, text });
  const scan = (text, rules, mark) => {
    const seen = new Set();
    for (const r of rules) for (const m of text.matchAll(r.re)) {
      if (mark) marks.push([m.index, m.index + m[0].length]);
      const w = m[0].trim().slice(0, 10);
      if (!seen.has(w)) { seen.add(w); add(false, `‘${w}’: ${r.msg}`); }
    }
    return seen.size;
  };
  if (item.k === 'intro') {
    const t = (st.title || '').trim();
    if (t.length < 2) add(false, '게임 이름을 2자 이상 적어 주세요.');
    scan(t, BLOCK, false);
  }
  if (item.type === 'drawing') {
    add(!!st.drawing, st.drawing ? '그림이 있어요' : '아직 그림이 없어요. 펜으로 그리거나 사진을 올려 주세요.');
  } else if (item.type === 'numbers') {
    const n = st.nums || {};
    const good = v => Number.isFinite(v) && v >= 0 && v <= 9999;
    if (!good(n.time)) add(false, '제한 시간을 적어 주세요. 없으면 0이에요.');
    if (!good(n.goal) || n.goal < 1) add(false, '목표를 1보다 큰 숫자로 적어 주세요.');
    if (!good(n.lives)) add(false, '목숨을 적어 주세요. 없으면 0이에요.');
    if (!(n.xname || '').trim() || !good(n.x) || n.x <= 0) add(false, '내가 정한 숫자의 이름과 크기를 적어 주세요.');
    else scan(n.xname, BLOCK, false);
    if (!lines.length) add(true, '숫자를 모두 정했어요');
  } else {
    const t = (st.answers?.[item.k] || ''), len = t.trim().length;
    add(len >= item.min, len >= item.min ? `글자 수 ${len}자로 충분해요` : `지금 ${len}자예요. ${item.min}자보다 길게 적어 주세요.`);
    const digits = (t.match(/\d+/g) || []).length;
    if (item.num) add(digits > 0, digits ? `숫자가 ${digits}개 있어요` : '숫자를 1개 이상 적어 주세요.');
    const rules = [...BLOCK]; if (!digits) rules.push(AMOUNT); if (item.one) rules.push(MULTI);
    const bad = scan(t, rules, true);
    if (!bad && len >= item.min) add(true, '막연한 말이 없어요');
  }
  if (prev && answerText(item, st).trim() === prev.answer.trim() && (item.k !== 'intro' || (st.title || '').trim() === prev.title)) add(false, '지난번 답과 똑같아요. 선생님 말씀을 보고 고쳐 주세요.');
  marks.sort((a, b) => a[0] - b[0]);
  return { ok: lines.every(l => l.ok), lines, marks };
}
export const answerText = (item, st) =>
  item.type === 'numbers' ? composeNumbers(st.nums) : item.type === 'drawing' ? '' : (st.answers?.[item.k] || '');

/** 막지는 않지만 선생님이 살펴볼 말 */
export const teacherFlags = text => [...new Set((text.match(VIOLENT) || []))];
