import { api, icon, isNativeApp } from './core.js';
import { esc, safeImgs } from './text.js';
import { flowClipId } from './video-links.js';
import { isUUID } from '../services/slop-flow-player/links.js';

// Never send drafts, session cookies or arbitrary share URLs to the resolver.
const endpoint = import.meta.env.VITE_FLOW_PLAYER_API ||
  (location.hostname === 'slop.ai.kr' || isNativeApp ? 'https://slop-flow-player.vercel.app/api/play' : '');
export const supportsFlow = url => !!(endpoint && api.mode === 'supabase' && flowClipId(url));

// Vite emits URLs for the published creator exports. The video bytes are
// requested by the player only when the visitor chooses to play a clip.
const clips = import.meta.glob('../media/flow/{portrait,landscape}/*.mp4', {
  eager: true, query: '?url', import: 'default',
});

export function hostedVideo(url) {
  const id = flowClipId(url);
  if (!id) return null;
  for (const format of ['portrait', 'landscape']) {
    const src = clips[`../media/flow/${format}/${id}.mp4`];
    if (src) return { src, format };
  }
  return null;
}

export function inlineVideo(url, images, title, postId) {
  const clip = hostedVideo(url);
  const remote = isUUID(postId) && supportsFlow(url)
    ? endpoint + '?' + new URLSearchParams({ post: postId, clip: flowClipId(url) }) : '';
  if (!remote && !clip) return '';
  const poster = safeImgs(images)[0];
  return `<div class="inline-video ${clip?.format || 'landscape'}">
    <video playsinline preload="none" ${remote ? `data-source="${esc(remote)}"${clip ? ` data-backup="${esc(clip.src)}"` : ''}` : `src="${esc(clip.src)}"`} aria-label="${esc(title)}"${poster ? ` poster="${esc(poster)}"` : ''}></video>
    <button type="button" class="inline-start${poster ? '' : ' no-poster'}" aria-label="영상 재생"><i>${icon('play')}</i>${poster ? '' : '<b>Google Flow</b>'}</button>
    <span class="inline-loading" role="status" hidden>영상을 준비하고 있어요…</span>
    <div class="inline-error" hidden><span role="status">영상을 불러오지 못했어요.</span><button type="button" class="btn sm">다시 시도</button>
      ${remote ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Flow에서 원본 확인</a>` : ''}</div>
  </div>`;
}

function start(video, src) {
  const box = video.parentElement;
  box.querySelector('.inline-error').hidden = true;
  box.querySelector('.inline-loading').hidden = false;
  box.querySelector('.inline-start').hidden = true;
  if (src) video.src = src;
  else if (video.error) video.load();
  video.controls = true;
  video.focus({ preventScroll: true });
  video.play().catch(e => {
    if (video.isConnected && e.name !== 'AbortError' && !video.error && video.paused) showError(video);
  });
}

function showError(video) {
  const box = video.parentElement;
  box.querySelector('.inline-loading').hidden = true;
  box.querySelector('.inline-error').hidden = false;
}

// Capture media events because they don't bubble. The feed can append cards
// without installing new handlers, and a second play pauses the first clip.
export function bindVideoPlayers(root) {
  root.addEventListener('loadedmetadata', ({ target }) => {
    if (!target.matches('.inline-video video') || !target.videoWidth) return;
    const tall = target.videoHeight > target.videoWidth;
    target.parentElement.classList.toggle('portrait', tall);
    target.parentElement.classList.toggle('landscape', !tall);
  }, true);
  for (const event of ['playing', 'pause']) root.addEventListener(event, ({ target }) => {
    if (target.matches('.inline-video video')) target.parentElement.querySelector('.inline-loading').hidden = true;
  }, true);
  root.addEventListener('play', ({ target }) => {
    if (!target.matches('.inline-video video')) return;
    target.parentElement.querySelector('.inline-start').hidden = true;
    root.querySelectorAll('.inline-video video').forEach(v => { if (v !== target && !v.paused) v.pause(); });
  }, true);
  root.addEventListener('error', ({ target }) => {
    if (!target.matches('.inline-video video')) return;
    // Keep previously published site-owned clips usable during service outages.
    if (target.dataset.backup && target.getAttribute('src') === target.dataset.source) {
      start(target, target.dataset.backup);
    } else showError(target);
  }, true);
  root.addEventListener('click', (event) => {
    const button = event.target.closest('.inline-video button');
    if (!button) return;
    const video = button.closest('.inline-video').querySelector('video');
    start(video, video.dataset.source);
  });
}
