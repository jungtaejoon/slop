// admins: alltests.ai.kr dashboard — visits and sources (site_traffic, from 2026-11-20) and what people do (site_events, from 2026-12-07)
import { api } from '../core.js';
import { esc } from '../text.js';

const EXAMS = { psat: 'PSAT', gong9: '9급 공무원', gong7: '7급 공무원', local: '지방직 공무원', realtor: '공인중개사', housing: '주택관리사보', security: '경비지도사',
  firemgr: '소방시설관리사', labor: '공인노무사', appraiser: '감정평가사', tax: '세무사', customs: '관세사', patent: '변리사', social1: '사회복지사 1급',
  youthcounsel: '청소년상담사', logistics: '물류관리사', tourguide: '관광통역안내사' };
const GROUPS = [
  ['검색', ['google', 'naver', 'daum-kakao', 'bing', 'duckduckgo', 'yahoo']],
  ['SNS·커뮤니티', ['x', 'facebook', 'instagram', 'threads', 'youtube', 'reddit', 'linkedin', 'disquiet.io', 'github', 'dcinside', 'okky.kr', 'news.hada.io']],
  ['AI 답변', ['chatgpt', 'perplexity', 'claude']],
  ['내 사이트', ['slop', 'slop-log', 'jungtaejoon.github.io']],
  ['직접·북마크', ['direct']],
];
const GCOLOR = { '검색': 'var(--gem)', 'SNS·커뮤니티': '#7C6CF0', 'AI 답변': '#D9A400', '내 사이트': 'var(--slop)', '캠페인 링크': '#3B8EDB', '직접·북마크': 'var(--muted)', '기타 사이트': '#9C7A54' };
const NAMES = { google: 'Google', naver: '네이버', 'daum-kakao': '다음·카카오', bing: 'Bing', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', x: 'X(트위터)', facebook: '페이스북',
  instagram: '인스타그램', threads: '스레드', youtube: '유튜브', reddit: '레딧', dcinside: '디시인사이드', chatgpt: 'ChatGPT', perplexity: 'Perplexity', claude: 'Claude',
  slop: 'Slop', 'slop-log': 'Slop 로그(블로그)', direct: '직접 입력·북마크' };
const KIND = { past: '기출 한 회', mix: '기출 섞어 풀기', ai: 'AI 모의고사', wrong: '오답 다시 풀기', marked: '체크한 문항 다시 풀기' };
const DEV = { mobile: '휴대폰', tablet: '태블릿', desktop: '컴퓨터' };
const TYPES = { home: '홈', exam: '시험 홈', page: '해설 페이지', solve: '풀이', result: '채점 결과', other: '기타' };
// before this day the site counted Naver's Yeti crawler as a visitor (it has no "bot" in its name)
const BOT_FIX = '2026-12-08';
const EVENTS_FROM = '2026-12-07';

const kst = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const sum = (m, k, n) => m.set(k, (m.get(k) || 0) + n);
const sorted = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
const tot = (rows, f = (r) => r.n) => rows.reduce((a, r) => a + f(r), 0);
const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0) + '%';
const num = (n) => n.toLocaleString('ko-KR');
const groupOf = (s) => (GROUPS.find(([, l]) => l.includes(s)) || [s.startsWith('utm:') ? '캠페인 링크' : '기타 사이트'])[0];
const nameOf = (s) => NAMES[s] || (s.startsWith('utm:') ? `링크 표시 · ${s.slice(4)}` : s);
const isStatic = (p) => p !== '/' && !p.startsWith('/#/');

