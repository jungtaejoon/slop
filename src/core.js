// Shared state, taxonomy and the small UI pieces every view uses.
import { createSupabaseApi } from './api/supabase.js';
import { createDemoApi } from './api/demo.js';
import { withBlocking } from './api/blocking.js';
import { esc } from './text.js';
import { lang, tt } from './i18n.js';

const SB_URL = import.meta.env.VITE_SUPABASE_URL, SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const api = withBlocking(SB_URL && SB_KEY ? createSupabaseApi(SB_URL, SB_KEY) : createDemoApi());

export const KINDS = { html: ['실행물', '올리면 바로 실행돼요'], image: ['이미지', '그림·사진·디자인'], text: ['글', '글·프롬프트·아이디어'], code: ['코드', '복사해서 쓰는 코드'], link: ['링크', '밖에 있는 결과물'] };
export const FLAIRS = { opinion: '의견', gem: '가치 발견', improve: '개선 제안', question: '질문', info: '출처·정보' };
export const TOOLS = ['Claude', 'ChatGPT', 'Gemini', 'Google Flow', 'Midjourney', 'Stable Diffusion', 'DALL·E', 'Flux', 'Suno', 'Udio', 'Sora', 'Runway', 'Cursor', 'Copilot', 'v0', 'Lovable'];
export const REPORT_REASONS = ['스팸·광고', '악성 코드·위험한 실행물', '혐오·괴롭힘', '개인정보 노출', '저작권 침해', '잘못된 게시판', '기타'];
export const MAX_CODE = 400 * 1024, MAX_BODY = 40000;

export const S = {
  prefs: { sort: 'rec', win: 'week', layout: 'card', csort: 'best', clang: lang === 'en' ? 'en' : 'all' }, // English visitors start on English posts
  view: { name: 'boot' }, q: '',
  cache: new Map(),          // post id -> post object (counts are mutated in place on vote)
  votes: { p: {}, c: {} },   // my votes
  saves: new Set(), reports: new Set(), unread: 0,
  ai: new Set(),             // usernames of the AI accounts Slop runs (shown with an AI badge)
  d: null, c: null,          // post-detail and compose state
  justPublishedVideoId: null, // consumed on the first visit after posting
  comms: new Map(),          // community id -> community
  my: new Map(),             // followed community id -> my role ('member' | 'mod')
};
try { Object.assign(S.prefs, JSON.parse(localStorage.getItem('slop-prefs') || '{}')); } catch { /* defaults */ }
export const savePrefs = () => { try { localStorage.setItem('slop-prefs', JSON.stringify(S.prefs)); } catch { /* ignore */ } };

