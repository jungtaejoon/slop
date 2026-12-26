import { ytId } from './text.js';

// Only canonical clip IDs can refer to a site-owned Flow export. Never use
// the supplied address as a media source or attempt to resolve it remotely.
export function flowClipId(value) {
  if (typeof value !== 'string' || !value.startsWith('https://')) return '';
  try {
    const url = new URL(value);
    if (url.origin !== 'https://flow.google.com' || url.username || url.password) return '';
    const match = url.pathname.match(/^\/shared\/video\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\/?$/i);
    return match ? match[1].toLowerCase() : '';
  } catch { return ''; }
}

// A URL can identify the service but cannot tell us whether the clip is public.
export function videoSource(value) {
  let url;
  try { url = new URL(value); } catch { return ''; }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return '';
  if (ytId(value)) return 'youtube';
  const path = url.hostname === 'flow.google.com' ? url.pathname
    : url.hostname === 'labs.google' ? url.pathname.match(/^\/(?:fx\/(?:[a-z-]+\/)?tools\/)?flow(\/.*|$)/i)?.[1] : null;
  if (path == null) return 'external';
  if (/^\/?$|\/(?:projects?|about|signin|login)(?:\/|$)/i.test(path)) return 'editor';
  return /^\/(?:u\/\d+\/)?shared?\/[^/]/i.test(path) ? 'flow' : 'external';
}

// The OS may supply the link as part of a caption. Never import the caption
// as the public title, or interpret a URL embedded in another URL's query.
export function sharedVideoUrl(text) {
  if (typeof text !== 'string' || text.length > 4096) return '';
  for (const word of text.split(/\s+/)) {
    if (!/^https:\/\//i.test(word) || /[<>"\\]/.test(word)) continue;
    const link = word.replace(/[.,!。]+$/, '');
    const source = videoSource(link);
    if (source === 'flow') return link;
    if (source === 'youtube') {
      const url = new URL(link);
      if (url.hostname === 'youtu.be' || /^\/(?:watch\/?$|(?:shorts|embed|live)\/)/.test(url.pathname)) return link;
    }
  }
  return '';
}

const INCOMING = 'slop-incoming-video';
let pending = '';
export function receiveVideo(text) {
  pending = sharedVideoUrl(text);
  try {
    if (pending) sessionStorage.setItem(INCOMING, pending);
    else sessionStorage.removeItem(INCOMING);
  } catch { /* memory only */ }
  return !!pending;
}

// Only consume after sign-in, including on return from OAuth.
export function takeVideo() {
  let url = pending;
  pending = '';
  try {
    url ||= sharedVideoUrl(sessionStorage.getItem(INCOMING));
    sessionStorage.removeItem(INCOMING);
  } catch { /* memory only */ }
  return url;
}
