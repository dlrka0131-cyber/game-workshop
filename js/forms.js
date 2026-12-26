// 항목 하나를 적는 칸(글, 숫자, 그림)과 자동 검사 표시. 기획서와 수정 요청서가 함께 씁니다.
import { check } from './items.js';
import { esc, icon, $, $$, toast } from './ui.js';

export const lines = r => r.lines.map(l => `<li class="${l.ok ? '' : 'no'}">${icon(l.ok)}<span>${esc(l.text)}</span></li>`).join('');
const marked = (t, ms) => { let h = '', p = 0; for (const [a, b] of ms) { if (a < p) continue; h += esc(t.slice(p, a)) + `<mark>${esc(t.slice(a, b))}</mark>`; p = b; } return h + esc(t.slice(p)) + ' '; };

export function mountField(root, item, st, { prev, onChange }) {
  const val = st.answers[item.k] || '';
  root.innerHTML = (item.k === 'intro' ? `<label class="label" for="f-title">게임 이름</label><input class="in" id="f-title" maxlength="20" value="${esc(st.title)}" autocomplete="off"><label class="label" for="f-intro">소개</label>` : '')
    + (item.type === 'numbers' ? numbersHTML(st.nums) : item.type === 'drawing' ? drawHTML() : `<div class="ta"><div class="back" aria-hidden="true"></div><textarea class="in" id="f-${item.k}" maxlength="300" aria-label="${esc(item.q)}">${esc(val)}</textarea></div>`)
    + `<ul class="chk" aria-live="polite"></ul>`;
  const refresh = () => {
    const r = check(item, st, prev);
    $('.chk', root).innerHTML = lines(r);
    const b = $('.back', root); if (b) b.innerHTML = marked(st.answers[item.k] || '', r.marks);
    onChange?.(r); return r;
  };
  const ta = $('textarea', root);
  if (ta) {
    const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 4 + 'px'; };
    ta.oninput = () => { st.answers[item.k] = ta.value; fit(); refresh(); }; fit();
  }
  const ti = $('#f-title', root); if (ti) ti.oninput = () => { st.title = ti.value; refresh(); };
  if (item.type === 'numbers') $$('[data-n]', root).forEach(e => e.oninput = () => {
    const k = e.dataset.n; st.nums[k] = e.type === 'number' ? (e.value === '' ? null : Math.floor(+e.value)) : e.value; refresh();
  });
  if (item.type === 'drawing') mountDraw(root, st, refresh);
  refresh();
}
const opt = (list, v) => list.map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('');
function numbersHTML(n) {
  n.goalUnit ||= '개'; n.xunit ||= '초';
  const num = (k, l) => `<input class="in" type="number" min="0" max="9999" data-n="${k}" aria-label="${l}" value="${n[k] ?? ''}">`;
  return `<div class="nform"><div><label>제한 시간</label>${num('time', '제한 시간')}초</div>
  <div><label>목표</label>${num('goal', '목표')}<select class="in" data-n="goalUnit" aria-label="목표 단위">${opt(['개', '점', '단계', '명', 'm'], n.goalUnit)}</select></div>
  <div><label>목숨</label>${num('lives', '목숨')}개</div>
  <div><label>내가 정한 숫자</label><input class="in xn" data-n="xname" maxlength="12" placeholder="예) 타는 시간" aria-label="내가 정한 숫자의 이름" value="${esc(n.xname)}">${num('x', '내가 정한 숫자')}<select class="in" data-n="xunit" aria-label="내가 정한 숫자의 단위">${opt(['초', '개', '칸', '점', '배', '번'], n.xunit)}</select></div></div>`;
}

// ---- 그림 ----
const COLORS = [['검정', '#1d2b2a'], ['빨강', '#e0392e'], ['주황', '#f08a24'], ['노랑', '#f7c821'], ['초록', '#2f9e55'], ['파랑', '#2b6fd6'], ['갈색', '#8d5a34']];
const drawHTML = () => `<div class="draw"><div class="tools">${COLORS.map(([n, c], i) => `<button type="button" class="c" data-c="${c}" style="background:${c}" aria-label="${n}" aria-pressed="${!i}"></button>`).join('')}
 <button type="button" class="t" data-c="#fff" aria-pressed="false">지우개</button>${[['얇게', 4], ['굵게', 12]].map(([n, w], i) => `<button type="button" class="t" data-w="${w}" aria-pressed="${!i}">${n}</button>`).join('')}
 <button type="button" class="t" data-a="undo">되돌리기</button><button type="button" class="t" data-a="clear">모두 지우기</button><label class="t" style="cursor:pointer">사진 올리기<input type="file" accept="image/*" hidden></label></div><canvas width="960" height="600" aria-label="그림판"></canvas></div>`;
/** Firestore 문서 하나에 들어가도록 약 250KB 아래로 압축 */
export function shrink(cv) {
  let c = cv;
  for (const w of [960, 760, 560]) {
    if (w < cv.width) { c = document.createElement('canvas'); c.width = w; c.height = Math.round(cv.height * w / cv.width); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); }
    for (const q of [.85, .7, .5]) { const d = c.toDataURL('image/webp', q); if (d.length < 250000) return d; }
  }
  return c.toDataURL('image/jpeg', .4);
}
function mountDraw(root, st, refresh) {
  const cv = $('canvas', root), g = cv.getContext('2d', { willReadFrequently:true }); let color = COLORS[0][1], width = 4, on = false, undo = [], p;
  const blank = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 960, 600); };
  const put = img => { blank(); const s = Math.min(960 / img.width, 600 / img.height); g.drawImage(img, (960 - img.width * s) / 2, (600 - img.height * s) / 2, img.width * s, img.height * s); };
  const keep = () => { undo.push(g.getImageData(0, 0, 960, 600)); if (undo.length > 15) undo.shift(); };
  const done = empty => { st.drawing = empty ? '' : shrink(cv); st.drawingDirty = true; refresh(); };
  blank(); if (st.drawing) { const i = new Image(); i.onload = () => put(i); i.src = st.drawing; }
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 960 / r.width, (e.clientY - r.top) * 600 / r.height]; };
  const line = (a, b) => { g.strokeStyle = color; g.lineWidth = color === '#fff' ? width * 4 : width; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); keep(); on = true; p = at(e); line(p, p); };
  cv.onpointermove = e => { if (on) { const n = at(e); line(p, n); p = n; } };
  cv.onpointerup = cv.onpointercancel = () => { if (on) { on = false; done(); } };
  $('.tools', root).onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const k of ['c', 'w']) if (b.dataset[k]) { k === 'c' ? color = b.dataset.c : width = +b.dataset.w; $$(`[data-${k}]`, root).forEach(x => x.setAttribute('aria-pressed', x === b)); }
    if (b.dataset.a === 'undo' && undo.length) { g.putImageData(undo.pop(), 0, 0); done(!undo.length && !g.getImageData(0, 0, 960, 600).data.some(v => v < 250)); }
    if (b.dataset.a === 'clear') { keep(); blank(); done(true); }
  };
  $('input[type=file]', root).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const i = await createImageBitmap(f); keep(); put(i); done(); } catch { toast('그림 파일을 열 수 없어요. 사진(JPG, PNG)을 골라 주세요.'); }
  };
}
