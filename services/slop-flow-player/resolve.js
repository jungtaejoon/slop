import { chromium } from 'playwright-core';
import { isUUID, mediaExpiry } from './links.js';

// Open the same public page as an anonymous visitor. Only inspect the visible
// player element. No login, internal APIs, file transfers or archived copies.
export async function readPlayer(id, options) {
  if (!isUUID(id)) throw new Error('bad-id');
  const share = 'https://flow.google.com/shared/video/' + id;
  const browser = await chromium.launch({ ...options, headless: true, timeout: 7000 });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block', locale: 'en-US' });
    await page.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      const allowed = url.protocol === 'https:' && !url.port &&
        /(^|\.)(google\.com|googleapis\.com|gstatic\.com|labs\.google)$/.test(url.hostname);
      if (!allowed || ['media', 'image', 'font', 'stylesheet'].includes(request.resourceType()) ||
          (request.isNavigationRequest() && url.href !== share)) return route.abort();
      return route.continue();
    });
    const result = await page.goto(share, { waitUntil: 'domcontentloaded', timeout: 9000 });
    if (!result?.ok() || page.url() !== share) throw new Error('unavailable');
    const src = await page.waitForFunction(() => {
      const player = document.querySelector('video');
      return player?.currentSrc || player?.src || null;
    }, undefined, { timeout: 8500 }).then(handle => handle.jsonValue());
    if (page.url() !== share || mediaExpiry(src) < Date.now() + 60000) throw new Error('unusable-media');
    return src;
  } finally {
    await browser.close();
  }
}
