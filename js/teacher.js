import * as api from './api.js';
import { S, stateOf, tally, itemsOf } from './api.js';
import { REQUEST, answerText, check, teacherFlags } from './items.js';
import { SITE_NAME, DEFAULTS } from './config.js';
import { app, $, $$, esc, toast, ask, run, practiceBar, paper, when } from './ui.js';
import * as prompt from './prompt.js';

let main, cfg, data = { proposals:[], requests:[], builds:[], games:[], classes:[] }, unsub = [], tab = '', uid, viewOff = () => {};
const NICKS = '반달 고래 연필 구름 단추 우산 기차 솔방울 나침반 조약돌 풍선 돛단배 망원경 자전거 등대 해바라기 종이배 다람쥐 무지개 손전등 찻잔 모래성 호루라기 별사탕 바람개비 징검다리 물수제비 메아리 눈송이 도토리'.split(' ');

S.watchUser(async u => {
  unsub.forEach(f => f()); unsub = []; viewOff(); viewOff = () => {}; main = null; pick = null; uid = u?.uid;
  if (!u) return login();
  let ok; try { ok = await api.isTeacher(u.uid); } catch (e) { console.error(e); }
  if (!ok) return stranger(u.uid);
  if (!await S.get('settings', 'main')) await S.commit([{ t:'set', col:'settings', id:'main', data:DEFAULTS }]);
  cfg = await api.cfg();
  app.innerHTML = practiceBar('<button id="seed">연습 데이터 넣기</button><button id="wipe">연습 데이터 모두 지우기</button><a href="index.html" target="_blank">학생 화면 열기</a>') + `<div class="wrap w-teacher"><header class="top"><h1 class="big">${esc(SITE_NAME)}</h1><nav>${[['', '검수대'], ['build', '제작'], ['games', '게임'], ['students', '학생'], ['settings', '설정']].map(([h, n]) => `<a href="#/${h}">${n}</a>`).join('')}</nav><button class="btn small onmat" id="out">나가기</button></header><main></main></div>`;
  main = $('main'); $('#out').onclick = () => S.signOut();
  if ($('#seed')) {
    $('#seed').onclick = e => run(e.target, async () => { const { seed } = await import('./seed.js'); await seed(); toast('연습반을 만들었어요. 학생 1~5번, 비밀번호는 모두 123456'); });
    $('#wipe').onclick = async () => { if (await ask('연습 데이터를 모두 지울까요?', '이 컴퓨터에 저장된 연습 글과 게임이 모두 사라져요. 되돌릴 수 없어요.', '모두 지우기')) { ['gw-db', 'gw-auth', 'gw-session'].forEach(k => { localStorage.removeItem(k); sessionStorage.removeItem(k); }); location.reload(); } };
  }
  let left = Object.keys(data).length; const seen = new Set();
  for (const c of Object.keys(data)) unsub.push(S.watch(c, [], d => {
    data[c] = d; if (!seen.has(c)) { seen.add(c); if (!--left) route(); return; }
    if (!left) refresh(c);
  }));
});
addEventListener('hashchange', () => main && route());
// 글을 적는 중에는 화면을 갈아 끼우지 않는다
function refresh(c) {
  if (busy) return;
  if (tab === '' ) return drawQueue();
  if (main.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if ((tab === 'build' && c === 'builds') || (tab === 'games' && c === 'games') || (tab === 'students' && c === 'classes')) route();
}
function route() {
  viewOff(); viewOff = () => {}; tab = location.hash.split('/')[1] || '';
  $$('.top nav a').forEach(a => a.getAttribute('href') === '#/' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  ({ build, games, students, settings }[tab] || desk)();
}
function login() {
  app.innerHTML = practiceBar() + `<section class="paper login"><h1 class="big">${esc(SITE_NAME)}</h1><p style="font-size:18px;margin:8px 0 22px">선생님이 들어오는 곳이에요.</p><button class="btn wide">${S.mode === 'local' ? '선생님으로 들어가기 (연습)' : '구글 계정으로 들어가기'}</button><p style="margin-top:18px"><a href="index.html">학생 화면으로 가기</a></p></section>`;
  $('.btn').onclick = e => run(e.target, () => S.signInTeacher());
}
function stranger(id) {
  app.innerHTML = `<section class="paper login"><h2>아직 선생님으로 등록되지 않은 계정이에요</h2><p style="margin:10px 0">Firebase 콘솔의 Firestore에서 <b>teachers</b> 컬렉션을 만들고, 문서 ID 자리에 아래 글자를 그대로 붙여 넣어 주세요.</p><input class="in" readonly value="${esc(id)}" onclick="this.select()"><div class="bar"><button class="btn line" id="o">나가기</button><button class="btn" id="r">등록했어요</button></div></section>`;
  $('#o').onclick = () => S.signOut(); $('#r').onclick = () => location.reload();
}

// ---------- 검수대 ----------
let pick, at = 0, drawing = '', fixing = false;
const waiting = kind => data[kind].filter(d => d.status === 'submitted').sort((a, b) => a.submittedAt - b.submittedAt);
const now = () => pick && data[pick.kind].find(d => d.id === pick.id && d.status === 'submitted');
const nth = n => ['첫', '두 번째', '세 번째', '네 번째', '다섯 번째'][n - 1] || n + '번째';
function desk() {
  main.innerHTML = '<div class="desk"><div class="qlist"></div><div id="doc"></div><div id="act"></div></div>';
  if (!now()) next(); else open(pick.kind, pick.id, at);
  const key = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || $('dialog') || !now()) return; if (e.key !== '1' && e.key !== '2') return; e.preventDefault(); press(e.key === '1' ? 'ok' : 'fix'); }; // preventDefault: 막 열린 이유 칸에 2가 적히지 않게
  addEventListener('keydown', key); viewOff = () => removeEventListener('keydown', key);
}
function next() { const p = waiting('proposals')[0], r = waiting('requests')[0], d = p || r; pick = null; if (d) open(p ? 'proposals' : 'requests', d.id); else drawDesk(); }
async function open(kind, id, i) {
  pick = { kind, id }; fixing = false; const d = now(); drawing = '';
  at = i ?? Math.max(0, itemsOf(kind).findIndex(x => stateOf(d, x.k).s === 'wait'));
  if (kind === 'proposals') { const x = await S.get('drawings', id).catch(() => null); if (pick?.id !== id) return; drawing = x?.data || ''; }
  drawDesk();
}
function drawQueue() {
  if (!$('.qlist')) return;
  if (pick && !now()) return next();
  if (!pick && (waiting('proposals').length || waiting('requests').length)) return next();
  const grp = (k, n) => { const w = waiting(k); return `<h3>${n} ${w.length}개</h3>${w.map(d => `<button data-k="${k}" data-id="${esc(d.id)}" ${pick?.id === d.id ? 'aria-current="true"' : ''}><b>${esc(d.title)}</b><span><i style="font-style:normal">${esc(d.author)}</i><i style="font-style:normal">${nth(d.round)} 제출</i></span></button>`).join('')}`; };
  $('.qlist').innerHTML = grp('proposals', '기다리는 기획서') + grp('requests', '수정 요청') + `<h3 style="margin-top:16px">이번 주 제작 ${cfg.weeklyLimit}개 중 ${api.usedThisWeek(data.builds)}개 사용</h3>`;
  $('.qlist').onclick = e => { const b = e.target.closest('button'); if (b) open(b.dataset.k, b.dataset.id); };
}
function drawDesk(hit) {
  if (!$('.desk')) return; drawQueue(); const d = now();
  if (!d) { $('#doc').innerHTML = '<section class="paper"><p class="empty">검토할 글이 없어요.</p><p>학생이 기획서나 수정 요청을 내면 왼쪽에 나타나요.</p></section>'; $('#act').innerHTML = ''; return; }
  const kind = pick.kind, items = itemsOf(kind), it = items[at], s = stateOf(d, it.k), t = tally(kind, d), txt = answerText(it, d);
  const auto = check(it, { ...d, drawing }), flags = teacherFlags((it.k === 'intro' ? d.title + ' ' : '') + txt), prev = s.prev;
  const game = kind === 'requests' && data.games.find(g => g.id === d.gameId);
  $('#doc').innerHTML = `<section class="paper"><div class="ph"><h1 class="big">${esc(d.title)}</h1><span>${esc(d.author)}, ${nth(d.round)} 제출</span></div>
  <div class="nums8">${items.map((x, i) => `<button data-i="${i}" class="${stateOf(d, x.k).s}" ${i === at ? 'aria-current="step"' : ''} aria-label="${i + 1}번 ${x.name}">${i + 1}</button>`).join('')}</div>
  <h3 style="color:var(--g)">${at + 1}. ${it.name}${it.k === 'intro' ? '와 게임 이름' : ''}</h3>
  ${it.type === 'drawing' ? `<img src="${esc(drawing)}" alt="학생이 그린 화면 그림" style="width:100%;border:1px solid var(--line);margin:10px 0">` : `<p class="answer">${esc(txt)}</p>`}
  ${flags.length ? `<p class="flag">폭력 기준을 확인하세요: ${flags.map(esc).join(', ')}</p>` : ''}${auto.ok ? '' : `<p class="flag">자동 검사: ${auto.lines.filter(l => !l.ok).map(l => esc(l.text)).join(' ')}</p>`}
  ${prev ? `<div class="ref">${it.type === 'drawing' ? '' : `<b>지난번 답</b><p>${esc((it.k === 'intro' ? prev.title + ': ' : '') + prev.answer)}</p>`}<b>그때 보완 이유</b><p>${esc(prev.reason)}</p></div>` : ''}
  ${kind === 'proposals' ? `<div style="display:flex;gap:22px;margin-top:20px;align-items:start">${it.type !== 'drawing' ? `<img src="${esc(drawing)}" alt="학생이 그린 화면 그림" style="width:300px;border:1px solid var(--line)">` : ''}<div><b style="color:var(--g)">같이 볼 내용</b>${items.filter(x => ['win', 'lose', 'numbers'].includes(x.k) && x !== it).map(x => `<p>${x.name}: ${esc(answerText(x, d))}</p>`).join('')}</div></div>`
    : `<div class="ref"><b>같이 볼 내용</b>${items.filter(x => x !== it).map(x => `<p style="margin:0">${x.name}: ${esc(d.answers[x.k])}</p>`).join('')}</div><p style="margin-top:14px">v${d.version}에서 쓴 요청이에요. ${game ? `지금 게임은 v${game.version}이에요.` : ''}</p>`}</section>`;
  $('.nums8').onclick = e => { const b = e.target.closest('button'); if (b) { at = +b.dataset.i; fixing = false; drawDesk(); } };
  const isFix = fixing || s.s === 'fix';
  $('#act').innerHTML = `<div class="stack" style="gap:16px"><section class="paper" style="padding:24px"><h3 style="text-align:center;margin-bottom:14px">${at + 1}번에 도장을 찍으세요</h3><div class="pads"><button class="pad ${s.s === 'ok' ? 'on' : ''} ${hit ? 'hit' : ''}" data-p="ok" title="키보드 1">통과</button><button class="pad fix ${isFix ? 'on' : ''}" data-p="fix" title="키보드 2">보완</button><p class="muted" style="font-size:15px;margin-top:6px">키보드 1은 통과, 2는 보완</p></div>
  ${isFix ? `<label class="label" for="why">보완 이유</label><textarea class="in" id="why" maxlength="200" style="min-height:80px">${esc(s.s === 'fix' ? s.reason : '')}</textarea><div class="chips">${['몇 개, 몇 초인지 숫자로 적어 주세요.', '눈에 보이는 모습으로 적어 주세요.', '다른 항목과 맞지 않아요. 비교해 보세요.', '무엇을 누르는지 적어 주세요.'].map(c => `<button>${c}</button>`).join('')}</div><button class="btn wide" id="fixok" style="padding:12px">보완 도장 찍기</button>` : ''}</section>
  ${t.wait ? `<button class="btn wide" disabled>도장 ${t.ok + t.fix}개, ${t.wait}개 남음</button>` : t.fix ? `<button class="btn wide" id="back">보완 ${t.fix}개 돌려보내기</button><button class="btn wide" disabled>${t.fix}개가 보완이라 승인할 수 없어요</button>` : '<button class="btn wide" id="yes">승인하기</button>'}</div>`;
  $('.pads').onclick = e => { const b = e.target.closest('[data-p]'); if (b) press(b.dataset.p); };
  const w = $('#why');
  if (w) {
    $('.chips').onclick = e => { if (e.target.tagName === 'BUTTON') { w.value = (w.value.trim() + ' ' + e.target.textContent).trim(); w.focus(); } };
    $('#fixok').onclick = e => { const r = w.value.trim(); if (r.length < 5) { toast('무엇을 고쳐야 하는지 5자 이상 적어 주세요.'); return w.focus(); } run(e.target, () => put('fix', r)); };
  }
  const back = $('#back'), yes = $('#yes');
  if (back) back.onclick = () => run(back, async () => { await api.giveBack(kind, d); toast(`${d.author}에게 돌려보냈어요`); });
  if (yes) yes.onclick = () => run(yes, async () => { await (kind === 'proposals' ? api.approveProposal(d) : api.approveRequest(d)); toast('승인했어요. 제작 대기열에 넣었어요'); });
}
let stamping = false;
function press(p) { if (stamping) return; if (p === 'fix') { fixing = true; drawDesk(); $('#why').focus(); } else run(null, () => put('ok')); }
async function put(result, reason) {
  if (stamping) return; stamping = true;
  try {
    const d = now(), kind = pick.kind, items = itemsOf(kind), here = at;
    await api.stamp(kind, d, items[here], result, reason); fixing = false;
    // 아직 도장이 없는 다음 항목으로
    const n = now() || d, order = [...items.keys()].slice(here + 1).concat([...items.keys()].slice(0, here));
    const nx = order.find(i => stateOf(n, items[i].k).s === 'wait'); if (nx != null) at = nx;
    drawDesk(true);
  } finally { stamping = false; }
}

