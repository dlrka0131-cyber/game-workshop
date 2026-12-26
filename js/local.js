// 연습 모드 저장소. Firestore 대신 이 브라우저의 localStorage 에 저장합니다.
const KEY = 'gw-db', AKEY = 'gw-auth', SKEY = 'gw-session';
export const NOW = { __now: true };
const read = k => JSON.parse(localStorage.getItem(k) || '{}');
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { throw new Error('연습 모드의 저장 공간이 가득 찼어요. 큰 게임 파일은 주소로 등록해 주세요.'); } };
const listeners = new Set();
const ping = () => listeners.forEach(f => f());
addEventListener('storage', e => { if (e.key === KEY) ping(); });

const solve = v => v === NOW ? Date.now() : Array.isArray(v) ? v.map(solve) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, solve(x)])) : v;
const match = (d, fs) => fs.every(([f, op, v]) => op === '==' ? d[f] === v : op === 'in' ? v.includes(d[f]) : false);

export const mode = 'local';
export async function get(col, id) { const d = read(KEY)[col]?.[id]; return d ? { id, ...d } : null; }
export async function list(col, fs = []) { return Object.entries(read(KEY)[col] || {}).map(([id, d]) => ({ id, ...d })).filter(d => match(d, fs)); }
export function watch(col, fs, cb) {
  let last; const run = async () => { const r = await list(col, fs), s = JSON.stringify(r); if (s !== last) { last = s; cb(r); } };
  listeners.add(run); run(); return () => listeners.delete(run);
}
export async function commit(ops) {
  const db = read(KEY);
  for (const { t, col, id, data } of ops) {
    const c = db[col] ||= {};
    if (t === 'set') c[id] = solve(data);
    else if (t === 'delete') delete c[id];
    else {
      if (!c[id]) throw new Error('글을 찾을 수 없어요.');
      for (const [path, v] of Object.entries(data)) {
        const ks = path.split('.'); let o = c[id];
        while (ks.length > 1) o = o[ks.shift()] ||= {};
        o[ks[0]] = solve(v);
      }
    }
  }
  write(KEY, db); ping();
}
// ---- 로그인 ----
let onUser = () => {};
const session = () => JSON.parse(sessionStorage.getItem(SKEY) || 'null');
export function watchUser(cb) { onUser = cb; queueMicrotask(() => cb(session())); }
const enter = s => { s ? sessionStorage.setItem(SKEY, JSON.stringify(s)) : sessionStorage.removeItem(SKEY); onUser(s); };
export async function signIn(email, pw) {
  const a = read(AKEY)[email];
  if (!a || a.pw !== pw) throw new Error('auth/invalid-credential');
  enter({ uid: a.uid });
}
export async function signInTeacher() { await commit([{ t:'set', col:'teachers', id:'local-teacher', data:{ ok:true } }]); enter({ uid:'local-teacher' }); }
export async function signOut() { enter(null); }
export async function createUser(email, pw) {
  const a = read(AKEY);
  if (a[email]) throw new Error('auth/email-already-in-use');
  a[email] = { uid: 'u' + Math.random().toString(36).slice(2, 12), pw }; write(AKEY, a); return a[email].uid;
}
