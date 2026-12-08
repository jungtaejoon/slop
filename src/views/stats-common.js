// shared pieces of the admin traffic dashboards (Slop, Slop log, alltests)
import { esc } from '../text.js';

export const GROUPS = [
  ['검색', ['google', 'naver', 'daum-kakao', 'bing', 'duckduckgo', 'yahoo']],
  ['SNS·커뮤니티', ['x', 'facebook', 'instagram', 'threads', 'youtube', 'reddit', 'linkedin', 'disquiet.io', 'github', 'dcinside', 'okky.kr', 'news.hada.io']],
  ['AI 답변', ['chatgpt', 'perplexity', 'claude']],
  ['내 블로그·사이트', ['slop-log', 'jungtaejoon.github.io', 'slop', 'curseforge', 'alltests.ai.kr']],
  ['직접·앱', ['direct', 'app']],
];
export const GCOLOR = { '검색': 'var(--gem)', 'SNS·커뮤니티': '#7C6CF0', 'AI 답변': '#D9A400', '내 블로그·사이트': 'var(--slop)', '캠페인 링크': '#3B8EDB', '직접·앱': 'var(--muted)', '기타 사이트': '#9C7A54' };
const NAMES = { google: 'Google', naver: '네이버', 'daum-kakao': '다음·카카오', bing: 'Bing', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', x: 'X(트위터)', facebook: '페이스북',
  instagram: '인스타그램', threads: '스레드', youtube: '유튜브', reddit: '레딧', linkedin: '링크드인', 'disquiet.io': '디스콰이엇', github: 'GitHub', dcinside: '디시인사이드',
  'okky.kr': 'OKKY', 'news.hada.io': 'GeekNews', chatgpt: 'ChatGPT', perplexity: 'Perplexity', claude: 'Claude', 'slop-log': 'Slop 로그(블로그)', 'jungtaejoon.github.io': 'jungtaejoon.github.io',
  slop: 'Slop', curseforge: 'CurseForge', 'alltests.ai.kr': 'alltests', direct: '직접 입력·북마크', app: '안드로이드 앱' };

export const kst = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
export const sum = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
export const sorted = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
export const tot = (rows, f = (r) => r.n) => rows.reduce((a, r) => a + f(r), 0);
export const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0) + '%';
export const num = (n) => n.toLocaleString('ko-KR');
export const groupOf = (s) => (GROUPS.find(([, l]) => l.includes(s)) || [s.startsWith('utm:') ? '캠페인 링크' : '기타 사이트'])[0];
export const nameOf = (s) => NAMES[s] || (s.startsWith('utm:') ? `링크 표시 · ${s.slice(4)}` : s);
export const dayLabel = (d) => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
export const lastDays = (range) => { const a = []; for (let i = range - 1; i >= 0; i--) a.push(kst(new Date(Date.now() - i * 864e5))); return a; };

export function delta(cur, prev, hasPrev) {
  if (!hasPrev) return '<span class="dl na">비교할 이전 기록 없음</span>';
  if (!prev) return cur ? '<span class="dl up">새로 생김</span>' : '<span class="dl na">이전 기간과 같음</span>';
  const d = Math.round(((cur - prev) / prev) * 100);
  return `<span class="dl ${d > 0 ? 'up' : d < 0 ? 'down' : 'na'}">${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${Math.abs(d)}% <span class="muted">이전 ${num(prev)}</span></span>`;
}
export const kpi = (label, value, sub) => `<div class="panel kpi"><div class="hint">${label}</div><b class="big mono">${value}</b>${sub}</div>`;

export const listBars = (rows, total) => rows.length ? `<div class="vstats">${rows.map(([k, n, sub]) => `<div class="vrow"><span>${k}</span><i style="width:${n ? Math.max(3, Math.round((n / Math.max(1, rows[0][1])) * 100)) : 0}%"></i><b class="mono">${num(n)}${total ? ` <span class="muted">${pct(n, total)}</span>` : ''}</b>${sub ? `<div class="hint sub">${sub}</div>` : ''}</div>`).join('')}</div>` : '<p class="muted">기록 없음</p>';