export const $ = (s, r = document) => r.querySelector(s);
export const app = document.getElementById('app');
export const me = () => api.me;
export const isMod = () => ['mod', 'admin'].includes(api.me?.role);
export const canWrite = () => !!(api.me && !api.me.banned);
export const isCommunityMod = (cid) => isMod() || S.my.get(cid) === 'mod';
export const anyCommunityMod = () => isMod() || [...S.my.values()].includes('mod');
export const followIds = () => [...S.my.keys()];
export const followedComms = () => followIds().map((id) => S.comms.get(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
export const remember = (c) => { if (c) S.comms.set(c.id, Object.assign(S.comms.get(c.id) || {}, c)); return c && S.comms.get(c.id); };
export const commBySlug = (slug) => [...S.comms.values()].find((c) => c.slug === slug) || null;
export const commLink = (c) => (c ? `<a class="cat" href="#/c/${esc(c.slug)}">${cav(c)}${esc(c.name)}</a>` : '<span class="cat">알 수 없는 커뮤니티</span>');

export async function loadMyCommunities() {
  S.my = new Map();
  if (!api.me) return;
  try { for (const { role, community } of await api.myCommunities()) { remember(community); S.my.set(community.id, role); } } catch (e) { console.error(e); }
}

// follow / unfollow with an optimistic button update
export async function toggleFollow(cid) {
  if (!requireLogin('팔로우하려면 로그인해 주세요')) return;
  const on = !S.my.has(cid), c = S.comms.get(cid);
  if (!on && S.my.get(cid) === 'mod') { toast('운영 중인 커뮤니티는 팔로우를 끊을 수 없어요'); return; }
  on ? S.my.set(cid, 'member') : S.my.delete(cid);
  if (c) c.members += on ? 1 : -1;
  const sync = () => { document.querySelectorAll(`[data-act="follow"][data-id="${cid}"]`).forEach((b) => { b.textContent = S.my.has(cid) ? '팔로우 중' : '팔로우'; b.classList.toggle('pri', !S.my.has(cid)); }); document.querySelectorAll(`[data-members="${cid}"]`).forEach((el) => (el.textContent = c?.members ?? '')); window.dispatchEvent(new Event('slop:follows')); };
  sync();
  try { await (on ? api.follow(cid) : api.unfollow(cid)); toast(on ? `${c?.name || '커뮤니티'}를 팔로우했어요` : '팔로우를 끊었어요'); }
  catch (e) { on ? S.my.delete(cid) : S.my.set(cid, 'member'); if (c) c.members += on ? -1 : 1; sync(); toast(errMsg(e)); }
}
export const followBtn = (c, sm) => c ? `<button class="btn${sm ? ' sm' : ''}${S.my.has(c.id) ? '' : ' pri'}" data-act="follow" data-id="${c.id}">${S.my.has(c.id) ? '팔로우 중' : '팔로우'}</button>` : '';
// The app lives at BASE_PATH (e.g. /slop/). Posts and communities also exist as real
// paths (/slop/p/<id>/, /slop/c/<slug>/), built for search engines and link previews.
// Those pages load this same app, which then takes the route from the path (no hash yet).
export const BASE_PATH = new URL(document.baseURI).pathname.replace(/[^/]*$/, '');
// inside the iOS app (Capacitor) the page is served from capacitor://localhost, so links meant
// for other people and sign-in e-mails must point at the public site instead
export const isNativeApp = !/^https?:$/.test(location.protocol) || !!window.Capacitor?.isNativePlatform?.();
export const PUBLIC_SITE = 'https://slop.ai.kr/';
export const siteBase = () => (isNativeApp ? PUBLIC_SITE : location.origin + BASE_PATH);
export function currentHash() {
  if (location.hash.replace(/^#\/?/, '')) return location.hash;
  const rest = location.pathname.startsWith(BASE_PATH) ? location.pathname.slice(BASE_PATH.length) : '';
  const m = rest.match(/^(p|c|u)\/([^/]+)\/?$/), doc = rest.match(/^(terms|privacy)\/?$/);
  return m ? `#/${m[1]}/${m[2]}` : doc ? `#/${doc[1]}` : location.hash || '#/';
}
// before navigating away from a path page, give the address the app's own form, so hash links stay in this page
export function toAppUrl() { if (location.pathname !== BASE_PATH) history.replaceState(history.state, '', BASE_PATH + location.search + currentHash()); }
export const go = (h) => { toAppUrl(); if (location.hash === '#' + h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };
// like go(), but replaces the current history entry (for redirects, so Back doesn't bounce)
export const replaceTo = (h) => { toAppUrl(); if (location.hash === '#' + h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.replace(location.pathname + location.search + '#' + h); };

let toastT;
export function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2800); }
export const errMsg = (e, fallback = '저장하지 못했어요. 다시 시도해 주세요.') =>
  e?.code === '42501' ? (api.me?.banned ? '작성이 제한된 계정이에요.' : '권한이 없어요.') : e?.code === '23505' ? '이미 쓰이고 있는 값이에요.' : e?.code === '54000' ? '커뮤니티는 하루에 두 개까지 만들 수 있어요.' : e?.code === 'SL429' ? '짧은 시간에 너무 많이 올렸어요. 잠시 후 다시 해 주세요.' : e?.code === 'too_large' ? e.message : e?.code === 'demo' ? e.message : fallback;

// privacy-friendly visit counts: one count per page per browser session, nothing about the visitor
// posts this browser has looked at (the post page, or a moment in Swipe); recommendations sink them
const SEEN_KEY = 'slop-seen-posts';
export function seenPosts() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch { return []; } }
function markSeen(id) { try { const s = seenPosts().filter((x) => x !== id); s.push(id); localStorage.setItem(SEEN_KEY, JSON.stringify(s.slice(-200))); } catch { /* private mode */ } }
// short "why am I seeing this" labels for recommended posts
export const REC_REASONS = { taste: '좋아한 글과 비슷해요', new: '새 글 · 첫 판정을 기다려요', gem: '보석 판정을 받은 글', follow: '팔로우한 커뮤니티', popular: '반응이 많은 글', explore: '새로운 발견', judged: '이미 판정한 글' };
// one shuffle per visit: the exploration part of recommendations stays stable while paging
export const REC_SEED = Math.floor(Math.random() * 1e6);

export function countView(key) {
  if (!key || navigator.webdriver || /bot|crawl|spider|slurp|headless|preview|lighthouse|yeti|daumoa|daum\/\d|scrap|python|curl|wget|httpclient|okhttp|java\/|facebookexternalhit|bytespider|ia_archiver/i.test(navigator.userAgent)) return;
  const pid = /^p\/([0-9a-f-]{36})$/.exec(key); if (pid) markSeen(pid[1]);
  try { const seen = JSON.parse(sessionStorage.getItem('slop-seen') || '[]'); if (seen.includes(key)) return; seen.push(key); sessionStorage.setItem('slop-seen', JSON.stringify(seen.slice(-300))); } catch { /* count anyway */ }
  api.trackView?.(key);
}

// where this visit came from: counted once per browser session (first page only), nothing about the visitor
const SOURCES = [[/(^|\.)google\./, 'google'], [/(^|\.)naver\.(com|me)$/, 'naver'], [/(^|\.)daum\.net$|(^|\.)kakao\.com$/, 'daum-kakao'],
  [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'], [/(^|\.)yahoo\./, 'yahoo'], [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'x'],
  [/(^|\.)facebook\.com$|^fb\.me$/, 'facebook'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)threads\.(net|com)$/, 'threads'],
  [/(^|\.)youtube\.com$|^youtu\.be$/, 'youtube'], [/(^|\.)reddit\.com$/, 'reddit'], [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'linkedin'],
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, 'chatgpt'], [/(^|\.)perplexity\.ai$/, 'perplexity'], [/(^|\.)claude\.ai$/, 'claude'],
  [/(^|\.)github\.com$/, 'github']];
export function referralSource(ref, search = '') {
  const utm = /[?&]utm_source=([^&#]+)/.exec(search);
  if (utm) return 'utm:' + decodeURIComponent(utm[1]).toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 50) || 'utm';
  if (!ref) return 'direct';
  if (/^android-app:/.test(ref)) return 'app';
  let u; try { u = new URL(ref); } catch { return 'direct'; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, '');
  if (host === location.hostname.replace(/^www\./, '')) return null; // moving around inside Slop
  if (host === 'jungtaejoon.github.io') return u.pathname.startsWith('/blog') ? 'slop-log' : 'jungtaejoon.github.io';
  for (const [re, name] of SOURCES) if (re.test(host)) return name;
  return host.replace(/[^a-z0-9.-]/g, '').slice(0, 60) || 'direct';
}
export function countReferral(landing) {
  if (navigator.webdriver || /bot|crawl|spider|slurp|headless|preview|lighthouse|yeti|daumoa|daum\/\d|scrap|python|curl|wget|httpclient|okhttp|java\/|facebookexternalhit|bytespider|ia_archiver/i.test(navigator.userAgent)) return;
  try { if (sessionStorage.getItem('slop-ref')) return; sessionStorage.setItem('slop-ref', '1'); } catch { /* count anyway */ }
  const src = referralSource(document.referrer, location.search);
  if (src) api.trackReferral?.(src, landing || 'other');
}

export function requireLogin(msg = '로그인이 필요해요') {
  if (api.me) { if (api.me.banned) { toast('작성이 제한된 계정이에요'); return false; } return true; }
  toast(msg); try { sessionStorage.setItem('slop-after-login', currentHash()); } catch { /* ignore */ }
  go('/login'); return false;
}

export function avatarHtml(a, size = 16) {
  if (a?.avatar) return `<img class="av" src="${esc(a.avatar)}" alt="" width="${size}" height="${size}" loading="lazy" referrerpolicy="no-referrer">`;
  const ch = (a?.name || 'S').trim().slice(0, 1).toUpperCase();
  return `<span class="av av-fallback" style="width:${size}px;height:${size}px">${esc(ch)}</span>`;
}
// accounts run by Slop's AI panel are always labelled
export const isAi = (a) => !!a?.username && S.ai.has(a.username);
export const aiBadge = (a) => (isAi(a) ? '<span class="aib" title="Slop이 운영하는 AI 계정이에요. 의견만 남기고 표는 던지지 않아요.">AI</span>' : '');
export function who(a, isExample) {
  if (!a) return `<span class="who">${avatarHtml({ name: 'S' })}<span>${isExample ? 'Slop 예시' : '탈퇴한 사용자'}</span></span>`;
  return `<a class="who" href="#/u/${esc(a.username)}">${avatarHtml(a)}<span>${esc(a.name)}${api.me?.id === a.id ? ' (나)' : ''}</span>${aiBadge(a)}</a>`;
}

export function sandboxFrame(code, title = '실행물') {
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock allow-modals');
  f.setAttribute('referrerpolicy', 'no-referrer');
  f.title = title; f.srcdoc = code; return f;
}

/* ---------- what you get back for a verdict: how everyone else judged it ---------- */
const dayKey = () => 'slop-judged-' + new Date().toISOString().slice(0, 10);
export const judgeStats = () => { try { return { n: +localStorage.getItem(dayKey()) || 0, agree: +localStorage.getItem(dayKey() + '-a') || 0, known: +localStorage.getItem(dayKey() + '-k') || 0 }; } catch { return { n: 0, agree: 0, known: 0 }; } };
// counts today's verdict; up0 / down0 are the others' votes before mine
export function recordVerdict(d, up0, down0) {
  const s = judgeStats(), tot = up0 + down0, same = d > 0 ? up0 : down0;
  try { localStorage.setItem(dayKey(), s.n + 1); if (tot) { localStorage.setItem(dayKey() + '-k', s.known + 1); if (same * 2 >= tot) localStorage.setItem(dayKey() + '-a', s.agree + 1); } } catch { /* */ }
}
export function revealHtml(d, up0, down0) {
  const tot = up0 + down0, same = d > 0 ? up0 : down0, pct = tot ? Math.round((same / tot) * 100) : 0, g = tot ? Math.round((up0 / tot) * 100) : 50;
  const mine = d > 0 ? '<b class="rv-g">▲ 보석</b>' : '<b class="rv-s">▼ 슬롭</b>';
  if (!tot) return `<div class="reveal"><p class="rv-h"><span>내 판정:</span> ${mine}</p><p class="rv-t">첫 판정이에요. 다른 사람의 판정이 모이면 비교해 볼 수 있어요.</p></div>`;
  return `<div class="reveal"><p class="rv-h"><span>내 판정:</span> ${mine}</p>
    <div class="rv-bar" aria-hidden="true"><i style="width:${g}%"></i></div>
    <p class="rv-n"><span class="rv-g">보석 ${up0}</span><span class="rv-s">슬롭 ${down0}</span></p>
    <p class="rv-t">${pct >= 50 ? `다른 사람 ${tot}명 중 ${pct}%가 나와 같은 판정이에요.` : `다른 사람 ${tot}명 중 ${pct}%만 나와 같아요. 소수 의견이에요.`}</p></div>`;
}

/* ---------- dialog ---------- */
export function openDialog({ title, desc, reasons, submit, onSubmit, noteLabel = '자세한 내용 (선택)', noNote = false }) {
  const d = $('#dlg'), f = $('#dlgForm'), back = document.activeElement;
  f.innerHTML = `<h2>${esc(title)}</h2>${desc ? `<p class="muted" style="margin:0;font-size:13px">${esc(desc)}</p>` : ''}
    ${reasons ? `<div class="reasons" role="radiogroup">${reasons.map((r, i) => `<label><input type="radio" name="rsn" value="${esc(r)}"${i ? '' : ' checked'}> ${esc(r)}</label>`).join('')}</div>` : ''}
    ${noNote ? '' : `<textarea id="dlgNote" rows="3" maxlength="500" placeholder="${esc(noteLabel)}"></textarea>`}
    <div class="row"><span class="hint" id="dlgSt"></span><span class="sp"></span><button type="button" class="btn sm" id="dlgCancel">취소</button><button type="submit" class="btn sm pri">${esc(submit)}</button></div>`;
  d.hidden = false; (f.querySelector('input') || f.querySelector('textarea') || f.querySelector('[type=submit]'))?.focus();
  const close = () => { d.hidden = true; f.innerHTML = ''; back?.focus?.(); };
  $('#dlgCancel').onclick = close; d.onclick = (e) => { if (e.target === d) close(); }; f.onkeydown = (e) => { if (e.key === 'Escape') close(); };
  f.onsubmit = async (e) => {
    e.preventDefault(); const reason = f.querySelector('input[name=rsn]:checked')?.value || '', note = $('#dlgNote')?.value.trim() || '', b = f.querySelector('[type=submit]'); b.disabled = true;
    try { await onSubmit(reason, note); close(); } catch (err) { b.disabled = false; $('#dlgSt').textContent = errMsg(err); }
  };
}

// block or unblock someone; blocking asks first, then the current page redraws without them
export function toggleBlock(uid, name) {
  if (!api.me) { requireLogin('차단하려면 로그인해 주세요'); return; }
  const redraw = () => { S.d?.unsub?.(); S.d = null; window.dispatchEvent(new HashChangeEvent('hashchange')); }; // drop the open post so it reloads
  if (api.isBlocked(uid)) { api.unblock(uid).then(() => { toast('차단을 풀었어요'); redraw(); }, (e) => toast(errMsg(e))); return; }
  openDialog({ title: `${name || '이 사용자'} 차단`, noNote: true, submit: '차단하기',
    desc: '이 사람의 글과 댓글이 보이지 않고, 이 사람의 반응은 알림으로 오지 않아요. 상대에게는 알리지 않아요. 설정에서 언제든 풀 수 있어요. 규칙을 어긴 글이라면 신고도 함께 해 주세요.',
    onSubmit: async () => { await api.block(uid); toast('차단했어요'); redraw(); } });
}

/* ---------- votes ---------- */
const scoreOf = (o) => (o ? o.up - o.down : 0);
export function voteInner(t, id) {
  const o = t === 'p' ? S.cache.get(id) : S.d?.comments.find((c) => c.id === id), mine = S.votes[t][id] || 0;
  return `<button class="up" data-act="vote" data-t="${t}" data-id="${id}" data-d="1" aria-pressed="${mine === 1}" aria-label="보석: 가치 있음" title="보석: 가치 있음">▲</button><span class="sc mono">${scoreOf(o)}</span><button class="dn" data-act="vote" data-t="${t}" data-id="${id}" data-d="-1" aria-pressed="${mine === -1}" aria-label="슬롭: 가치 없음" title="슬롭: 가치 없음">▼</button>`;
}
export const voteBox = (t, id, h) => `<div class="vote${h ? ' h' : ''}" data-vs="${t}:${id}">${voteInner(t, id)}</div>`;
export function verdictInner(id) {
  const p = S.cache.get(id), up = p?.up || 0, down = p?.down || 0, tot = up + down, pct = tot ? Math.round((up / tot) * 100) : 0, mine = S.votes.p[id] || 0;
  return `<div class="vbar" aria-hidden="true"><i style="width:${pct}%"></i></div>
    <div class="vnums"><span class="g">보석 <b class="mono">${up}</b></span><span class="muted">${tot ? `${pct}% 보석 판정 · ${tot}표` : '아직 판정 없음'}</span><span class="s">슬롭 <b class="mono">${down}</b></span></div>
    <div class="verbtns"><button class="g" data-act="vote" data-t="p" data-id="${id}" data-d="1" aria-pressed="${mine === 1}">▲ 보석이다</button><button class="s" data-act="vote" data-t="p" data-id="${id}" data-d="-1" aria-pressed="${mine === -1}">▼ 슬롭이다</button></div>`;
}
function refreshVote(t, id) {
  document.querySelectorAll(`[data-vs="${t}:${id}"]`).forEach((el) => (el.innerHTML = voteInner(t, id)));
  if (t === 'p') {
    document.querySelectorAll(`[data-verdict="${id}"]`).forEach((el) => (el.innerHTML = verdictInner(id)));
    const p = S.cache.get(id); if (p) { p.isGem = p.up >= 3 && p.up * 4 >= 3 * (p.up + p.down); document.querySelectorAll(`[data-gembadge="${id}"]`).forEach((el) => (el.hidden = !p.isGem)); }
  }
}
const voting = new Set();
// Saves a verdict and returns true on success. Visitors vote as guests (no sign-up).
// Pressing the same button again takes the vote back, except with { toggle: false }
// (Judge mode), so a double tap can't undo a verdict.
export async function vote(t, id, d, { toggle = true } = {}) {
  if (api.me?.banned) { toast('작성이 제한된 계정이에요'); return false; }
  const key = t + id; if (voting.has(key)) return false;
  const o = t === 'p' ? S.cache.get(id) : S.d?.comments.find((c) => c.id === id); if (!o) return false;
  voting.add(key);
  try {
    if (!api.me && !(await api.signInGuest())) { requireLogin('판정하려면 로그인해 주세요'); return false; }
    const cur = S.votes[t][id] || 0, next = toggle && cur === d ? 0 : d;
    if (next === cur) return true;
    const apply = (from, to) => { if (from === 1) o.up--; if (from === -1) o.down--; if (to === 1) o.up++; if (to === -1) o.down++; S.votes[t][id] = to; refreshVote(t, id); };
    apply(cur, next);
    try { await api.vote(t, id, next); } catch (e) { apply(next, cur); toast(errMsg(e, '판정을 저장하지 못했어요')); return false; }
    if (!api.me) { let seen = true; try { seen = !!sessionStorage.getItem('slop-guest-hint'); sessionStorage.setItem('slop-guest-hint', '1'); } catch { /* */ } if (!seen) toast('판정했어요. 이유를 남기거나 글을 올리려면 가입해 주세요'); }
    return true;
  } finally { voting.delete(key); }
}
export async function loadMyVotes(postIds = [], commentIds = []) {
  if (!api.uid()) return;
  try { const v = await api.myVotes({ postIds, commentIds }); Object.assign(S.votes.p, v.p); Object.assign(S.votes.c, v.c); } catch { /* counts still show */ }
}

export async function toggleSave(id) {
  if (!requireLogin('저장하려면 로그인해 주세요')) return;
  const on = !S.saves.has(id); on ? S.saves.add(id) : S.saves.delete(id);
  document.querySelectorAll(`[data-act="save"][data-id="${id}"]`).forEach((b) => { const l = b.querySelector('[data-save-label]'); if (l) { l.textContent = on ? '저장됨' : '저장'; b.querySelector('svg').outerHTML = icon(on ? 'bookmarked' : 'bookmark'); } else b.textContent = on ? '저장됨' : '저장'; });
  try { await api.toggleSave(id, on); toast(on ? '저장함에 넣었어요' : '저장함에서 뺐어요'); }
  catch (e) { on ? S.saves.delete(id) : S.saves.add(id); toast(errMsg(e)); }
}

export function report(t, id) {
  if (!api.me) { requireLogin('신고하려면 로그인해 주세요'); return; }
  if (S.reports.has(`${t}:${id}`)) { toast('이미 신고했어요. 운영자가 확인할 거예요'); return; }
  openDialog({ title: t === 'p' ? '글 신고' : '댓글 신고', desc: '신고 내용은 운영자만 볼 수 있어요. 그냥 별로라면 신고 대신 ▼슬롭으로 판정해 주세요.', reasons: REPORT_REASONS, submit: '신고하기',
    onSubmit: async (reason, note) => { await api.report(t, id, reason, note); S.reports.add(`${t}:${id}`); document.querySelectorAll(`[data-act="report"][data-t="${t}"][data-id="${id}"]`).forEach((b) => (b.textContent = '신고함')); toast('신고했어요. 운영자가 확인할 거예요'); } });
}

// New video posts can use the hash route immediately, before the next Pages build.
export const shareUrl = (path) => siteBase() + path;

export async function copyShareLink(input) {
  try {
    await navigator.clipboard.writeText(input.value);
    if (input.isConnected) toast('링크를 복사했어요');
  } catch {
    if (!input.isConnected) return;
    input.hidden = false;
    input.focus(); input.select();
    toast('주소를 선택했어요. 직접 복사해 주세요.');
  }
}

export async function openShare(path, title, lead = '') {
  const url = shareUrl(path), text = lang === 'en' ? `${tt(title)} | Gem or slop? Judge it on Slop` : `${title} | Slop에서 보석인지 슬롭인지 판정해 주세요`;
  title = lang === 'en' ? tt(title) : title;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) {
    const view = S.view;
    try { await navigator.share({ title, text, url }); return; }
    catch (err) { if (err?.name === 'AbortError' || S.view !== view) return; }
  }
  const hint = api.mode === 'demo' && path.startsWith('#/') ? '데모 링크는 이 브라우저에서만 열려요.'
    : path.startsWith('#/') ? '이 링크로 글을 바로 열 수 있어요. 미리보기에는 Slop 기본 이미지가 표시돼요.'
    : '카카오톡·슬랙·디스코드에는 주소를 복사해 붙여 넣으면 제목과 그림이 미리보기로 나와요. 새 글은 미리보기가 나오기까지 최대 3시간쯤 걸릴 수 있어요.';
  const e = encodeURIComponent, d = $('#dlg'), f = $('#dlgForm'), back = document.activeElement;
  f.innerHTML = `<h2>공유하기</h2>${lead ? `<p class="muted" style="margin:0;font-size:13px">${esc(lead)}</p>` : ''}
    <div class="row" style="flex-wrap:nowrap"><input type="text" id="shUrl" readonly value="${esc(url)}" aria-label="공유 주소"><button type="button" class="btn sm pri" id="shCopy">복사</button></div>
    <div class="row"><a class="btn sm" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${e(text)}&url=${e(url)}">X</a>
      <a class="btn sm" target="_blank" rel="noopener" href="https://www.threads.net/intent/post?text=${e(text + ' ' + url)}">스레드</a>
      <a class="btn sm" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${e(url)}">페이스북</a>
      <a class="btn sm" target="_blank" rel="noopener" href="https://www.reddit.com/submit?url=${e(url)}&title=${e(title)}">레딧</a></div>
    <p class="hint" style="margin:0">${hint}</p>
    <div class="row"><span class="sp"></span><button type="button" class="btn sm" id="dlgCancel">닫기</button></div>`;
  d.hidden = false; $('#shUrl').select();
  const close = () => { d.hidden = true; f.innerHTML = ''; back?.focus?.(); };
  $('#dlgCancel').onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); }; f.onkeydown = (ev) => { if (ev.key === 'Escape') close(); }; f.onsubmit = (ev) => ev.preventDefault();
  $('#shCopy').onclick = () => copyShareLink($('#shUrl'));
}
export const share = (id, title) => openShare(`p/${id}/`, title);