// ---------- 제작 ----------
async function build() {
  const bs = data.builds, used = api.usedThisWeek(bs), byTime = f => (a, b) => a[f] - b[f];
  const mk = bs.filter(b => b.status === 'making').sort(byTime('startedAt')), wt = bs.filter(b => b.status === 'waiting').sort(byTime('approvedAt'));
  main.innerHTML = `<div class="cols2" style="grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)"><section class="paper"><h2>기다리는 차례</h2><p>이번 주 제작 ${cfg.weeklyLimit}개 중 ${used}개를 썼어요. 월요일에 새로 시작해요.</p>${wt.map(b => `<div class="row"><div><b style="font-size:19px">${esc(b.title)}</b><p class="muted">${esc(b.author)}, ${b.v === 1 ? '새 게임' : `v${b.v}, 요청 ${b.requests.length}개`}</p></div><button class="btn small" data-s="${esc(b.id)}" ${used >= cfg.weeklyLimit ? 'disabled' : ''}>제작 시작</button></div>`).join('') || '<p style="margin-top:12px">승인된 글이 없어요.</p>'}</section>
  <div class="stack">${mk.map(b => `<section class="paper" data-b="${esc(b.id)}"></section>`).join('') || '<section class="paper"><h2>만들고 있는 게임</h2><p>왼쪽에서 제작을 시작하면 AI에게 줄 요청문이 여기에 나와요.</p></section>'}</div></div>`;
  $$('[data-s]').forEach(x => x.onclick = () => run(x, () => api.startBuild(bs.find(b => b.id === x.dataset.s))));
  for (const b of mk) making($(`[data-b="${CSS.escape(b.id)}"]`), b).catch(e => { console.error(e); toast('내용을 불러오지 못했어요. 새로고침해 주세요.'); });
}
const pickHTML = `<label class="label">게임 파일 (.html)</label><input type="file" accept=".html,text/html" class="in file"><label class="label">파일이 800KB보다 크면 게임 주소를 적으세요</label><input class="in url" type="url" placeholder="https://" autocomplete="off">`;
/** 고른 파일이나 주소를 읽는다 */
async function source(el) {
  const f = $('.file', el).files[0], url = $('.url', el).value.trim();
  if (f) { if (f.size > 800000) throw new Error('파일이 800KB보다 커요. GitHub에 올리고 주소를 적어 주세요.'); return { html:await f.text() }; }
  if (/^https:\/\/\S+$/.test(url)) return { url };
  throw new Error('게임 파일을 고르거나 https:// 로 시작하는 주소를 적어 주세요.');
}
async function making(el, b) {
  const p = b.v === 1 ? await S.get('proposals', b.gameId) : null, g = b.v > 1 ? data.games.find(x => x.id === b.gameId) : null;
  const reqs = (await Promise.all(b.requests.map(id => S.get('requests', id)))).filter(Boolean);
  const img = p && (await S.get('drawings', b.gameId))?.data, text = p ? prompt.newGame(p) : prompt.update(g, b.v, reqs);
  const checks = p ? ['기획서의 이기는 조건과 지는 조건대로 끝난다', '게임 속 숫자가 기획서와 같다', '한 판이 끝나면 “한 판이 끝났어요” 표시가 나온다'] : reqs.map(r => `${r.author}: ${r.answers.check}`);
  if (!el.isConnected) return;
  el.innerHTML = `<div class="ph"><h2 class="big" style="font-size:30px">${esc(b.title)} v${b.v}</h2><span>${esc(b.author)}</span></div>
  <h3 style="margin-top:20px">1. AI에게 요청문 주기</h3><div class="tools" style="margin:8px 0"><button class="btn small copy">요청문 복사</button>${img ? `<a class="btn small line" download="${esc(b.title)}-그림.${img.slice(11, 15) === 'webp' ? 'webp' : 'jpg'}" href="${esc(img)}">그림 저장</a>` : ''}${g ? '<button class="btn small line old">지금 버전 파일 저장</button>' : ''}</div><details><summary style="cursor:pointer;font-weight:700">요청문 보기</summary><pre class="prompt">${esc(text)}</pre></details>
  <h3 style="margin-top:22px">2. 완성된 게임 넣기</h3>${pickHTML}<button class="btn small line try" style="margin-top:10px">미리 해 보기</button><div class="pv"></div>
  <h3 style="margin-top:22px">3. 확인하고 공개하기</h3>${checks.map(c => `<label style="display:flex;gap:10px;padding:6px 0;font-size:18px"><input type="checkbox" class="ck" style="width:20px;height:20px;flex:none;margin-top:4px"><span>${esc(c)}</span></label>`).join('')}
  <label class="label">학생에게 보일 설명</label><input class="in note" maxlength="100" value="${esc(p ? '처음 나온 버전이에요' : reqs.map(r => r.answers.how).join(' / ').slice(0, 100))}"><button class="btn wide go" style="margin-top:16px" disabled>v${b.v} 공개하기</button>`;
  $('.copy', el).onclick = () => run(null, async () => { try { await navigator.clipboard.writeText(text); toast('요청문을 복사했어요'); } catch { $('details', el).open = true; getSelection().selectAllChildren($('pre', el)); toast('아래 글이 선택됐어요. Ctrl+C로 복사하세요.'); } });
  if (g) $('.old', el).onclick = e => run(e.target, async () => {
    const v = g.versions.find(x => x.v === g.version); if (v.url) return open_(v.url);
    const f = await S.get('gameFiles', `${g.id}_v${g.version}`), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([f.html], { type:'text/html' })); a.download = `${g.title}-v${g.version}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  $('.try', el).onclick = e => run(e.target, async () => {
    const s = await source(el); $('.pv', el).innerHTML = '<iframe class="gframe" sandbox="allow-scripts allow-pointer-lock" allow="autoplay" title="미리 해 보기" style="border:2px solid var(--ink);margin-top:12px"></iframe><p class="muted end">아직 “한 판이 끝났어요” 표시가 오지 않았어요.</p>';
    const f = $('.gframe', el); s.html ? f.srcdoc = s.html : f.src = s.url; });
  const heard = e => { if (e.data === 'game-workshop:end' && e.source === $('.gframe', el)?.contentWindow) { $('.end', el).textContent = '한 판이 끝났어요. 학생의 판 수로 기록돼요.'; $('.end', el).style.color = 'var(--ok)'; } };
  addEventListener('message', heard); const off = viewOff; viewOff = () => { off(); removeEventListener('message', heard); };
  const go = $('.go', el); $$('.ck', el).forEach(c => c.onchange = () => go.disabled = $$('.ck', el).some(x => !x.checked));
  go.onclick = () => run(go, async () => { const s = await source(el), note = $('.note', el).value.trim(); if (!note) throw new Error('학생에게 보일 설명을 적어 주세요.'); document.activeElement?.blur(); await api.release(b, { ...s, note }); toast(`${b.title} v${b.v} 공개했어요`); });
}
const open_ = u => window.open(u, '_blank', 'noopener');

// ---------- 게임 ----------
function games() {
  const gs = data.games.slice().sort((a, b) => b.updatedAt - a.updatedAt);
  main.innerHTML = gs.length ? `<div class="stack">${gs.map(g => `<section class="paper" data-g="${esc(g.id)}"><div class="ph"><h2>${esc(g.title)} v${g.version}</h2><span>${esc(g.author)}</span></div>${g.versions.map(v => `<div class="row"><p><b>v${v.v}</b> ${esc(v.note)} <span class="muted">${when(v.at)}</span></p>${v.by.length ? `<span class="muted">${esc(v.by.join(', '))}</span>` : ''}</div>`).join('')}<div class="tools" style="margin-top:12px"><button class="btn small play">해 보기</button><button class="btn small line rep">지금 버전 파일 바꾸기</button></div><div class="pv"></div></section>`).join('')}</div>` : '<section class="paper"><p class="empty">아직 공개한 게임이 없어요.</p></section>';
  $$('[data-g]').forEach(el => {
    const g = gs.find(x => x.id === el.dataset.g), pv = $('.pv', el);
    $('.play', el).onclick = e => run(e.target, async () => { pv.innerHTML = '<iframe class="gframe" sandbox="allow-scripts allow-pointer-lock" allow="autoplay" title="게임" style="border:2px solid var(--ink);margin-top:14px"></iframe>'; if (!await api.mountGame($('iframe', pv), g)) toast('게임 파일을 찾을 수 없어요.'); });
    $('.rep', el).onclick = () => { pv.innerHTML = `<p style="margin-top:14px">버전 숫자는 그대로 두고 오류를 고친 파일로 바꿔요.</p>${pickHTML}<button class="btn small" style="margin-top:12px">바꾸기</button>`; $('.btn', pv).onclick = e => run(e.target, async () => { await api.replaceFile(g, await source(pv)); toast('파일을 바꿨어요'); route(); }); };
  });
}

// ---------- 학생 ----------
let cid, turn = 0, busy = false; // busy: 계정을 여러 개 만드는 동안 화면을 갈아 끼우지 않는다
const changed = {}; // 통일하다 끊기면 이어서 하려고, 이 창에서 이미 바꾼 번호를 기억한다
const pinField = (id, req) => `<input class="in" id="${id}" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" title="숫자 6자리" placeholder="숫자 6자리" autocomplete="off"${req ? ' required' : ''}>`;
const plainPin = p => /^(\d)\1+$/.test(p) || '0123456789 9876543210'.includes(p); // 000000, 123456
const makeError = x => /too-many|quota/.test(x.code || '') ? '한꺼번에 많이 만들어 잠깐 막혔어요. 한 시간 뒤에 이어서 해 주세요.' : '끝까지 만들지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.';
async function students() {
  const mine = ++turn; // 늦게 도착한 이전 화면이 새 화면을 덮지 않게 한다
  const cs = data.classes.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')), c = cs.find(x => x.id === cid) || cs[0]; cid = c?.id;
  const as = c ? (await S.list('accounts', [['classId', '==', c.id]])).sort((a, b) => a.num - b.num) : []; if (tab !== 'students' || mine !== turn) return;
  main.innerHTML = `<div class="cols2" style="grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)"><section class="paper"><h2>반</h2><div class="tools" style="margin:12px 0">${cs.map(x => `<button class="t" data-c="${x.id}" aria-pressed="${x.id === cid}">${esc(x.name)}</button>`).join('') || '아직 반이 없어요.'}</div>
  <form id="nc"><label class="label" for="cn">새 반 이름</label><div style="display:flex;gap:8px"><input class="in" id="cn" maxlength="20" placeholder="예) 월요일 A반" required autocomplete="off"><button class="btn small" style="flex:none">반 만들기</button></div></form>
  ${c ? `<form id="ns"><h3 style="margin-top:28px">${esc(c.name)}에 학생 추가</h3><label class="label" for="cnt">몇 명인가요?</label><input class="in" id="cnt" type="number" min="1" max="30" value="10" required><label class="label" for="nk">별명 (비워 두면 자동)</label><input class="in" id="nk" placeholder="반달, 고래, 연필" autocomplete="off"><label class="label" for="cp">반 공통 비밀번호 (비워 두면 각자 다르게)</label>${pinField('cp')}<p class="muted" style="font-size:15px;margin-top:6px">실명은 적지 마세요. 번호는 이어서 붙어요.</p><button class="btn wide" style="margin-top:12px;padding:14px">계정 만들기</button></form>` : ''}</section>
  <section class="paper"><h2>${c ? esc(c.name) + ' 학생 ' + as.length + '명' : '학생'}</h2>${as.length ? `<table><tbody>${as.map(a => `<tr><td><b>${esc(a.author)}</b></td><td style="text-align:right"><button class="btn small line" data-r="${a.num}">비밀번호 다시 만들기</button> <button class="btn small line danger" data-d="${a.num}" aria-label="${esc(a.author)} 삭제">삭제</button></td></tr>`).join('')}</tbody></table><form id="same" style="margin-top:24px"><label class="label" for="sp">모두 같은 비밀번호로 바꾸기</label><div style="display:flex;gap:8px">${pinField('sp', 1)}<button class="btn small" style="flex:none">비밀번호 모두 통일</button></div><p class="muted" style="font-size:15px;margin-top:6px">친구 번호로도 들어갈 수 있게 되니 수업 중에 살펴봐 주세요.</p></form>` : '<p>반을 만들고 학생을 추가하면 여기에 나와요.</p>'}${c ? `<div style="text-align:right;margin-top:24px">${Object.keys(c.seats || {}).length ? '<button class="btn small line danger" id="clear">전체 학생 삭제</button> ' : ''}<button class="btn small line danger" id="drop">반 삭제</button></div>` : ''}</section></div>`;
  $$('[data-c]').forEach(b => b.onclick = () => { cid = b.dataset.c; students(); });
  $('#nc').onsubmit = e => { e.preventDefault(); const n = $('#cn').value.trim(); if (n) run($('#nc .btn'), async () => { cid = 'c' + Date.now().toString(36); $('#cn').blur(); await S.commit([{ t:'set', col:'classes', id:cid, data:{ name:n, seats:{} } }]); }); };
  if (c) $('#ns').onsubmit = e => { e.preventDefault(); const pin = $('#cp').value.trim(); if (pin && plainPin(pin)) return toast('너무 쉬운 숫자예요. 다른 숫자로 정해 주세요.'); run($('#ns .btn'), async () => {
    busy = true; const n = +$('#cnt').value, ns = $('#nk').value.split(/[,\n]/).map(x => x.trim().slice(0, 8)).filter(Boolean), from = Math.max(0, ...Object.keys(c.seats || {}).map(Number)), made = [];
    try { for (let i = 1; i <= n; i++) { $('#ns .btn').textContent = `${i}번째 만드는 중`; made.push(await api.makeStudent(c, from + i, ns[i - 1] || NICKS[(from + i - 1) % NICKS.length], pin)); } }
    catch (x) { console.error(x); toast(makeError(x)); }
    finally { busy = false; }
    if (made.length) slips(c, made, pin); else if (tab === 'students') await students(); }); };
  if ($('#same')) $('#same').onsubmit = async e => { e.preventDefault(); const pin = $('#sp').value.trim(), b = $('#same .btn'); if (plainPin(pin)) return toast('너무 쉬운 숫자예요. 다른 숫자로 정해 주세요.');
    if (!await ask(`${c.name} 학생 ${as.length}명의 비밀번호를 모두 ${pin}(으)로 바꿀까요?`, '옛 비밀번호는 바로 못 쓰게 돼요. 쓴 글과 게임은 그대로 있어요.\n지금 들어와 있는 학생은 다시 들어와야 해요.', '모두 바꾸기')) return;
    run(b, async () => { busy = true; const done = changed[c.id + pin] ||= new Set(); let bad;
      try { for (const a of as) { if (done.has(a.num)) continue; b.textContent = `${a.num}번 바꾸는 중`; await api.makeStudent(c, a.num, a.author.replace(/^\d+번 /, ''), pin); done.add(a.num); } }
      catch (x) { console.error(x); bad = x; }
      finally { busy = false; }
      if (bad) { toast(`${as.length}명 가운데 ${done.size}명을 바꿨어요. ` + makeError(bad)); b.textContent = '이어서 바꾸기'; return; }
      delete changed[c.id + pin]; slips(c, as.map(a => ({ num:a.num, nick:a.author.replace(/^\d+번 /, ''), pin })), pin); }); };
  const wipe = (b, a, drop) => run(b, async () => {
    const d = await api.studentContents(c, a?.num), who = a ? a.author : `${c.name} 학생 ${as.length}명`;
    if (!await ask(drop ? `${c.name} 반을 지울까요?` : a ? `${who} 학생을 지울까요?` : `${who}을 모두 지울까요?`, `${drop ? `반과 학생 ${as.length}명, ` : '계정과 함께 '}기획서 ${d.proposals.length}개, 게임 ${d.games.length}개, 수정 요청 ${d.requests.length}개가 사라져요. 되돌릴 수 없어요.${drop ? '' : '\n'}${drop ? '' : a ? `${a.num}번은 비워 두고, 새 학생은 다음 번호로 만들어져요.` : '반 이름은 남고, 새 학생은 1번부터 다시 만들어져요.'}${d.games.length ? '\n남기고 싶은 게임은 먼저 게임 메뉴에서 파일로 받아 두세요.' : ''}`, drop ? '반 지우기' : a ? '지우기' : '모두 지우기', '아니요', drop ? c.name : a ? '' : '삭제')) return;
    cid = await api.deleteStudents(c, d, a?.num, drop); toast(drop ? `${c.name} 반을 지웠어요.` : a ? `${who} 학생을 지웠어요.` : `${c.name} 학생을 모두 지웠어요.`);
    if (tab === 'students') await students();
  });
  $$('[data-d]').forEach(b => b.onclick = () => wipe(b, as.find(x => x.num === +b.dataset.d)));
  if (c) $('#drop').onclick = e => wipe(e.target, null, true);
  if ($('#clear')) $('#clear').onclick = e => wipe(e.target);
  $$('[data-r]').forEach(b => b.onclick = async () => { const a = as.find(x => x.num === +b.dataset.r); if (await ask(`${a.author}의 비밀번호를 다시 만들까요?`, '옛 비밀번호는 바로 못 쓰게 돼요. 쓴 글은 그대로 있어요.', '다시 만들기')) run(b, async () => slips(c, [await api.makeStudent(c, a.num, a.author.replace(/^\d+번 /, ''))])); });
}
function slips(c, made, same) {
  viewOff(); viewOff = () => $('.slips')?.remove(); $('.slips')?.remove();
  main.innerHTML = `<section class="paper" style="max-width:820px"><h2>${same ? `${esc(c.name)} 공통 비밀번호는 <span style="font-size:34px;letter-spacing:3px">${esc(same)}</span>` : '비밀번호를 지금 적어 두거나 인쇄하세요'}</h2><p>${same ? '칠판에 적어 주세요. 학생은 반을 고르고 자기 번호와 이 비밀번호를 쳐요. ' : ''}이 화면을 떠나면 다시 볼 수 없어요. 잃어버리면 새로 만들면 돼요.</p><table style="margin-top:14px"><tbody>${made.map(m => `<tr><td><b>${m.num}번</b></td><td>${esc(m.nick)}</td><td style="font-size:22px;font-weight:800;letter-spacing:2px">${m.pin}</td></tr>`).join('')}</tbody></table><div class="bar"><button class="btn line" id="pr">나눠 줄 쪽지 인쇄</button><button class="btn" id="ok">다 적었어요</button></div></section>`;
  const d = document.createElement('div'); d.className = 'slips'; d.innerHTML = made.map(m => `<div><b>${esc(SITE_NAME)}</b><br>반: ${esc(c.name)}<br>번호: ${m.num} (${esc(m.nick)})<br>비밀번호: <b style="font-size:22px">${m.pin}</b></div>`).join(''); document.body.append(d);
  tab = 'slips'; $('#pr').onclick = () => print(); $('#ok').onclick = route;
}
// ---------- 설정 ----------
function settings() {
  main.innerHTML = `<form class="paper" style="max-width:640px"><h2>제작 규칙</h2>${[['weeklyLimit', '일주일에 만드는 게임 수', '새 게임과 버전 올리기를 합친 수예요.', 20], ['minPlays', '수정 요청 전에 해야 하는 판 수', '버전이 바뀌면 다시 세요.', 20], ['maxVersion', '한 게임의 마지막 버전', '이 버전이 나오면 수정 요청을 닫아요.', 20]].map(([k, n, h, m]) => `<label class="label" for="${k}">${n}</label><input class="in" id="${k}" type="number" min="1" max="${m}" value="${cfg[k]}" required style="width:130px"> <span class="muted">${h}</span>`).join('')}<div class="bar"><span></span><button class="btn">저장</button></div></form>`;
  $('form').onsubmit = e => { e.preventDefault(); run($('form .btn'), async () => { const c = Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, +$('#' + k).value])); await S.commit([{ t:'set', col:'settings', id:'main', data:c }]); cfg = c; toast('저장했어요'); }); };
}
