import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

test('service worker precaches the app and serves it offline under a Pages project path', async () => {
  const scope = 'https://example.github.io/my-day/';
  const handlers = new Map();
  const responses = new Map();
  const cache = {
    async addAll(requests) {
      for (const request of requests) {
        assert.ok(request.url.startsWith(scope));
        const file = request.url.slice(scope.length);
        responses.set(request.url, await readFile(new URL('../' + file, import.meta.url)));
      }
    },
    async match(request) {
      return responses.get(typeof request === 'string' ? request : request.url);
    },
  };
  const deleted = [];
  let claimed = false;
  const self = {
    registration: { scope },
    clients: { claim() { claimed = true; } },
    addEventListener(name, handler) { handlers.set(name, handler); },
  };
  const caches = {
    async open() { return cache; },
    async keys() { return ['my-day-shell:' + scope + ':0', 'unrelated']; },
    async delete(name) { deleted.push(name); },
  };
  const fetch = () => assert.fail('Network is offline');
  vm.runInNewContext(await readFile(new URL('../sw.js', import.meta.url), 'utf8'),
    { self, caches, URL, Request, fetch });
  for (const phase of ['install', 'activate']) {
    let work;
    handlers.get(phase)({ waitUntil(promise) { work = promise; } });
    await work;
  }
  assert.equal(claimed, true);
  assert.deepEqual(deleted, ['my-day-shell:' + scope + ':0']);

  function request(url, mode = 'same-origin') {
    let response;
    handlers.get('fetch')({
      request: { url, mode, method: 'GET' },
      respondWith(promise) { response = promise; },
    });
    return response;
  }

  const html = (await request(scope + '?offline=1', 'navigate')).toString();
  assert.match(html, /<title>My Day<\/title>/);
  assert.deepEqual(await request(scope + 'index.html', 'navigate'), Buffer.from(html));
  for (const match of html.matchAll(/(?:href|src)="\.\/([^"]+)"/g)) {
    assert.ok(await request(scope + match[1]), match[1]);
  }
  assert.ok(await request(scope + 'model.mjs'));
  const manifest = JSON.parse(await request(scope + 'manifest.webmanifest'));
  assert.equal(new URL(manifest.start_url, scope).href, scope);
  for (const icon of manifest.icons) {
    const png = await request(new URL(icon.src, scope).href);
    const [width, height] = icon.sizes.split('x').map(Number);
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
  const appleIcon = await request(scope + 'icons/apple-touch-icon.png');
  assert.equal(appleIcon.readUInt32BE(16), 180);
  assert.equal(appleIcon.readUInt32BE(20), 180);
  assert.equal(request('https://example.github.io/another-app/', 'navigate'), undefined);
});
