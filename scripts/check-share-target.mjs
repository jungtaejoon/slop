// Run the real share handler and URL parser without registration or network I/O.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { mediaExpiry, isUUID } from '../services/slop-flow-player/links.js';

globalThis.document = { baseURI: 'https://example.test/' };
const { videoSource, sharedVideoUrl, receiveVideo, takeVideo, flowClipId } = await import('../src/video-links.js');
const youtube = 'https://youtube.com/shorts/TestVideo01?si=abc&ref=2#t=1';
const flow = 'https://flow.google.com/share/example?name=hello%20world';
const text = '달빛 아래 종이배 🌙\n' + flow;
const editor = 'https://labs.google/fx/ko/tools/flow/project/123';
const external = 'https://example.test/clip';
const id = '11111111-2222-4333-a444-555555555555';
const clip = 'https://flow.google.com/shared/video/' + id;
assert.equal(flowClipId(clip), id);
assert.equal(flowClipId(clip + '/?share=1#t=3'), id);
assert.equal(flowClipId('https://labs.google/fx/ko/tools/flow/shared/video/' + id), id);
assert.equal(isUUID(id + '/other'), false);
assert.equal(isUUID([id]), false);
const media = 'https://flow-content.google/video/' + id + '?Expires=2000000000';
assert.equal(mediaExpiry(media), 2000000000000);
for (const value of [clip, 'javascript:alert(1)', media.replace('https:', 'http:'),
  media.replace('google/', 'google.example.com/'), media.replace('video/', 'link/'),
  media.replace('2000000000', 'NaN'), media.replace('flow-content', 'x@flow-content')]) {
  assert.equal(mediaExpiry(value), 0);
}
for (const value of [null, youtube, editor, flow, clip + '/more', clip.replace('https:', 'http:'),
  clip.replace('.com/', '.com.example.test/'), clip.replace('flow.google.com', 'user@flow.google.com'),
  clip.replace('video', 'image'), external + '?source=' + clip]) {
  assert.equal(flowClipId(value), '');
}

for (const [source, urls] of Object.entries({
  youtube: [youtube, 'https://www.youtube.com/watch?v=TestVideo01', 'https://m.youtube.com/watch?v=TestVideo01&t=3', 'https://youtu.be/TestVideo01?si=123'],
  flow: [flow, 'https://flow.google.com/shared/video/example', 'https://labs.google/fx/tools/flow/shared/video/example',
    'https://labs.google/fx/tools/flow/share/example', 'https://labs.google/fx/en-US/tools/flow/share/example'],
  editor: [
    editor, 'https://flow.google.com/', 'https://flow.google.com/project/123', 'https://labs.google/fx/tools/flow',
    'https://flow.google.com/about', 'https://flow.google.com/signin', 'https://flow.google.com/u/1/project/AAA',
  ],
  external: [external, 'https://youtube.com/watch?v=abc', 'https://flow.google.com.example.test/share/id', 'https://labs.google/fx/tools/image-fx',
    'https://flow.google.com/settings', 'https://flow.google.com/share/'],
  '': ['', 'no URL', 'javascript:alert(1)', 'https://user@flow.google.com/share/example', 'https://youtube.com:9090/shorts/TestVideo01'],
})) {
  for (const url of urls) {
    assert.equal(videoSource(url), source, url);
    assert.equal(sharedVideoUrl(url), ['youtube', 'flow'].includes(source) ? url : '', url);
  }
}
assert.equal(sharedVideoUrl(text), flow);
assert.equal(sharedVideoUrl(`${external} ${editor} 제목\n${youtube} ${flow}`), youtube);
assert.equal(sharedVideoUrl('영상 주소는 https://youtu.be/TestVideo01.'), 'https://youtu.be/TestVideo01');
assert.equal(sharedVideoUrl('https://youtube.com/not-video?v=TestVideo01'), '');
for (const input of [null, 42, '제목만 공유', 'http://youtu.be/TestVideo01', `${external}?url=${flow}`, flow + '"', flow + '<x>', flow + '\\x']) {
  assert.equal(sharedVideoUrl(input), '');
}

