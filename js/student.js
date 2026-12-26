import * as api from './api.js';
import { S, stateOf } from './api.js';
import { PROPOSAL, REQUEST, check, answerText } from './items.js';
import { SITE_NAME } from './config.js';
import { app, $, $$, esc, toast, ask, run, practiceBar, paper, when } from './ui.js';
import { mountField } from './forms.js';

let me, cfg, props = [], reqs = [], unsub = [], viewOff = () => {}, main, shown = '';
const cur = () => props.slice().sort((a, b) => b.n - a.n)[0];

S.watchUser(async u => {
  unsub.forEach(f => f()); unsub = []; viewOff(); viewOff = () => {}; shown = ''; props = []; reqs = [];
  if (!u) return login();
  try { me = await api.account(u.uid); } catch (e) { console.error(e); me = null; }
  if (!me) { await S.signOut(); return toast('학생 계정이 아니에요. 선생님은 선생님 페이지로 들어가세요.'); }
  cfg = await api.cfg(); shell();
  const mine = [['studentId', '==', me.studentId]];
  let first = 2; const got = f => d => { f(d); if (first) { if (!--first) route(); } else changed(); };
  unsub.push(S.watch('proposals', mine, got(d => props = d)), S.watch('requests', mine, got(d => reqs = d)));
});
addEventListener('hashchange', () => me && main && route());

