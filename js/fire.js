// 실제 저장소. local.js 와 같은 함수들을 Firebase 로 제공합니다.
import { FIREBASE } from './config.js';
const V = 'https://www.gstatic.com/firebasejs/11.0.2/';
const [A, U, F] = await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-auth.js'), import(V + 'firebase-firestore.js')]);
export const EMU = ['localhost', '127.0.0.1'].includes(location.hostname) && sessionStorage.getItem('gw-emu') === '1';
const conf = EMU ? { apiKey: 'demo', projectId: 'demo-game-workshop' } : FIREBASE;
const app = A.initializeApp(conf), auth = U.initializeAuth(app, { persistence:U.browserSessionPersistence, popupRedirectResolver:U.browserPopupRedirectResolver }), db = F.getFirestore(app);
// browserSessionPersistence: 학교 컴퓨터라서 창을 닫으면 로그아웃된다
if (EMU) { U.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }

export const mode = 'firebase';
export const NOW = F.serverTimestamp();
const plain = v => v instanceof F.Timestamp ? v.toMillis() : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : v;
const out = s => ({ id: s.id, ...plain(s.data({ serverTimestamps: 'estimate' })) });
const q = (col, fs) => F.query(F.collection(db, col), ...fs.map(f => F.where(...f)));
export async function get(col, id) { const s = await F.getDoc(F.doc(db, col, id)); return s.exists() ? out(s) : null; }
export async function list(col, fs = []) { return (await F.getDocs(q(col, fs))).docs.map(out); }
export function watch(col, fs, cb) { return F.onSnapshot(q(col, fs), s => cb(s.docs.map(out)), e => console.error(col, e)); }
export async function commit(ops) {
  const b = F.writeBatch(db);
  for (const { t, col, id, data } of ops) { const r = F.doc(db, col, id); t === 'delete' ? b.delete(r) : b[t](r, data); }
  await b.commit();
}
export function watchUser(cb) { U.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid } : null)); }
export async function signIn(email, pw) { await U.signInWithEmailAndPassword(auth, email, pw); }
export async function signInTeacher() {
  if (EMU) return signIn('teacher@example.com', 'teacher-emu');
  await U.signInWithPopup(auth, new U.GoogleAuthProvider());
}
export async function signOut() { await U.signOut(auth); }
let second; // 학생 계정을 만들 때 선생님이 로그아웃되지 않게 따로 여는 연결
export async function createUser(email, pw) {
  if (!second) {
    second = U.initializeAuth(A.initializeApp(conf, 'maker'), { persistence:U.inMemoryPersistence });
    if (EMU) U.connectAuthEmulator(second, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  const r = await U.createUserWithEmailAndPassword(second, email, pw);
  await U.signOut(second); return r.user.uid;
}
