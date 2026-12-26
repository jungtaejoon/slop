import chromium from '@sparticuz/chromium';
import { flowClipId, isUUID, mediaExpiry } from '../links.js';
import { readPlayer } from '../resolve.js';

// The only accepted input is a published post and its current public clip.
// Re-check on each request, including warm-cache hits, with anonymous RLS.
async function published(post, clip) {
  const url = new URL('/rest/v1/post_feed', process.env.SUPABASE_URL);
  url.search = new URLSearchParams({
    select: 'url', id: 'eq.' + post, kind: 'eq.link', hidden: 'eq.false', limit: '1',
  });
  const response = await fetch(url, {
    headers: { apikey: process.env.SUPABASE_ANON_KEY },
    signal: AbortSignal.timeout(3500), redirect: 'error',
  });
  if (!response.ok) throw new Error('post-lookup');
  return flowClipId((await response.json())[0]?.url) === clip;
}

// Short, bounded per-instance deduplication. Never put the temporary media
// address in the database, application logs, a shared HTTP cache, or a build.
const recent = new Map(), inFlight = new Map();
let executable;
async function source(clip) {
  const hit = recent.get(clip);
  if (hit && hit.until > Date.now()) return hit.src;
  if (inFlight.has(clip)) return inFlight.get(clip);
  if (inFlight.size >= 2) throw new Error('busy');
  const load = async () => {
    executable ??= chromium.executablePath().catch(e => { executable = null; throw e; });
    const src = await readPlayer(clip, { executablePath: await executable, args: ['--disable-gpu', '--no-zygote', '--disable-dev-shm-usage'] });
    if (recent.size >= 128) recent.delete(recent.keys().next().value);
    recent.set(clip, { src, until: Math.min(mediaExpiry(src) - 60000, Date.now() + 300000) });
    return src;
  };
  const pending = load().finally(() => inFlight.delete(clip));
  inFlight.set(clip, pending);
  return pending;
}

export default async function play(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).end();
  const params = new URL(req.url, 'https://slop.ai.kr').searchParams;
  const post = params.get('post'), clip = params.get('clip');
  if (!isUUID(post) || !isUUID(clip)) return res.status(400).end();
  try {
    if (!await published(post, clip)) return res.status(404).end();
    const src = await source(clip);
    // Google serves the bytes and handles Range requests directly.
    res.writeHead(302, { Location: src });
    res.end();
  } catch (e) {
    const reason = ['post-lookup', 'busy', 'unavailable', 'unusable-media'].includes(e.message)
      ? e.message : e.name === 'TimeoutError' ? 'timeout' : 'player';
    // Keep only diagnostic codes, never URLs, request headers or signed queries.
    const code = (e.message.match(/^(?:browserType|page|browser|locator)\.\w+|net::[A-Z_]+|[A-Za-z0-9._-]+\.so[.\d]*: cannot open|ENOENT|ERR_[A-Z_]+|EACCES|ETXTBSY|SIG[A-Z]+|Target page, context or browser has been closed|Executable doesn't exist|ECONNRESET/gm) || []).slice(0,4);
    console.warn('Flow resolution failed:', reason, code.join(' '));
    res.status(503).end();
  }
}