async function login() {
  main = null; let classes = [];
  try { classes = await S.list('classes'); } catch (e) { console.error(e); }
  classes.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  app.innerHTML = practiceBar('선생님 페이지에서 연습 데이터를 넣을 수 있어요. <a href="teacher.html">선생님 페이지</a>') + `<form class="paper login"><h1 class="big">${esc(SITE_NAME)}</h1><p style="font-size:18px;margin-top:8px">내가 기획한 게임을 진짜로 만들어요.</p>
  ${classes.length ? `<label class="label" for="cls">반</label><select class="in" id="cls">${classes.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
  <label class="label" for="num">번호</label><input class="in" id="num" type="number" min="1" required><label class="label" for="pin">비밀번호 6자리</label><input class="in" id="pin" type="password" inputmode="numeric" maxlength="6" required autocomplete="off">
  <p class="chk no" style="color:var(--fix);min-height:26px" role="alert"></p><button class="btn wide">들어가기</button>` : '<p class="empty" style="margin-top:20px">아직 반이 없어요. 선생님이 반을 만들면 들어갈 수 있어요.</p>'}</form>`;
  const f = $('form'); f.onsubmit = async e => {
    e.preventDefault(); const b = $('.btn', f), m = $('[role=alert]', f); if (!b) return; b.disabled = true; m.textContent = '';
    try { location.hash = ''; await api.loginStudent(classes.find(c => c.id === $('#cls').value), +$('#num').value, $('#pin').value); }
    catch (x) { m.textContent = x.message; b.disabled = false; }
  };
}
function shell() {
  app.innerHTML = practiceBar() + `<div class="wrap w-student"><aside class="side"><h1 class="big">${esc(SITE_NAME)}</h1><p style="font-weight:700">${esc(me.author)}</p>
  <nav><a href="#/">내 기획서</a><a href="#/games">게임 하기</a><a href="#/queue">제작 대기열</a></nav><ol class="steps"></ol><button class="out" style="margin-top:20px">나가기</button></aside><main></main></div>`;
  main = $('main'); $('.out').onclick = () => S.signOut();
}
function steps() {
  const p = cur(), s = p?.status, i = !p || s === 'draft' ? 0 : s === 'submitted' || s === 'revise' ? 1 : s === 'released' ? (reqs.some(r => r.gameId === p.id) ? 4 : 3) : 2;
  const fix = p ? api.tally('proposals', p).fix : 0;
  const sub = [[0, '질문 8개에 답해요'], [1, s === 'revise' ? `${fix}개를 고쳐서 다시 내세요` : '선생님이 보고 있어요'], [2, '차례를 기다려요'], [3, `${cfg.minPlays}판을 하면 수정 요청이 열려요`], [4, '승인되면 다음 버전에 들어가요']];
  $('.steps').innerHTML = ['기획서 쓰기', '선생님 검토', '게임 만들기', '플레이하기', '수정 요청'].map((t, k) => `<li class="${k < i ? 'done' : k === i ? 'now' : ''}">${t}${k === i ? `<small>${sub[k][1]}</small>` : ''}</li>`).join('');
}
// 글을 쓰는 중에 화면이 바뀌지 않도록, 단계가 바뀌었을 때만 다시 그린다
const keyOf = () => { const h = location.hash; return h + '|' + props.map(p => p.id + p.status + p.round).join() + '|' + reqs.map(r => r.id + r.status + r.round).join(); };
function changed() { if (keyOf() !== shown) { if (location.hash.startsWith('#/game/')) { shown = keyOf(); steps(); $('#mine') && drawMine(); } else route(); } }
function route() {
  viewOff(); viewOff = () => {}; shown = keyOf(); steps();
  const [, page, id] = location.hash.split('/');
  $$('.side nav a').forEach((a, i) => i === ({ games:1, game:1, request:1, queue:2 }[page] || 0) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
  const v = { games, game, request, queue }[page] || home;
  Promise.resolve(v(decodeURIComponent(id || ''))).catch(e => { console.error(e); main.innerHTML = '<section class="paper"><p class="empty">불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.</p></section>'; });
}

// ---------- 기획서 ----------
const clone = d => ({ title:d.title || '', answers:{ ...d.answers }, nums:{ ...d.nums } });
async function home() {
  const p = cur(), h = shown;
  if (!p || (p.status === 'released' && location.hash === '#/new')) return start(p);
  const drawing = (await S.get('drawings', p.id))?.data || ''; if (h !== shown) return;
  if (p.status === 'draft') {
    const st = { ...clone(p), drawing };
    return wizard({ items:PROPOSAL, st, title:() => st.title || '새 기획서', last:'선생님에게 내기',
      save:async () => { if (st.drawingDirty && st.drawing) { await api.saveDrawing(p, st.drawing); st.drawingDirty = false; } await api.saveProposal(p, st); },
      submit:async () => { await api.submitProposal(p, st); toast('선생님에게 냈어요'); } });
  }
  if (p.status === 'revise') return revise({ kind:'proposals', d:p, items:PROPOSAL, st:{ ...clone(p), drawing }, title:p.title, who:p.author,
    submit:async st => { if (st.drawingDirty) await api.saveDrawing(p, st.drawing); await api.submitProposal(p, st); toast('다시 냈어요'); } });
  const msg = {
    submitted:['선생님이 보고 있어요', '한 항목씩 도장을 찍고 있어요. 고칠 것이 있으면 여기에 나타나요.'],
    approved:['승인됐어요!', '제작 대기열에 들어갔어요. 차례가 되면 선생님이 만들기 시작해요.'],
    making:['지금 만들고 있어요', '완성되면 여기에 게임으로 가는 단추가 생겨요.'],
    released:['게임이 나왔어요', '직접 해 보고 바꾸고 싶은 점을 찾아보세요.'] }[p.status];
  main.innerHTML = `<div class="two">${paper(p.title, p.author, PROPOSAL, i => answerText(i, p), k => p.status === 'submitted' ? (stateOf(p, k).s === 'ok' && p.reviews[k].round < p.round ? 'ok' : 'wait') : 'ok', drawing)}
  <div class="stack"><section class="paper"><h2>${msg[0]}</h2><p style="margin-top:6px">${msg[1]}</p>${p.status === 'released' ? `<a class="btn wide" style="display:block;margin-top:18px" href="#/game/${encodeURIComponent(p.id)}">내 게임 하러 가기</a>` : p.status !== 'submitted' ? '<a class="btn line" style="margin-top:18px" href="#/queue">대기열 보기</a>' : ''}</section>
  ${p.status === 'released' ? '<a class="btn onmat" href="#/new">다음 게임 기획하기</a>' : ''}</div></div>`;
}
function start(prev) {
  main.innerHTML = `<section class="paper" style="max-width:820px"><h1 class="big">${prev ? '다음 게임을 기획해요' : '첫 게임을 기획해요'}</h1><p style="font-size:19px;margin:12px 0 18px">질문 8개에 답하면 기획서가 완성돼요. 선생님이 8개 모두 통과 도장을 찍으면 게임을 만들기 시작해요.</p>
  <div class="ref"><b>이렇게 쓰면 만들 수 없어요</b><p>총게임 만들어 주세요</p><b>이렇게 쓰면 만들 수 있어요</b><p>40초 안에 노릇한 붕어빵 12개를 굽는다</p></div><button class="btn wide" style="margin-top:22px">기획서 쓰기 시작</button></section>`;
  $('main .btn').onclick = e => run(e.target, async () => { const n = (prev?.n || 0) + 1; await api.newProposal(me, n); if (location.hash === '#/new') location.hash = '#/'; });
}
/** 한 화면에 질문 하나 */
function wizard({ items, st, title, save, submit, last }) {
  let i = Math.max(0, items.findIndex(it => !check(it, st).ok)), timer; if (items.every(it => check(it, st).ok)) i = items.length;
  const flush = async () => { clearTimeout(timer); timer = null; await save?.(); };
  const later = () => { clearTimeout(timer); timer = setTimeout(() => flush().catch(console.error), 900); };
  viewOff = () => { if (timer) flush().catch(console.error); };
  const draw = () => {
    const all = i === items.length, it = items[i], okAll = items.every(x => check(x, st).ok);
    main.innerHTML = `<section class="paper" style="max-width:900px"><div class="ph"><h1 class="big">${esc(title())}</h1><span>${all ? '모아 보기' : `${items.length}개 중 ${i + 1}번`}</span></div>
    <div class="nums8">${items.map((x, k) => `<button data-i="${k}" class="${check(x, st).ok ? 'ok' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${k + 1}번 ${x.name}">${k + 1}</button>`).join('')}</div>
    ${all ? items.map((x, k) => { const r = check(x, st); return `<div class="row"><div><b style="color:var(--g);font-size:15px">${k + 1}. ${x.name}</b><p style="font-size:18px">${x.type === 'drawing' ? (st.drawing ? `<img src="${esc(st.drawing)}" alt="내가 그린 그림" style="height:110px;border:1px solid var(--line)">` : '그림 없음') : esc((x.k === 'intro' ? st.title + ': ' : '') + answerText(x, st)) || '비어 있음'}</p></div><button class="btn small ${r.ok ? 'line' : ''}" data-i="${k}">${r.ok ? '고치기' : '채우기'}</button></div>`; }).join('')
      : `<h2>${it.q}</h2><p class="muted" style="margin:4px 0 14px">${it.hint}</p><div id="field"></div>${it.ex ? `<details class="ref"><summary style="cursor:pointer;font-weight:700">예시 보기</summary><p>${it.ex}</p></details>` : ''}`}
    <div class="bar">${i ? '<button class="btn line" data-go="-1">앞 질문</button>' : '<span></span>'}<button class="btn" data-go="1" ${all && !okAll ? 'disabled' : ''}>${all ? (okAll ? last : '빈 항목을 채우면 낼 수 있어요') : '다음'}</button></div></section>`;
    if (!all) mountField($('#field'), it, st, { onChange:r => { const b = $('[data-go="1"]'); b.disabled = !r.ok; b.textContent = r.ok ? '다음' : '빨간 줄을 고치면 넘어가요'; $(`.nums8 [data-i="${i}"]`).className = r.ok ? 'ok' : ''; later(); } });
    $('main section').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.i) { i = +b.dataset.i; draw(); }
      else if (b.dataset.go === '-1') { i--; draw(); }
      else if (b.dataset.go && !all) { i++; draw(); }
      else if (b.dataset.go && await ask('이대로 낼까요?', '내고 나면 선생님이 돌려줄 때까지 고칠 수 없어요.', last)) run(b, async () => { await flush(); await submit(); });
    };
  };
  draw();
}
/** 통과한 항목은 잠그고 보완 항목만 고친다 */
function revise({ kind, d, items, st, title, who, submit }) {
  const fixes = items.filter(i => stateOf(d, i.k).s === 'fix'), res = {};
  main.innerHTML = `<div class="two">${paper(title, who, items, i => answerText(i, d), k => stateOf(d, k).s, st.drawing)}<div class="stack">${fixes.map(i => `<section class="paper" style="padding:24px 26px"><h3>${items.indexOf(i) + 1}. ${i.name}</h3><p class="say"><b>선생님</b> ${esc(d.reviews[i.k].reason)}</p><div data-f="${i.k}" style="margin-top:14px"></div></section>`).join('')}<button class="btn wide" id="again"></button></div></div>`;
  const b = $('#again');
  const upd = () => { const left = fixes.filter(i => !res[i.k]).map(i => items.indexOf(i) + 1); b.disabled = !!left.length; b.textContent = left.length ? `${left.join(', ')}번을 고치면 다시 낼 수 있어요` : '다시 내기'; };
  for (const i of fixes) mountField($(`[data-f="${i.k}"]`), i, st, { prev:i.type === 'drawing' ? null : d.reviews[i.k], onChange:r => { res[i.k] = r.ok && (i.type !== 'drawing' || st.drawingDirty); upd(); } });
  b.onclick = () => run(b, () => submit(st));
}