function decode(p) {
  let t = p;
  for (let i = 0; i < 2 && /%[0-9A-F]{2}/i.test(t); i++) { try { t = decodeURIComponent(t); } catch { break; } }
  return t;
}
function typeOf(p) {
  if (p === '/') return 'home';
  if (p.startsWith('/#/x/')) return 'exam';
  if (p.startsWith('/#/start') || p === '/#/exam') return 'solve';
  if (p === '/#/result') return 'result';
  if (isStatic(p)) return 'page';
  return 'other';
}
const PSAT = { g5: '5급', g7: '7급', verbal: '언어논리', data: '자료해석', situation: '상황판단', lang: '언어논리' };
function labelOf(p) {
  const t = typeOf(p);
  if (t === 'home') return '홈';
  if (t === 'exam') return `${EXAMS[p.slice(5)] || p.slice(5)} 시험 홈`;
  if (p === '/#/start/exam') return '실전 모드로 시작';
  if (p === '/#/start/practice') return '연습 모드로 시작';
  if (p === '/#/exam') return '문제 푸는 화면';
  if (t === 'result') return '채점 결과';
  if (t === 'page') {
    const [ex, a, b] = decode(p).split('/').filter(Boolean);
    const name = EXAMS[ex] || ex;
    if (!a) return `${name} 기출 목록`;
    if (a === 's' && b) return `${name} · ${b.replace(/-/g, ' ')} 과목`;
    const words = a.split('-').map((w) => PSAT[w] || w).join(' ');
    return `${name} · ${words}`;
  }
  return '기타 화면';
}
const pageLink = (p) => { const t = TYPES[typeOf(p)], l = labelOf(p); return `<a${hrefOf(p)}>${l === t ? '' : `<span class="tp">${t}</span>`}${esc(l)}</a>`; };
const hrefOf = (p) => (['solve', 'result', 'other'].includes(typeOf(p)) ? '' : ` href="https://alltests.ai.kr${esc(p)}" target="_blank" rel="noopener"`);

function delta(cur, prev, hasPrev) {
  if (!hasPrev) return '<span class="dl na">비교할 이전 기록 없음</span>';
  if (!prev) return cur ? '<span class="dl up">새로 생김</span>' : '<span class="dl na">이전 기간과 같음</span>';
  const d = Math.round(((cur - prev) / prev) * 100);
  return `<span class="dl ${d > 0 ? 'up' : d < 0 ? 'down' : 'na'}">${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${Math.abs(d)}% <span class="muted">이전 ${num(prev)}</span></span>`;
}
const listBars = (rows, total, opts = {}) => rows.length ? `<div class="vstats">${rows.map(([k, n, sub]) => `<div class="vrow"><span>${k}</span><i style="width:${n ? Math.max(3, Math.round((n / Math.max(1, rows[0][1])) * 100)) : 0}%${opts.color ? `;background:${opts.color}` : ''}"></i><b class="mono">${num(n)}${total ? ` <span class="muted">${pct(n, total)}</span>` : ''}</b>${sub ? `<div class="hint sub">${sub}</div>` : ''}</div>`).join('')}</div>` : '<p class="muted">기록 없음</p>';