/** a round axis top and step: 4 steps of 1·2·5 × 10^k */
function niceAxis(max) {
  if (max <= 4) return { top: 4, step: 1 };
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 3, 5, 10].map((m) => m * mag).find((s) => s >= raw && Number.isInteger(s)) || 10 * mag;
  return { top: step * 4, step };
}

/** bars = visits per day (left axis), line = page views per day (right axis) */
export function trendChart(days, visits, views) {
  const W = 760, H = 230, L = 44, R = 44, T = 18, B = 26, n = days.length, iw = W - L - R, ih = H - T - B, bw = iw / n;
  const va = niceAxis(Math.max(0, ...days.map((d) => visits.get(d) || 0))), pa = niceAxis(Math.max(0, ...days.map((d) => views.get(d) || 0)));
  const yv = (v) => T + ih - (ih * v) / va.top, yp = (v) => T + ih - (ih * v) / pa.top;
  const every = n <= 14 ? 1 : n <= 31 ? 3 : 10;
  const cx = (i) => L + bw * i + bw / 2;
  const grid = [0, 1, 2, 3, 4].map((k) => `<line x1="${L}" x2="${W - R}" y1="${T + ih - (ih * k) / 4}" y2="${T + ih - (ih * k) / 4}" class="grid"/>
    <text x="${L - 6}" y="${T + ih - (ih * k) / 4 + 3.5}" text-anchor="end" class="ax v">${num(va.step * k)}</text>
    <text x="${W - R + 6}" y="${T + ih - (ih * k) / 4 + 3.5}" class="ax p">${num(pa.step * k)}</text>`).join('');
  const pts = days.map((d, i) => `${cx(i)},${yp(views.get(d) || 0)}`).join(' ');
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="날짜별 방문(막대, 왼쪽 축)과 페이지 조회(선, 오른쪽 축)">
    <text x="${L - 6}" y="10" text-anchor="end" class="ax v t">방문</text><text x="${W - R + 6}" y="10" class="ax p t">조회</text>
    ${grid}
    ${days.map((d, i) => { const v = visits.get(d) || 0;
      return `<g><title>${dayLabel(d)} · 방문 ${num(v)} · 페이지 조회 ${num(views.get(d) || 0)}</title>
        <rect x="${cx(i) - bw / 2}" y="${T}" width="${bw}" height="${ih}" class="hit"/>
        <rect x="${L + bw * i + bw * 0.18}" y="${yv(v)}" width="${bw * 0.64}" height="${Math.max(v ? 2 : 0, T + ih - yv(v))}" rx="3" class="col"/>
        ${i % every === 0 || i === n - 1 ? `<text x="${cx(i)}" y="${H - 8}" text-anchor="middle" class="ax">${d.slice(5).replace('-', '.')}</text>` : ''}
        ${n <= 14 && v ? `<text x="${cx(i)}" y="${yv(v) - 4}" text-anchor="middle" class="val">${num(v)}</text>` : ''}</g>`; }).join('')}
    <polyline points="${pts}" class="line"/>
    ${n <= 31 ? days.map((d, i) => `<circle cx="${cx(i)}" cy="${yp(views.get(d) || 0)}" r="3" class="dot"><title>${dayLabel(d)} · 페이지 조회 ${num(views.get(d) || 0)}</title></circle>`).join('') : ''}
  </svg>
  <div class="legend"><span><i class="sw col"></i><b>막대 = 방문</b> 하루 동안 새로 들어온 방문(세션) 수 · 왼쪽 눈금</span>
    <span><i class="sw line"></i><b>선 = 페이지 조회</b> 하루 동안 본 화면 수 · 오른쪽 눈금</span></div>
  <p class="hint" style="margin:4px 0 0">한 번 방문해서 여러 화면을 보면 조회가 방문보다 커요. 막대나 점에 마우스를 올리면 그날 숫자가 나와요.</p>`;
}

export function hourChart(hours) {
  const max = Math.max(1, ...hours.values());
  return `<div class="hours">${Array.from({ length: 24 }, (_, h) => { const k = String(h).padStart(2, '0'), n = hours.get(k) || 0;
    return `<div title="${h}시 ${n}회"><i style="height:${n ? Math.max(4, Math.round((n / max) * 100)) : 0}%"></i><span>${h % 6 ? '' : h + '시'}</span></div>`; }).join('')}</div>`;
}

/**
 * Totals shared by every site. rows: {day, path, source, views, visits} (visits only on the landing row).
 * typeOf/labelOf/linkOf describe the site's pages.
 */
export function crunch(rows, prevRows, range) {
  const days = lastDays(range);
  const visitsDay = new Map(), viewsDay = new Map(), bySrc = new Map(), byGroup = new Map(), byLand = new Map(), landSrc = new Map(), byPage = new Map();
  rows.forEach((r) => {
    if (r.views) { sum(viewsDay, r.day, r.views); sum(byPage, r.path, r.views); }
    if (!r.visits) return;
    sum(visitsDay, r.day, r.visits); sum(bySrc, r.source, r.visits); sum(byGroup, groupOf(r.source), r.visits); sum(byLand, r.path, r.visits);
    if (!landSrc.has(r.path)) landSrc.set(r.path, new Map()); sum(landSrc.get(r.path), r.source, r.visits);
  });
  const V = tot(rows, (r) => r.visits || 0), PV = tot(rows, (r) => r.views || 0);
  const pV = tot(prevRows, (r) => r.visits || 0), pPV = tot(prevRows, (r) => r.views || 0);
  const search = byGroup.get('검색') || 0, pSearch = tot(prevRows.filter((r) => groupOf(r.source || '') === '검색'), (r) => r.visits || 0);
  return { days, visitsDay, viewsDay, bySrc, byGroup, byLand, landSrc, byPage, V, PV, pV, pPV, search, pSearch };
}

export function baseReads(c, range, labelOf) {
  const busiest = sorted(c.visitsDay)[0], topSrc = sorted(c.bySrc)[0], topLand = sorted(c.byLand)[0];
  return [
    c.V ? `이 기간 방문 <b>${num(c.V)}</b>회, 하루 평균 <b>${(c.V / range).toFixed(1)}</b>회, 방문당 화면 <b>${(c.PV / c.V).toFixed(1)}</b>개예요.` : '이 기간에는 방문 기록이 없어요.',
    topSrc && `가장 많이 들어온 곳은 <b>${esc(nameOf(topSrc[0]))}</b> (${pct(topSrc[1], c.V)})이고, 검색 유입은 ${pct(c.search, c.V)}예요.`,
    topLand && `가장 많이 처음 들어온 페이지는 <b>${esc(labelOf(topLand[0]))}</b> (${num(topLand[1])}회)예요.`,
    busiest && range > 1 && `방문이 가장 많았던 날은 <b>${dayLabel(busiest[0])}</b> (${num(busiest[1])}회)이에요.`,
  ];
}

export function sourcesAndLanding(c, pageLink) {
  const groupRows = sorted(c.byGroup);
  return `<div class="statgrid">
      <section class="panel"><h2>어디서 왔나</h2>
        ${c.V ? `<div class="stack">${groupRows.map(([g, n]) => `<i style="flex:${n};background:${GCOLOR[g] || 'var(--muted)'}" title="${esc(g)} ${n}"></i>`).join('')}</div>
        <div class="legend">${groupRows.map(([g, n]) => `<span><i class="sw" style="background:${GCOLOR[g] || 'var(--muted)'}"></i>${esc(g)} <b class="mono">${pct(n, c.V)}</b></span>`).join('')}</div>` : ''}
        <h3>출처 사이트</h3>${listBars(sorted(c.bySrc).slice(0, 10).map(([s, n]) => [esc(nameOf(s)), n]), c.V)}</section>
      <section class="panel"><h2>어디로 들어왔나</h2>${listBars(sorted(c.byLand).slice(0, 10).map(([p, n]) => [pageLink(p), n, sorted(c.landSrc.get(p)).slice(0, 3).map(([s, m]) => `${esc(nameOf(s))} ${m}`).join(' · ')]), c.V)}</section>
    </div>`;
}

export function pageLinker(typeOf, labelOf, hrefOf, TYPES) {
  return (p) => { const t = TYPES[typeOf(p)], l = labelOf(p), h = hrefOf(p); return `<a${h ? ` href="${esc(h)}"${h.startsWith('#') ? '' : ' target="_blank" rel="noopener"'}` : ''}>${t && l !== t ? `<span class="tp">${t}</span>` : ''}${esc(l)}</a>`; };
}