/* ---------- installable app (PWA) ---------- */
export const isStandalone = () => isNativeApp || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let installPrompt = null; // Chrome/Edge/Samsung Internet hand us this; iOS Safari never does
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });
window.addEventListener('appinstalled', () => { installPrompt = null; toast('앱을 설치했어요. 홈 화면에서 열어 보세요'); });
export function openInstall() {
  if (installPrompt) { const p = installPrompt; installPrompt = null; p.prompt(); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const d = $('#dlg'), f = $('#dlgForm'), back = document.activeElement;
  f.innerHTML = `<h2>앱으로 설치하기</h2>
    <p class="muted" style="margin:0;font-size:13px">설치하면 홈 화면 아이콘으로 바로 열리고, 주소창 없이 전체 화면으로 써요.</p>
    ${ios ? `<ol class="steps"><li>Safari 아래쪽의 공유 버튼(네모에서 위로 나가는 화살표)을 눌러요.</li><li>목록에서 "홈 화면에 추가"를 골라요.</li><li>오른쪽 위 "추가"를 누르면 끝이에요.</li></ol>
      <p class="hint" style="margin:0">iPhone에서는 Safari에서만 돼요. 카카오톡 같은 앱 안에서 열었다면 Safari로 열어 주세요.</p>`
    : `<ol class="steps"><li>브라우저 메뉴(⋮ 또는 ≡)를 열어요.</li><li>"앱 설치" 또는 "홈 화면에 추가"를 골라요.</li></ol>
      <p class="hint" style="margin:0">Chrome, Edge, 삼성 인터넷에서 돼요.</p>`}
    <div class="row"><span class="sp"></span><button type="button" class="btn sm" id="dlgCancel">닫기</button></div>`;
  d.hidden = false;
  const close = () => { d.hidden = true; f.innerHTML = ''; back?.focus?.(); };
  $('#dlgCancel').onclick = close; d.onclick = (ev) => { if (ev.target === d) close(); }; f.onkeydown = (ev) => { if (ev.key === 'Escape') close(); }; f.onsubmit = (ev) => ev.preventDefault();
  $('#dlgCancel').focus();
}

/* ---------- icons (lucide-style, stroke) ---------- */
const P = {
  comment: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4Z"/>', bookmarked: '<path d="M6 3h12v18l-6-4-6 4Z" fill="currentColor"/>',
  share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  play: '<path d="M7 4v16l13-8Z" fill="currentColor"/>', text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  code: '<path d="m8 8-5 4 5 4M16 8l5 4-5 4"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  flag: '<path d="M5 21V4h11l-1 4 4 0v9H9l1-4H5"/>',
  app: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="m10 12.5 4 2.5-4 2.5Z" fill="currentColor"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>',
  check: '<path d="m5 12 5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  shield: '<path d="M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6Z"/><path d="m9 12 2 2 4-4"/>',
  ext: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>',
  wand: '<path d="m4 20 11-11"/><path d="M17 3v4M15 5h4M20 11v2M19 12h2M9 3v2M8 4h2"/>',
};
// each kind of post has its own icon and accent, used on badges, filters and the composer
export const KIND_ICON = { html: 'app', image: 'image', text: 'text', code: 'code', link: 'link' };
export const KIND_ORDER = ['html', 'image', 'text', 'code', 'link'];
export const kindPill = (k) => (KINDS[k] ? `<span class="kpill k-${k}">${icon(KIND_ICON[k])}<span>${KINDS[k][0]}</span></span>` : '');
export const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
const GRADS = ['linear-gradient(135deg,#0E9F96,#3B82C4)', 'linear-gradient(135deg,#6D5BD0,#C2418F)', 'linear-gradient(135deg,#E2702A,#D9466F)', 'linear-gradient(135deg,#1F9D55,#0E9F96)',
  'linear-gradient(135deg,#3B5BDB,#6D5BD0)', 'linear-gradient(135deg,#D97706,#E2702A)', 'linear-gradient(135deg,#0F766E,#155E75)', 'linear-gradient(135deg,#BE185D,#7C3AED)'];
export const gradFor = (key = '') => GRADS[[...String(key)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % GRADS.length];
export const cav = (c, lg) => (c ? `<span class="cav${lg ? ' lg' : ''}" style="--cv:${gradFor(c.slug)}" aria-hidden="true">${esc([...(c.slug || c.name || '?')][0].toUpperCase())}</span>` : '');