/** columns = visits per day, line = page views per day */
function trendChart(days, visits, views) {
  const W = 760, H = 180, P = 26, n = days.length, bw = (W - P * 2) / n;
  const vmax = Math.max(1, ...days.map((d) => visits.get(d) || 0)), pmax = Math.max(1, ...days.map((d) => views.get(d) || 0));
  const y = (v, m) => H - 22 - ((H - 40) * v) / m;
  const every = n <= 14 ? 1 : n <= 31 ? 3 : 10;
  const pts = days.map((d, i) => `${P + bw * i + bw / 2},${y(views.get(d) || 0, pmax)}`).join(' ');
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="날짜별 방문과 페이지 조회">
    ${days.map((d, i) => { const v = visits.get(d) || 0, h = H - 22 - y(v, vmax);
      return `<g><title>${d} · 방문 ${v} · 조회 ${views.get(d) || 0}</title><rect x="${P + bw * i + bw * 0.15}" y="${y(v, vmax)}" width="${bw * 0.7}" height="${Math.max(v ? 2 : 0, h)}" rx="3" class="col"/>
        ${i % every === 0 || i === n - 1 ? `<text x="${P + bw * i + bw / 2}" y="${H - 6}" text-anchor="middle">${d.slice(5).replace('-', '.')}</text>` : ''}
        ${n <= 14 && v ? `<text x="${P + bw * i + bw / 2}" y="${y(v, vmax) - 4}" text-anchor="middle" class="val">${v}</text>` : ''}</g>`; }).join('')}
    <polyline points="${pts}" class="line"/>
  </svg>
  <div class="legend"><span><i class="sw col"></i>방문 (세션)</span><span><i class="sw line"></i>페이지 조회 (높이는 따로 맞춤)</span></div>`;
}

function hourChart(hours) {
  const max = Math.max(1, ...hours.values());
  return `<div class="hours">${Array.from({ length: 24 }, (_, h) => { const k = String(h).padStart(2, '0'), n = hours.get(k) || 0;
    return `<div title="${h}시 ${n}회"><i style="height:${n ? Math.max(4, Math.round((n / max) * 100)) : 0}%"></i><span>${h % 6 ? '' : h + '시'}</span></div>`; }).join('')}</div>`;
}

export async function alltestsDashboard(range) {
  const today = kst(), since = kst(new Date(Date.now() - (range - 1) * 864e5)), prevSince = kst(new Date(Date.now() - (2 * range - 1) * 864e5));
  const [rowsAll, evAll, slopRefs] = await Promise.all([api.siteStats('alltests', prevSince), api.siteEvents('alltests', prevSince), api.referralStats(since)]);
  // robots: before the fix, a "direct" session that landed straight on a static page was almost always Naver's crawler
  const robot = (r) => r.day < BOT_FIX && r.source === 'direct' && isStatic(r.path);
  const inCur = (r) => r.day >= since, inPrev = (r) => r.day < since;
  const rows = rowsAll.filter((r) => inCur(r) && !robot(r)), prevRows = rowsAll.filter((r) => inPrev(r) && !robot(r));
  const robots = tot(rowsAll.filter((r) => inCur(r) && robot(r)), (r) => r.visits);
  const ev = evAll.filter(inCur), prevEv = evAll.filter(inPrev);
  const hasPrev = rowsAll.some(inPrev) || prevSince >= '2026-11-20';
  const hasPrevEv = prevSince >= EVENTS_FROM;
  const of = (list, name) => list.filter((r) => r.name === name);

  const days = []; for (let i = range - 1; i >= 0; i--) days.push(kst(new Date(Date.now() - i * 864e5)));
  const visitsDay = new Map(), viewsDay = new Map(), bySrc = new Map(), byGroup = new Map(), byLand = new Map(), landSrc = new Map(), byPage = new Map(), byType = new Map();
  rows.forEach((r) => {
    sum(viewsDay, r.day, r.views); sum(byPage, r.path, r.views); sum(byType, typeOf(r.path), r.views);
    if (!r.visits) return;
    sum(visitsDay, r.day, r.visits); sum(bySrc, r.source, r.visits); sum(byGroup, groupOf(r.source), r.visits); sum(byLand, r.path, r.visits);
    if (!landSrc.has(r.path)) landSrc.set(r.path, new Map()); sum(landSrc.get(r.path), r.source, r.visits);
  });
  const V = tot(rows, (r) => r.visits), PV = tot(rows, (r) => r.views), pV = tot(prevRows, (r) => r.visits), pPV = tot(prevRows, (r) => r.views);
  const search = byGroup.get('검색') || 0, pSearch = tot(prevRows.filter((r) => groupOf(r.source) === '검색'), (r) => r.visits);
  const starts = of(ev, 'start'), fins = of(ev, 'finish'), S0 = tot(starts), F0 = tot(fins);
  const toSlop = tot(slopRefs.filter((r) => r.source === 'alltests.ai.kr'), (r) => r.visits);

  // per exam: views of its home and static pages, starts, finishes
  const exPV = new Map(), exSt = new Map(), exFi = new Map();
  rows.forEach((r) => { const m = /^\/#\/x\/([a-z0-9_-]+)/.exec(r.path) || (isStatic(r.path) && /^\/([a-z0-9_-]+)\//.exec(r.path)); if (m && EXAMS[m[1]]) sum(exPV, m[1], r.views); });
  starts.forEach((r) => sum(exSt, r.exam || '?', r.n)); fins.forEach((r) => sum(exFi, r.exam || '?', r.n));
  const exams = [...new Set([...exPV.keys(), ...exSt.keys()])].filter((e) => EXAMS[e])
    .sort((a, b) => (exSt.get(b) || 0) - (exSt.get(a) || 0) || (exPV.get(b) || 0) - (exPV.get(a) || 0));

  // funnel: sessions → saw an exam (home or page) → started → submitted
  const examViews = (byType.get('exam') || 0) + (byType.get('page') || 0);
  const funnel = [['방문', V], ['시험 홈·해설 페이지 조회', examViews], ['풀이 시작', S0], ['채점까지 제출', F0]];
  const fmax = Math.max(1, ...funnel.map((f) => f[1]));

  // quick reads
  const busiest = sorted(visitsDay)[0], topSrc = sorted(bySrc)[0], topLand = sorted(byLand)[0], topExam = exams[0];
  const visits = of(ev, 'visit'), nv = tot(visits), devs = sorted(visits.reduce((m, r) => sum(m, r.device, r.n), new Map()));
  const reads = [
    V ? `이 기간 사람 방문 <b>${num(V)}</b>회, 하루 평균 <b>${(V / range).toFixed(1)}</b>회예요.` : '이 기간에는 사람 방문 기록이 없어요.',
    topSrc && `가장 많이 들어온 곳은 <b>${esc(nameOf(topSrc[0]))}</b> (${pct(topSrc[1], V)})이고, 검색 유입은 ${pct(search, V)}예요.`,
    topLand && `가장 많이 처음 들어온 페이지는 <b>${esc(labelOf(topLand[0]))}</b> (${num(topLand[1])}회)예요.`,
    busiest && range > 1 && `방문이 가장 많았던 날은 <b>${+busiest[0].slice(5, 7)}월 ${+busiest[0].slice(8)}일</b> (${num(busiest[1])}회)이에요.`,
    topExam && (exSt.get(topExam) ? `가장 많이 푼 시험은 <b>${EXAMS[topExam]}</b> (풀이 시작 ${num(exSt.get(topExam))}회)예요.` : `가장 많이 본 시험은 <b>${EXAMS[topExam]}</b> (조회 ${num(exPV.get(topExam))}회)예요.`),
    devs.length && `기기는 ${devs.map(([d, n]) => `${DEV[d] || '알 수 없음'} ${pct(n, nv)}`).join(' · ')}예요.`,
    robots && `검색 로봇으로 보이는 방문 <b>${num(robots)}</b>회는 뺐어요.`,
  ].filter(Boolean);

  const rangeLabel = range === 1 ? '오늘' : `최근 ${range}일`;
  const feats = [['펜 필기한 문항', tot(of(ev, 'ink')), (() => { const m = new Map(sorted(of(ev, 'ink').reduce((x, r) => sum(x, r.detail, r.n), new Map()))); return tot(of(ev, 'ink')) ? `펜 ${m.get('pen') || 0} · 손가락 ${m.get('touch') || 0} · 마우스 ${m.get('mouse') || 0}` : ''; })()],
    ['⚑ 다시 보기 체크', tot(of(ev, 'mark'))], ['해설 열기', tot(of(ev, 'expl'))], ['수험생 이야기 글', tot(of(ev, 'talk'))],
    ['이야기 반응 😵🤔😌👍🚨', tot(of(ev, 'react'))],
    ['AI 문항 평가', tot(of(ev, 'rate')), sorted(of(ev, 'rate').reduce((m, r) => sum(m, ({ good: '👍', bad: '👎', wrong_answer: '🚨' })[r.detail] || r.detail, r.n), new Map())).map(([k, n]) => `${esc(k)} ${n}`).join(' · ')]]
    .filter((f) => f[1] || f[0] !== '');
  const hours = new Map(); of(ev, 'hour').forEach((r) => sum(hours, r.detail, r.n));
  const kindRows = sorted(starts.reduce((m, r) => { const [mode, kind] = r.detail.split(':'); return sum(m, `${KIND[kind] || kind || '기타'} · ${mode === 'exam' ? '실전' : '연습'}`, r.n); }, new Map()));
  const groupRows = sorted(byGroup);
  const noEvents = !ev.length;

  return `<div class="atdash">
    <div class="atkpis">
      <div class="panel kpi"><div class="hint">방문 (사람)</div><b class="big mono">${num(V)}</b>${delta(V, pV, hasPrev)}</div>
      <div class="panel kpi"><div class="hint">페이지 조회</div><b class="big mono">${num(PV)}</b>${delta(PV, pPV, hasPrev)}</div>
      <div class="panel kpi"><div class="hint">검색으로 온 방문</div><b class="big mono">${num(search)}</b>${delta(search, pSearch, hasPrev)}</div>
      <div class="panel kpi"><div class="hint">풀이 시작</div><b class="big mono">${noEvents ? '–' : num(S0)}</b>${noEvents ? '<span class="dl na">12월 7일부터 셈</span>' : delta(S0, tot(of(prevEv, 'start')), hasPrevEv)}</div>
      <div class="panel kpi"><div class="hint">채점까지 제출</div><b class="big mono">${noEvents ? '–' : num(F0)}</b>${noEvents ? '<span class="dl na">12월 7일부터 셈</span>' : `<span class="dl na">시작의 ${pct(F0, S0)}</span>`}</div>
      <div class="panel kpi"><div class="hint">Slop으로 넘어간 방문</div><b class="big mono">${num(toSlop)}</b><span class="dl na">광고 클릭</span></div>
    </div>

    <section class="panel reads"><h2>한눈에 보기 <span class="hint">${rangeLabel}</span></h2><ul>${reads.map((r) => `<li>${r}</li>`).join('')}</ul></section>

    ${range > 1 ? `<section class="panel"><h2>날짜별 추이</h2>${trendChart(days, visitsDay, viewsDay)}</section>` : ''}

    <div class="statgrid">
      <section class="panel"><h2>어디서 왔나</h2>
        ${V ? `<div class="stack">${groupRows.map(([g, n]) => `<i style="flex:${n};background:${GCOLOR[g] || 'var(--muted)'}" title="${esc(g)} ${n}"></i>`).join('')}</div>
        <div class="legend">${groupRows.map(([g, n]) => `<span><i class="sw" style="background:${GCOLOR[g] || 'var(--muted)'}"></i>${esc(g)} <b class="mono">${pct(n, V)}</b></span>`).join('')}</div>` : ''}
        <h3>출처 사이트</h3>${listBars(sorted(bySrc).slice(0, 10).map(([s, n]) => [esc(nameOf(s)), n]), V)}</section>
      <section class="panel"><h2>어디로 들어왔나</h2>${listBars(sorted(byLand).slice(0, 10).map(([p, n]) => [pageLink(p), n, sorted(landSrc.get(p)).slice(0, 3).map(([s, m]) => `${esc(nameOf(s))} ${m}`).join(' · ')]), V)}</section>
    </div>

    <section class="panel"><h2>방문에서 제출까지</h2>
      ${noEvents ? '<p class="hint">풀이 시작·제출은 12월 7일부터 세요. 이 기간에는 아직 기록이 없어요.</p>' : ''}
      <div class="funnel">${funnel.map(([k, n], i) => `<div class="fstep"><span>${k}</span><i style="width:${n ? Math.max(2, Math.min(100, Math.round((n / fmax) * 100))) : 0}%"></i><b class="mono">${num(n)}</b>${i ? `<span class="hint">${i === 1 ? '조회 수' : i === 2 ? `방문의 ${pct(n, V)}` : `시작의 ${pct(n, S0)}`}</span>` : '<span></span>'}</div>`).join('')}</div>
      <p class="hint" style="margin:8px 0 0">조회 수는 한 사람이 여러 번 볼 수 있어 방문보다 클 수 있어요. 연습 모드는 제출 없이 끝나는 경우가 많아요.</p></section>

    <section class="panel"><h2>시험별</h2>${exams.length ? `<div class="examtbl"><div class="hint">시험</div><div class="hint">조회</div><div class="hint">풀이 시작</div><div class="hint">제출</div>
      ${exams.map((e) => `<a href="https://alltests.ai.kr/#/x/${esc(e)}" target="_blank" rel="noopener">${esc(EXAMS[e])}</a><b class="mono">${num(exPV.get(e) || 0)}</b><b class="mono">${noEvents ? '–' : num(exSt.get(e) || 0)}</b><b class="mono">${noEvents ? '–' : num(exFi.get(e) || 0)}</b>`).join('')}</div>
      <p class="hint" style="margin:8px 0 0">조회는 시험 홈과 그 시험의 해설 페이지를 합친 수예요.</p>` : '<p class="muted">기록 없음</p>'}</section>

    <div class="statgrid">
      <section class="panel"><h2>누가 왔나</h2>${nv ? `${listBars([['처음 온 방문', tot(visits.filter((r) => r.detail === 'new'))], ['다시 온 방문', tot(visits.filter((r) => r.detail === 'back'))]].sort((a, b) => b[1] - a[1]), nv)}
        <h3>기기</h3>${listBars(devs.map(([d, n]) => [DEV[d] || '알 수 없음', n]), nv)}` : '<p class="hint">12월 7일부터 세요. 아직 기록이 없어요.</p>'}</section>
      <section class="panel"><h2>언제 왔나 <span class="hint">한국 시간</span></h2>${hours.size ? hourChart(hours) : '<p class="hint">12월 7일부터 세요. 아직 기록이 없어요.</p>'}</section>
    </div>

    <div class="statgrid">
      <section class="panel"><h2>어떻게 풀었나</h2>${starts.length ? listBars(kindRows, S0) : '<p class="hint">12월 7일부터 세요. 아직 기록이 없어요.</p>'}</section>
      <section class="panel"><h2>기능 사용</h2>${noEvents ? '<p class="hint">12월 7일부터 세요. 아직 기록이 없어요.</p>' : listBars(feats.sort((a, b) => b[1] - a[1]), 0)}
        <p class="hint" style="margin:8px 0 0">펜 필기는 한 문항에 여러 획을 그어도 세션당 한 번으로 세요.</p></section>
    </div>

    <section class="panel"><h2>많이 본 페이지</h2>
      <div class="legend" style="margin-bottom:8px">${sorted(byType).map(([t, n]) => `<span>${TYPES[t]} <b class="mono">${num(n)}</b></span>`).join('')}</div>
      ${listBars(sorted(byPage).slice(0, 12).map(([p, n]) => [pageLink(p), n]), PV)}</section>

    <p class="hint">방문은 브라우저 세션당 한 번, 처음 들어온 페이지와 출처만 세요. IP·쿠키·기기 id 같은 방문자 정보는 저장하지 않아요.
      12월 8일 전에는 네이버 검색 로봇(Yeti)이 방문으로 섞여 들어와서, 그 전 기록에서는 정적 해설 페이지로 바로 들어온 직접 방문을 로봇으로 보고 뺐어요.
      검색어는 구글·네이버가 넘겨주지 않아요. 검색어별 노출·클릭은 구글 서치 콘솔과 네이버 서치어드바이저에서 봐요. 내 방문을 빼려면 쓰는 브라우저에서 alltests.ai.kr/?notrack=1 을 한 번 여세요.</p>
  </div>`;
}
