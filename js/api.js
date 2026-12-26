// 화면과 저장소 사이의 규칙. 두 저장소가 이 파일을 함께 씁니다.
import { FIREBASE, DEFAULTS } from './config.js';
import { PROPOSAL, REQUEST, answerText, composeNumbers } from './items.js';
if (new URLSearchParams(location.search).has('emu')) sessionStorage.setItem('gw-emu', '1');
const emu = ['localhost', '127.0.0.1'].includes(location.hostname) && sessionStorage.getItem('gw-emu') === '1';
const practice = location.hostname === '127.0.0.1'; // 연습하기.bat 주소
export const S = await import(emu || (FIREBASE && !practice) ? './fire.js' : './local.js');
const { NOW } = S;
const up = (col, id, data) => ({ t:'update', col, id, data });
const set = (col, id, data) => ({ t:'set', col, id, data });

// ---- 사람 ----
export const emailOf = (cid, num, rev) => `${cid}-${num}-r${rev}@student.example.com`;
export async function loginStudent(cls, num, pin) {
  const seat = cls.seats?.[num];
  if (!seat || seat.gone) throw new Error('이 반에 없는 번호예요.');
  try { await S.signIn(emailOf(cls.id, num, seat.rev), pin); }
  catch (e) { throw new Error(/too-many/.test(e.code || e.message) ? '여러 번 틀려서 잠깐 잠겼어요. 조금 뒤에 다시 해 보세요.' : /network/.test(e.code) ? '인터넷 연결을 확인해 주세요.' : '번호나 비밀번호가 맞지 않아요.'); }
}
export const account = uid => S.get('accounts', uid);
export const isTeacher = async uid => !!(await S.get('teachers', uid));
const newPin = () => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
export async function makeStudent(cls, num, nick, fixedPin) {
  const old = (await S.list('accounts', [['studentId', '==', `${cls.id}-${num}`]]))[0];
  const pin = fixedPin || newPin(); let rev = (cls.seats?.[num]?.rev || 0) + 1, uid;
  for (let i = 0; !uid; i++) {
    try { uid = await S.createUser(emailOf(cls.id, num, rev), pin); }
    catch (e) { if (!/already-in-use/.test(e.code || e.message) || i > 5) throw e; rev++; }
  }
  const ops = [set('accounts', uid, { studentId:`${cls.id}-${num}`, classId:cls.id, num, author:`${num}번 ${nick}` }), up('classes', cls.id, { [`seats.${num}`]: { rev } })];
  if (old) ops.push({ t:'delete', col:'accounts', id:old.id });
  await S.commit(ops);
  (cls.seats ||= {})[num] = { rev };
  return { num, nick, pin };
}

/** 지울 학생(num 이 없으면 반 전체)의 계정과 자료. 지우기 전에 몇 개인지 보여 줄 때도 쓴다 */
export async function studentContents(cls, num) {
  const sid = `${cls.id}-${num}`, own = id => num ? id === sid || id.startsWith(sid + '_') : id.startsWith(cls.id + '-');
  const [accounts, props, games, builds, reqs] = await Promise.all([S.list('accounts', [['classId', '==', cls.id]]), ...['proposals', 'games', 'builds', 'requests'].map(c => S.list(c))]);
  return { accounts:accounts.filter(a => own(a.studentId)), proposals:props.filter(p => own(p.id)), games:games.filter(g => own(g.id)), builds:builds.filter(b => own(b.gameId)),
    // 남의 게임에 이미 승인된 요청은 그 게임의 기록이라 남긴다
    requests:reqs.filter(r => own(r.gameId) || (own(r.studentId) && !['approved', 'applied'].includes(r.status))) };
}
/** 개별 삭제: 지운 번호는 다시 쓰지 않는다(gone). 전체 삭제: 반을 새 id 로 바꿔 1번부터 다시 쓴다. 둘 다 새 학생이 옛 자료나 판 수와 이어지지 않게 하려는 것. drop: 반까지 없앤다 */
export async function deleteStudents(cls, d, num, drop) {
  const del = (col, id) => ({ t:'delete', col, id }), id = num ? cls.id : 'c' + Date.now().toString(36);
  const ops = [...d.requests.map(r => del('requests', r.id)), ...d.builds.map(b => del('builds', b.id)),
    ...d.games.flatMap(g => [...g.versions.map(v => del('gameFiles', `${g.id}_v${v.v}`)), del('games', g.id)]),
    ...d.proposals.flatMap(p => [del('drawings', p.id), del('proposals', p.id)])];
  for (let i = 0; i < ops.length; i += 400) await S.commit(ops.slice(i, i + 400));
  // 계정과 반은 맨 끝: 중간에 끊겨도 다시 누를 수 있다
  await S.commit([...d.accounts.map(a => del('accounts', a.id)), ...(num ? [up('classes', cls.id, { [`seats.${num}`]: { rev:cls.seats[num].rev, gone:true } })] : [del('classes', cls.id), ...(drop ? [] : [set('classes', id, { name:cls.name, seats:{} })])])]);
  return drop ? undefined : id;
}