// Even when the browser disallows session storage, the same page can consume it.
Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get() { throw Error('Storage unavailable'); } });
assert.equal(receiveVideo(text), true);
assert.equal(takeVideo(), flow);
assert.equal(takeVideo(), '');

// A login redirect loses the module's in-memory state. Only the extracted link
// may survive in session storage, and the composer must consume it exactly once.
const store = new Map();
Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
  getItem: key => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
  removeItem: key => store.delete(key),
} });
const beforeLogin = await import('../src/video-links.js?before-login');
assert.equal(beforeLogin.receiveVideo(text), true);
assert.deepEqual([...store.values()], [flow]);
assert.equal(takeVideo(), flow);
assert.equal(takeVideo(), '');
assert.equal(store.size, 0);
receiveVideo(youtube);
assert.equal(receiveVideo(external), false);
assert.equal(takeVideo(), '');
assert.equal(store.size, 0);
beforeLogin.receiveVideo(youtube);
store.set([...store.keys()][0], external);
assert.equal(takeVideo(), '');
assert.equal(store.size, 0);

const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
const worker = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const { action, method, enctype, params } = manifest.share_target;
assert.equal(method, 'POST');
assert.equal(enctype, 'application/x-www-form-urlencoded');
assert.deepEqual(params, { title: 'title', text: 'text', url: 'url' });

for (const path of ['/', '/slop/']) {
  const scope = 'https://example.test' + path;
  const endpoint = new URL(action, scope).href;
  assert.equal(endpoint, scope + 'share-video');
  const listeners = {};
  const self = {
    registration: { scope }, location: new URL(scope),
    addEventListener(name, listener) { listeners[name] = listener; },
  };
  runInNewContext(worker, { self, URL, Response });
  function handle(request) {
    let result;
    listeners.fetch({ request, respondWith(promise) { result = promise; } });
    return result;
  }
  const boundary = youtube.padEnd(4096, 'a');
  for (const [fields, expected, accepted = expected] of [
    [{ title: 'Slop', text, url: youtube }, youtube],
    [{ url: ' ', text }, text, flow],
    [{ text: youtube }, youtube],
    [{ url: editor }, editor, ''],
    [{ url: external }, external, ''],
    [{ text: boundary }, boundary],
    [{ text: boundary + 'x' }, ''],
    [{ title: youtube }, ''],
    [{ text: '영상 링크 없음' }, ''],
    [{ url: 'javascript:alert(1)' }, ''],
    [{}, ''],
  ]) {
    const response = await handle(new Request(endpoint, { method, body: new URLSearchParams(fields) }));
    assert.equal(response.status, 303);
    const redirect = response.headers.get('location');
    assert.equal(redirect, scope + '#/submit/video' + (expected ? '/' + encodeURIComponent(expected) : ''));
    const payload = new URL(redirect).hash.split('/')[3];
    if (payload) assert.equal(receiveVideo(decodeURIComponent(payload)), !!accepted);
    assert.equal(takeVideo(), accepted);
    assert.equal(takeVideo(), '');
  }
  const file = new FormData();
  file.set('url', youtube);
  file.set('video', new Blob(['test']), 'test.mp4');
  const rejected = await handle(new Request(endpoint, { method, body: file }));
  assert.equal(rejected.headers.get('location'), scope + '#/submit/video');
  assert.equal(handle(new Request(endpoint)), undefined);
  // Leave video range requests to the server, including after a PWA install.
  const media = scope + 'assets/example.mp4';
  assert.equal(handle(new Request(media, { headers: { Range: 'bytes=12000-' } })), undefined);
  assert.equal(handle({ url: media, method: 'GET', destination: 'video' }), undefined);
  assert.equal(handle(new Request(endpoint + '-other', { method })), undefined);
  assert.equal(handle(new Request('https://other.test' + path + 'share-video', { method })), undefined);
  if (path !== '/') assert.equal(handle(new Request('https://example.test/share-video', { method })), undefined);
}
console.log('Video links, login handoff, and share target passed for root and subdirectory deployments.');
