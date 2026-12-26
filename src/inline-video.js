import { icon } from './core.js';
import { esc, safeImgs } from './text.js';
import { flowClipId } from './video-links.js';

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

export function inlineVideo(url, images, title) {
  const clip = hostedVideo(url);
  if (!clip) return '';
  const poster = safeImgs(images)[0];
  return `<div class="inline-video ${clip.format}">
    <video playsinline preload="none" src="${esc(clip.src)}" aria-label="${esc(title)}"${poster ? ` poster="${esc(poster)}"` : ''}></video>
    <button type="button" class="inline-start" aria-label="영상 재생"><i>${icon('play')}</i></button>
    <div class="inline-error" hidden><span role="status">영상을 불러오지 못했어요.</span><button type="button" class="btn sm">다시 시도</button></div>
  </div>`;
}

// Capture media events because they don't bubble. The feed can append cards
// without installing new handlers, and a second play pauses the first clip.
export function bindVideoPlayers(root) {
  root.addEventListener('play', ({ target }) => {
    if (!target.matches('.inline-video video')) return;
    target.parentElement.querySelector('.inline-start').hidden = true;
    root.querySelectorAll('.inline-video video').forEach(v => { if (v !== target && !v.paused) v.pause(); });
  }, true);
  root.addEventListener('error', ({ target }) => {
    if (target.matches('.inline-video video')) target.parentElement.querySelector('.inline-error').hidden = false;
  }, true);
  root.addEventListener('click', (event) => {
    const button = event.target.closest('.inline-video button');
    if (!button) return;
    const box = button.closest('.inline-video'), video = box.querySelector('video');
    const error = box.querySelector('.inline-error');
    if (!error.hidden) { error.hidden = true; video.load(); }
    // Keep the idle poster free of the native 0:00 loading controls.
    video.controls = true;
    video.focus({ preventScroll: true });
    video.play().catch(e => {
      if (e.name !== 'AbortError' && video.isConnected) error.hidden = false;
    });
  });
}