// ---- 검토 상태 ----
export const itemsOf = kind => kind === 'requests' ? REQUEST : PROPOSAL;
/** ok | fix(이번에 보완) | wait(아직 안 봄, prev 에 지난번 보완 내용) */
export function stateOf(doc, k) {
  const r = doc.reviews?.[k];
  if (!r) return { s:'wait' };
  if (r.result === 'ok') return { s:'ok' };
  return r.round === doc.round ? { s:'fix', ...r } : { s:'wait', prev:r };
}
export const tally = (kind, d) => itemsOf(kind).reduce((a, i) => (a[stateOf(d, i.k).s]++, a), { ok:0, fix:0, wait:0 });
export const cfg = async () => ({ ...DEFAULTS, ...(await S.get('settings', 'main')) });

// ---- 학생 ----
export const newProposal = (me, n) => S.commit([set('proposals', `${me.studentId}_${n}`, {
  studentId:me.studentId, classId:me.classId, author:me.author, n, title:'', answers:{}, nums:{}, status:'draft', round:0, reviews:{}, savedAt:NOW })]);
const clean = st => ({ title:(st.title || '').trim(), nums:st.nums || {}, answers:{ ...Object.fromEntries(Object.entries(st.answers || {}).map(([k, v]) => [k, v.trim()])), numbers:composeNumbers(st.nums) } });
export const saveProposal = (p, st) => S.commit([up('proposals', p.id, { title:st.title || '', answers:{ ...st.answers, numbers:composeNumbers(st.nums) }, nums:st.nums || {}, savedAt:NOW })]);
export const saveDrawing = (p, data) => S.commit([set('drawings', p.id, { studentId:p.studentId, data, updatedAt:NOW })]);
export const submitProposal = (p, st) => S.commit([up('proposals', p.id, { ...clean(st), status:'submitted', round:p.round + 1, submittedAt:NOW, savedAt:NOW })]);
const playId = (gid, me, v) => `${gid}_${me.studentId}_${v}`;
export const myPlays = async (g, me) => (await S.get('plays', playId(g.id, me, g.version)))?.count || 0;
export async function addPlay(g, me) {
  const id = playId(g.id, me, g.version), old = await S.get('plays', id), count = (old?.count || 0) + 1;
  await S.commit([set('plays', id, { gameId:g.id, studentId:me.studentId, version:g.version, count, lastAt:NOW })]); return count;
}
export const requestId = (g, me) => `${g.id}_${me.studentId}_${g.version}`;
const trimmed = a => Object.fromEntries(REQUEST.map(i => [i.k, (a[i.k] || '').trim()]));
export const submitRequest = (g, me, st) => S.commit([set('requests', requestId(g, me), {
  gameId:g.id, title:g.title, studentId:me.studentId, author:me.author, version:g.version, answers:trimmed(st.answers), status:'submitted', round:1, reviews:{}, submittedAt:NOW })]);
export const resubmitRequest = (r, st) => S.commit([up('requests', r.id, { answers:trimmed(st.answers), status:'submitted', round:r.round + 1, submittedAt:NOW })]);

