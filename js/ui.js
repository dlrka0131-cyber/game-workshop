import { S } from './api.js';
import { SITE_NAME } from './config.js';
export const app = document.getElementById('app');
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
document.title = document.title.replace('게임 공작소', SITE_NAME);
export const icon = ok => `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="${ok ? '#1f4fc4' : '#c9271d'}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ok ? 'M3 11l5 5L17 5' : 'M4 4l12 12M16 4L4 16'}"/></svg>`;
export const stampHTML = (s, hit) => s === 'ok' ? `<span class="stamp${hit ? ' hit' : ''}">통과</span>` : s === 'fix' ? `<span class="stamp fix${hit ? ' hit' : ''}">보완</span>` : '<span class="stamp wait">보는 중</span>';
export function toast(t) { $('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3200); }
/** word 를 주면 그 글자를 똑같이 적어야 단추가 눌린다 */
export function ask(title, body, yes, no = '아니요', word) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<h2>${esc(title)}</h2><p style="margin-top:8px;white-space:pre-line">${esc(body)}</p>${word ? `<label class="label" for="word">지우려면 “${esc(word)}”라고 적으세요</label><input class="in" id="word" autocomplete="off">` : ''}<div class="bar"><button class="btn line" value="n">${esc(no)}</button><button class="btn" value="y"${word ? ' disabled' : ''}>${esc(yes)}</button></div>`;
    document.body.append(d); d.showModal();
    if (word) $('#word', d).oninput = e => { $('[value=y]', d).disabled = e.target.value.trim() !== word; };
    d.onclick = e => { const b = e.target.closest('button'); if (b) d.close(b.value); };
    d.onclose = () => { d.remove(); res(d.returnValue === 'y'); };
  });
}
/** 버튼을 누르는 동안 잠그고, 실패하면 이유를 보여 준다 */
export async function run(btn, fn) {
  if (btn?.disabled) return; if (btn) btn.disabled = true;
  try { return await fn(); }
  catch (e) { console.error(e); toast(/permission/.test(e.code || '') ? '저장할 수 없어요. 새로고침한 뒤 다시 해 보세요.' : e.code ? '저장하지 못했어요. 인터넷 연결을 확인해 주세요.' : e.message); }
  finally { if (btn?.isConnected) btn.disabled = false; }
}
export const practiceBar = extra => S.mode === 'local' ? `<div class="practice">연습 모드: 글이 이 컴퓨터에만 저장돼요. ${extra || ''}</div>` : '';
export const when = t => t ? new Date(t).toLocaleDateString('ko-KR', { month:'long', day:'numeric' }) : '';
/** 기획서나 요청서 한 장. st(k) 가 도장 상태를 돌려준다 */
export function paper(title, who, items, val, st, drawing) {
  return `<section class="paper"><div class="ph"><h1 class="big">${esc(title)}</h1><span>${esc(who)}</span></div>${items.map((it, i) => `<div class="q"><div><b>${i + 1}. ${it.name}</b>${it.type === 'drawing' ? (drawing ? `<img src="${esc(drawing)}" alt="학생이 그린 화면 그림">` : '<p>그림 없음</p>') : `<p>${esc(val(it))}</p>`}</div>${st ? stampHTML(st(it.k)) : ''}</div>`).join('')}</section>`;
}
