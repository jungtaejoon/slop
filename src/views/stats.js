// admins: where visitors come from (referrals, one per browser session) and what they read (page_views)
import { api, S, $, app } from '../core.js';
import { alltestsDashboard } from './stats-alltests.js';
import { siteDashboard } from './stats-site.js';

let range = 7, site = 'slop', timer = null;

export async function renderStats() {
  clearInterval(timer);
  { const m = /^#\/stats\/(slop|blog|alltests)\b/.exec(location.hash); if (m) site = m[1]; }
  if (api.me?.role !== 'admin') { app.innerHTML = '<div class="banner warnb">관리자만 볼 수 있어요.</div>'; return; }
  if (!$('#statsRoot')) app.innerHTML = '<div id="statsRoot"><div class="skel"></div></div>';
  await draw();
  // keep it live while the page is open
  timer = setInterval(() => { if (S.view.name !== 'stats') return clearInterval(timer); if (!document.hidden) draw(); }, 60e3);
}

const header = () => `<div><h1>유입 모니터링${site === 'alltests' ? ' · alltests' : ''}</h1><p class="muted" style="margin:4px 0 0">방문은 브라우저 세션당 한 번, 처음 들어온 페이지와 출처만 세요. IP·쿠키 같은 개인 정보는 저장하지 않아요. 1분마다 새로 고쳐요.</p>
      <div class="chips" style="margin-top:8px">${[['slop', 'Slop'], ['blog', 'Slop 로그(블로그)'], ['alltests', 'alltests']].map(([k, l]) => `<button class="chip${k === site ? ' on' : ''}" data-site="${k}" aria-pressed="${k === site}"><b>${l}</b></button>`).join('')}</div>
      <div class="chips" style="margin-top:6px">${[1, 7, 30, 90].map((n) => `<button class="chip${n === range ? ' on' : ''}" data-range="${n}" aria-pressed="${n === range}">${n === 1 ? '오늘' : `최근 ${n}일`}</button>`).join('')}</div></div>`;
function bindChips() {
  $('#statsRoot').querySelectorAll('[data-site]').forEach((b) => b.addEventListener('click', () => { site = b.dataset.site; draw(); }));
  $('#statsRoot').querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { range = +b.dataset.range; draw(); }));
}

async function draw() {
  const want = site;
  let body;
  try { body = await (want === 'alltests' ? alltestsDashboard(range) : siteDashboard(want, range)); }
  catch (e) { console.error(e); body = '<div class="banner warnb">통계를 불러오지 못했어요.</div>'; }
  if (S.view.name !== 'stats' || !$('#statsRoot') || site !== want) return;
  $('#statsRoot').innerHTML = `<div style="display:flex;flex-direction:column;gap:14px;max-width:920px">${header()}${body}</div>`;
  bindChips();
}
