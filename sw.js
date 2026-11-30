// Bump the version whenever an app shell file changes.
const cachePrefix = 'my-day-shell:' + self.registration.scope + ':';
const cacheName = cachePrefix + '10';
const shell = [
  './index.html',
  './styles.css',
  './app.mjs',
  './appearance.mjs',
  './model.mjs',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
const shellURLs = new Set(shell.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(shell.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const home = new URL(self.registration.scope);
  const index = new URL('./index.html', home);
  const isHomeNavigation = request.mode === 'navigate' && url.origin === home.origin
    && (url.pathname === home.pathname || url.pathname === index.pathname);
  if (!isHomeNavigation && !shellURLs.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(isHomeNavigation ? index.href : request);
    return cached ?? fetch(request);
  })());
});