// ---- 선생님 ----
export const stamp = (kind, d, item, result, reason) => S.commit([up(kind, d.id, { [`reviews.${item.k}`]: { result, reason:reason || '', round:d.round, answer:answerText(item, d), ...(item.k === 'intro' ? { title:d.title } : {}) } })]);
export const giveBack = (kind, d) => S.commit([up(kind, d.id, { status:'revise', returnedAt:NOW, open:itemsOf(kind).map(i => i.k).filter(k => stateOf(d, k).s === 'fix') })]);
export async function approveProposal(p) {
  await S.commit([up('proposals', p.id, { status:'approved', approvedAt:NOW }),
    set('builds', `${p.id}_v1`, { gameId:p.id, title:p.title, author:p.author, v:1, status:'waiting', requests:[], approvedAt:NOW })]);
}
/** 이 요청이 들어갈 버전 */
export async function targetVersion(r) {
  const bs = await S.list('builds', [['gameId', '==', r.gameId]]);
  const wait = bs.find(b => b.status === 'waiting');
  return { v: wait ? wait.v : Math.max(...bs.map(b => b.v)) + 1, wait };
}
export async function approveRequest(r) {
  const { v, wait } = await targetVersion(r), c = await cfg();
  if (v > c.maxVersion) throw new Error(`이 게임은 v${c.maxVersion}까지만 만들 수 있어요. 설정에서 늘릴 수 있어요.`);
  const g = await S.get('games', r.gameId);
  await S.commit([up('requests', r.id, { status:'approved', approvedAt:NOW }), wait
    ? up('builds', wait.id, { requests:[...wait.requests, r.id] })
    : set('builds', `${r.gameId}_v${v}`, { gameId:r.gameId, title:g.title, author:g.author, v, status:'waiting', requests:[r.id], approvedAt:NOW })]);
}
export const weekKey = (t = Date.now()) => { const d = new Date(t + 9 * 3600e3); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
export const usedThisWeek = bs => bs.filter(b => b.week === weekKey()).length;
export async function startBuild(b) {
  const c = await cfg(), n = usedThisWeek(await S.list('builds'));
  if (n >= c.weeklyLimit) throw new Error(`이번 주 제작 ${c.weeklyLimit}개를 모두 썼어요.`);
  await S.commit([up('builds', b.id, { status:'making', week:weekKey(), startedAt:NOW }), ...(b.v === 1 ? [up('proposals', b.gameId, { status:'making' })] : [])]);
}
export async function release(b, { html, url, note }) {
  const old = await S.get('games', b.gameId), ops = [], at = Date.now();
  const reqs = (await Promise.all(b.requests.map(id => S.get('requests', id)))).filter(Boolean);
  const entry = { v:b.v, note, at, url:url || '', by:reqs.map(r => r.author) };
  if (html) ops.push(set('gameFiles', `${b.gameId}_v${b.v}`, { html }));
  if (b.v === 1) {
    const p = await S.get('proposals', b.gameId);
    ops.push(set('games', b.gameId, { title:p.title, author:p.author, studentId:p.studentId, intro:p.answers.intro, win:p.answers.win, lose:p.answers.lose, control:p.answers.control, version:1, versions:[entry], updatedAt:NOW }));
    ops.push(up('proposals', b.gameId, { status:'released', releasedAt:NOW }));
  } else ops.push(up('games', b.gameId, { version:b.v, versions:[...old.versions, entry], updatedAt:NOW }));
  ops.push(up('builds', b.id, { status:'done', doneAt:NOW }), ...reqs.map(r => up('requests', r.id, { status:'applied', appliedIn:b.v })));
  await S.commit(ops);
}
export async function replaceFile(g, { html, url }) {
  const ops = [up('games', g.id, { versions:g.versions.map(x => x.v === g.version ? { ...x, url:url || '' } : x), updatedAt:NOW })];
  if (html) ops.push(set('gameFiles', `${g.id}_v${g.version}`, { html }));
  await S.commit(ops);
}
/** 게임을 틀에 띄웁니다. sandbox 라서 게임이 로그인 정보나 저장소를 만질 수 없습니다. */
export async function mountGame(frame, g, v = g.version) {
  const e = g.versions.find(x => x.v === v);
  if (e.url) { frame.src = e.url; return true; }
  const f = await S.get('gameFiles', `${g.id}_v${v}`);
  if (f) frame.srcdoc = f.html; return !!f;
}