// ---------- 게임 ----------
async function games() {
  const h = shown, gs = (await S.list('games')).sort((a, b) => b.updatedAt - a.updatedAt); if (h !== shown) return;
  main.innerHTML = gs.length ? `<div class="cards">${gs.map(g => `<a class="paper" href="#/game/${encodeURIComponent(g.id)}"><h2>${esc(g.title)}</h2><p>${esc(g.intro)}</p><p style="margin-top:12px;display:flex;justify-content:space-between;font-weight:700"><span>${esc(g.author)}</span><span class="tag">v${g.version}</span></p></a>`).join('')}</div>`
    : '<section class="paper" style="max-width:820px"><p class="empty">아직 완성된 게임이 없어요.</p><p>기획서가 승인되면 선생님이 만들어서 여기에 올려요.</p><a class="btn" style="margin-top:16px" href="#/">기획서 쓰러 가기</a></section>';
}
let G, plays;
async function game(id) {
  const h = location.hash; G = await S.get('games', id); if (!G) return games();
  cfg = await api.cfg(); plays = await api.myPlays(G, me); if (h !== location.hash) return;
  main.innerHTML = `<div class="stack"><section class="paper" style="padding:22px 26px"><div class="ph" style="margin-bottom:16px"><h1 class="big">${esc(G.title)}</h1><span>${esc(G.author)}, v${G.version}</span></div>
  <button class="btn wide" id="newer" style="margin-bottom:14px" hidden></button><iframe class="gframe" sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen" title="${esc(G.title)}"></iframe>
  <div class="bar" style="margin-top:14px"><p class="muted">조작: ${esc(G.control)}</p><button class="btn small line" id="one" disabled></button></div></section>
  <div class="cols2"><section class="paper" id="mine"></section><section class="paper"><h2>버전 기록</h2>${G.versions.slice().reverse().map(v => `<div class="row"><div><b>v${v.v}</b> <span class="muted">${when(v.at)}</span><p>${esc(v.note)}</p>${v.by?.length ? `<p class="muted">제안: ${esc(v.by.join(', '))}</p>` : ''}</div></div>`).join('')}</section></div></div>`;
  drawMine();
  const f = $('.gframe'), one = $('#one'); let ready = 30, busy = false;
  api.mountGame(f, G).then(ok => ok || toast('게임 파일을 찾을 수 없어요. 선생님께 알려 주세요.')).catch(e => { console.error(e); toast('게임을 불러오지 못했어요. 새로고침해 주세요.'); });
  const label = () => { one.disabled = ready > 0; one.textContent = ready > 0 ? `한 판 끝냈어요 (${ready}초 뒤)` : '한 판 끝냈어요'; };
  const count = async () => { if (ready > 5 || busy) return; busy = true; ready = 30; label(); try { plays = await api.addPlay(G, me); drawMine(); toast(`${plays}판째 기록했어요`); } catch (e) { console.error(e); } busy = false; };
  // 게임이 끝났다고 알려 주면 저절로 기록하고, 알려 주지 않는 게임은 단추로 기록한다 (너무 짧은 판은 세지 않음)
  const msg = e => { if (e.source === f.contentWindow && e.data === 'game-workshop:end') count(); };
  addEventListener('message', msg); label(); const t = setInterval(() => { if (ready > 0) { ready--; label(); } }, 1000); one.onclick = count;
  // 하는 동안 새 버전이 나오면 알려 준다. 옛 버전은 판 수가 기록되지 않는다
  const v = G.version, off = S.watch('games', [['studentId', '==', G.studentId]], gs => { const n = gs.find(g => g.id === id), b = $('#newer'); if (!b || !n || n.version <= v) return; b.hidden = false; b.textContent = `v${n.version} 나왔어요! 새 버전 하기`; b.onclick = () => { viewOff(); game(id); }; });
  viewOff = () => { removeEventListener('message', msg); clearInterval(t); off(); };
}
function drawMine() {
  const all = reqs.filter(r => r.gameId === G.id).sort((a, b) => b.version - a.version), now = all.find(r => r.version === G.version), left = cfg.minPlays - plays;
  const label = { submitted:'선생님이 보고 있어요', revise:'고쳐서 다시 내세요', approved:'승인됐어요. 다음 버전에 들어가요', applied:'게임에 반영됐어요' };
  $('#mine').innerHTML = `<h2>수정 요청</h2>${G.version >= cfg.maxVersion ? `<p>이 게임은 마지막 버전 v${cfg.maxVersion}까지 완성됐어요.</p>`
    : now ? '' : `<p>${left > 0 ? `v${G.version} 게임을 ${left}판 더 하면 요청할 수 있어요.` : `v${G.version} 게임을 충분히 해 봤어요. 바꾸고 싶은 것 한 가지를 골라 보세요.`}</p><div class="dots" role="img" aria-label="${cfg.minPlays}판 중 ${Math.min(plays, cfg.minPlays)}판">${Array.from({ length:cfg.minPlays }, (_, i) => `<i class="${i < plays ? 'on' : ''}"></i>`).join('')}</div>${left > 0 ? '' : `<a class="btn" href="#/request/${encodeURIComponent(G.id)}">수정 요청 쓰기</a>`}`}
  ${all.map(r => `<div class="row"><div><b>${esc(r.answers.what)}</b><p class="${r.status === 'revise' ? '' : 'muted'}">${r.status === 'applied' ? `v${r.appliedIn}에 반영됐어요` : label[r.status]}</p></div>${r.status === 'revise' ? `<a class="btn small" href="#/request/${encodeURIComponent(G.id)}/${r.version}">고치기</a>` : ''}</div>`).join('')}`;
}
async function request(id) {
  const h = shown, g = await S.get('games', id); if (!g) return games();
  const v = +location.hash.split('/')[3] || g.version, r = reqs.find(x => x.gameId === id && x.version === v), back = '#/game/' + encodeURIComponent(id);
  if (r?.status === 'revise') return revise({ kind:'requests', d:r, items:REQUEST, st:clone(r), title:`${r.title} 수정 요청`, who:r.author, submit:async st => { await api.resubmitRequest(r, st); toast('다시 냈어요'); location.hash = back; } });
  if (r || await api.myPlays(g, me) < cfg.minPlays || g.version >= cfg.maxVersion) { location.hash = back; return; }
  if (h !== shown) return;
  const key = 'gw-req-' + api.requestId(g, me), st = { answers:JSON.parse(localStorage.getItem(key) || '{}') };
  wizard({ items:REQUEST, st, title:() => `${g.title} 수정 요청`, last:'요청 내기', save:async () => localStorage.setItem(key, JSON.stringify(st.answers)),
    submit:async () => { await api.submitRequest(g, me, st); localStorage.removeItem(key); toast('수정 요청을 냈어요'); location.hash = back; } });
}
async function queue() {
  main.innerHTML = '<div class="cols2"><section class="paper" id="ql"></section><section class="paper" id="qd"></section></div>';
  viewOff = S.watch('builds', [], bs => {
    const row = (b, i) => `<div class="row"><div><b style="font-size:19px">${i != null ? i + 1 + '. ' : ''}${esc(b.title)}</b><p class="muted">${esc(b.author)}</p></div><span class="tag">${b.v === 1 ? '새 게임' : `v${b.v}로 고치기`}</span></div>`;
    const mk = bs.filter(b => b.status === 'making'), wt = bs.filter(b => b.status === 'waiting').sort((a, b) => a.approvedAt - b.approvedAt), dn = bs.filter(b => b.status === 'done').sort((a, b) => b.doneAt - a.doneAt).slice(0, 8);
    $('#ql').innerHTML = `<h2>지금 만드는 게임</h2>${mk.map(b => row(b)).join('') || '<p>지금은 없어요.</p>'}<h2 style="margin-top:26px">기다리는 차례</h2>${wt.map(row).join('') || '<p>기다리는 게임이 없어요.</p>'}`;
    $('#qd').innerHTML = `<h2>이번 주 제작</h2><p>일주일에 ${cfg.weeklyLimit}개까지 만들어요. 이번 주에 ${api.usedThisWeek(bs)}개를 시작했어요.</p><h2 style="margin-top:26px">완성된 것</h2>${dn.map(b => row(b)).join('') || '<p>아직 없어요.</p>'}`;
  });
}
