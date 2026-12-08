// admins: Slop and Slop log (blog) dashboards — same layout as the alltests one
import { api, S } from '../core.js';
import { esc } from '../text.js';
import { kst, sum, sorted, tot, pct, num, delta, kpi, listBars, trendChart, crunch, baseReads, sourcesAndLanding, pageLinker, groupOf } from './stats-common.js';

const BLOG = 'https://jungtaejoon.github.io/blog';
const SINCE = '2026-11-20'; // visits are counted from this day

const SLOP_TYPES = { home: '홈', post: '글', list: '목록', community: '커뮤니티', user: '사용자', other: '기타' };
const SLOP_PAGES = { home: '홈', popular: '인기', judge: '판정하기', gems: '보석함', communities: '커뮤니티 목록', shorts: '넘겨보기', submit: '글쓰기', inbox: '알림', privacy: '개인정보 처리방침', terms: '이용약관', other: '기타 화면' };
function slopType(p) {
  if (p === 'home') return 'home';
  if (p.startsWith('p/')) return 'post';
  if (p.startsWith('c/')) return 'community';
  if (p.startsWith('u/')) return 'user';
  if (['popular', 'judge', 'gems', 'communities', 'shorts'].includes(p)) return 'list';
  return 'other';
}

const BLOG_TYPES = { home: '홈', post: '글', page: '페이지' };
const decode = (p) => { try { return decodeURIComponent(p); } catch { return p; } };
const blogType = (p) => (p === '/' || p === '/en/' ? 'home' : /^\/(en\/)?\d{4}\/\d\d\/\d\d\//.test(p) ? 'post' : 'page');
const isEn = (p) => p.startsWith('/en/');

async function load(site, prevSince) {
  if (site === 'blog') {
    const [rows, slopRefs] = await Promise.all([api.blogStats(prevSince), api.referralStats(prevSince)]);
    return { rows, slopRefs };
  }
  const [refs, views] = await Promise.all([api.referralStats(prevSince), api.viewStatsSince(prevSince)]);
  const rows = [...refs.map((r) => ({ day: r.day, path: r.landing, source: r.source, visits: r.visits, views: 0 })), ...views.map((v) => ({ day: v.day, path: v.path, source: '', visits: 0, views: v.views }))];
  return { rows, slopRefs: refs };
}

export async function siteDashboard(site, range) {
  const since = kst(new Date(Date.now() - (range - 1) * 864e5)), prevSince = kst(new Date(Date.now() - (2 * range - 1) * 864e5));
  const { rows: all, slopRefs } = await load(site, prevSince);
  const rows = all.filter((r) => r.day >= since), prevRows = all.filter((r) => r.day < since);
  const hasPrev = since > SINCE;
  const c = crunch(rows, prevRows, range);

  let typeOf, labelOf, hrefOf, TYPES;
  if (site === 'blog') {
    TYPES = BLOG_TYPES; typeOf = blogType; hrefOf = (p) => BLOG + p;
    labelOf = (p) => { const t = decode(p); return t === '/' ? '홈 (한국어)' : t === '/en/' ? '홈 (영어)' : t.replace(/^\/(en\/)?(\d{4})\/(\d\d)\/(\d\d)\//, (m, en, y, mo, d) => `${en ? '[EN] ' : ''}${+mo}.${+d} `).replace(/\/$/, '').replace(/-/g, ' '); };
  } else {
    const ids = [...new Set([...c.byPage.keys(), ...c.byLand.keys()].filter((p) => p.startsWith('p/')).map((p) => p.slice(2)))];
    const titles = await api.postTitles(ids).catch(() => ({}));
    TYPES = SLOP_TYPES; typeOf = slopType; hrefOf = (p) => (p === 'other' ? '' : `#/${p === 'home' ? '' : p}`);
    labelOf = (p) => (p.startsWith('p/') ? titles[p.slice(2)] || S.cache.get(p.slice(2))?.title || `글 ${p.slice(2, 10)}` : p.startsWith("c/") ? p.slice(2) : p.startsWith('u/') ? '사용자 페이지' : SLOP_PAGES[p] || p);
  }
  const link = pageLinker(typeOf, labelOf, hrefOf, TYPES);
  const byType = new Map(); c.byPage.forEach((n, p) => sum(byType, typeOf(p), n));

  // site-specific numbers
  const mine = c.byGroup.get('내 블로그·사이트') || 0, pMine = tot(prevRows.filter((r) => r.visits && groupOf(r.source) === '내 블로그·사이트'), (r) => r.visits);
  const out = (list) => tot(list.filter((r) => r.source === 'slop-log'), (r) => r.visits);
  const toSlop = out(slopRefs.filter((r) => r.day >= since)), pToSlop = out(slopRefs.filter((r) => r.day < since));
  const enViews = site === 'blog' ? tot(rows.filter((r) => isEn(r.path)), (r) => r.views) : 0;
  const postViews = byType.get('post') || 0;
  const topPost = sorted(new Map([...c.byPage].filter(([p]) => typeOf(p) === 'post')))[0];

  const reads = [...baseReads(c, range, labelOf),
    topPost && `가장 많이 읽힌 글은 <b>${esc(labelOf(topPost[0]))}</b> (조회 ${num(topPost[1])})예요.`,
    site === 'blog' && c.PV && `조회의 ${pct(enViews, c.PV)}가 영어 글이에요.`,
    site === 'blog' && toSlop && `블로그에서 Slop으로 <b>${num(toSlop)}</b>번 넘어갔어요.`,
    site === 'slop' && mine && `블로그·alltests 같은 내 사이트에서 <b>${num(mine)}</b>번 들어왔어요.`,
  ].filter(Boolean);
  const rangeLabel = range === 1 ? '오늘' : `최근 ${range}일`;

  const kpis = [
    kpi('방문', num(c.V), delta(c.V, c.pV, hasPrev)),
    kpi('페이지 조회', num(c.PV), delta(c.PV, c.pPV, hasPrev)),
    kpi('검색으로 온 방문', num(c.search), delta(c.search, c.pSearch, hasPrev)),
    kpi('방문당 본 화면', c.V ? (c.PV / c.V).toFixed(1) : '–', `<span class="dl na">${c.pV ? `이전 ${(c.pPV / c.pV).toFixed(1)}` : '페이지 조회 ÷ 방문'}</span>`),
    site === 'blog' ? kpi('Slop으로 넘어간 방문', num(toSlop), delta(toSlop, pToSlop, hasPrev)) : kpi('내 사이트에서 온 방문', num(mine), delta(mine, pMine, hasPrev)),
    kpi('글 조회', num(postViews), `<span class="dl na">전체 조회의 ${pct(postViews, c.PV)}</span>`),
  ];

  const langPanel = site === 'blog' ? (() => {
    const lang = new Map([['한국어', tot(rows.filter((r) => !isEn(r.path)), (r) => r.views)], ['영어', enViews]]);
    return `<section class="panel"><h2>언어별 조회</h2>${listBars(sorted(lang), c.PV)}</section>`;
  })() : `<section class="panel"><h2>화면 종류별 조회</h2>${listBars(sorted(byType).map(([t, n]) => [TYPES[t] || t, n]), c.PV)}</section>`;

  return `<div class="atdash">
    <div class="atkpis">${kpis.join('')}</div>
    ${c.V || c.PV ? '' : `<div class="banner">아직 기록이 없어요. 방문은 2026년 11월 20일부터 세요.</div>`}
    <section class="panel reads"><h2>한눈에 보기 <span class="hint">${rangeLabel}</span></h2><ul>${reads.map((r) => `<li>${r}</li>`).join('')}</ul></section>
    ${range > 1 ? `<section class="panel"><h2>날짜별 추이</h2>${trendChart(c.days, c.visitsDay, c.viewsDay)}</section>` : ''}
    ${sourcesAndLanding(c, link)}
    <div class="statgrid">
      <section class="panel"><h2>${site === 'blog' ? '많이 읽힌 글' : '많이 본 화면'}</h2>${listBars(sorted(c.byPage).slice(0, 12).map(([p, n]) => [link(p), n]), c.PV)}</section>
      ${langPanel}
    </div>
    <p class="hint">방문은 브라우저 세션당 한 번, 처음 들어온 페이지와 출처만 세요. IP·쿠키 같은 개인 정보는 저장하지 않아요.
      검색 로봇(네이버 Yeti 등)은 세지 않아요. 검색어는 구글·네이버가 넘겨주지 않아서, 검색어별 노출·클릭은 구글 서치 콘솔과 네이버 서치어드바이저에서 봐요.
      ${site === 'slop' ? '페이지 조회는 유입 기록보다 먼저(11월 20일 전)부터 세었어요.' : ''}</p>
  </div>`;
}
