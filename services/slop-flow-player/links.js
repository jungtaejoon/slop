// Shared by the website and the resolver. Only a public video share can be
// normalized to an ID. Do not navigate to an address supplied by the caller.
export const isUUID = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);

export function flowClipId(value) {
  if (typeof value !== 'string' || !value.startsWith('https://')) return '';
  try {
    const url = new URL(value);
    if (url.username || url.password) return '';
    const match = url.origin === 'https://flow.google.com'
      ? url.pathname.match(/^\/shared\/video\/([^/]+)\/?$/)
      : url.origin === 'https://labs.google' && url.pathname.match(/^\/fx\/(?:[a-z-]+\/)?tools\/flow\/shared\/video\/([^/]+)\/?$/i);
    return match && isUUID(match[1]) ? match[1].toLowerCase() : '';
  } catch { return ''; }
}

export function mediaExpiry(src) {
  try {
    const url = new URL(src);
    if (url.origin !== 'https://flow-content.google' || url.username || url.password ||
        !/^\/video\/[a-z0-9_-]+$/i.test(url.pathname)) return 0;
    const expires = Number(url.searchParams.get('Expires')) * 1000;
    return Number.isSafeInteger(expires) && expires > 0 ? expires : 0;
  } catch { return 0; }
}
