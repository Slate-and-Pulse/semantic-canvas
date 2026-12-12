const CACHE_NAME = 'semcanvas-pwa-v0.3.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './landing.js',
  './app/',
  './app/index.html',
  './pricing.html',
  './privacy.html',
  './web.js',
  './viewer.js',
  './canvas.css',
  './sc_logo.png',
  './icon.png',
  './manifest.webmanifest',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache =>
        Promise.all(
          CORE_ASSETS.map(url =>
            fetch(new Request(url, { cache: 'reload' }))
              .then(res => {
                if (res && res.ok) return cache.put(url, res);
              })
              .catch(() => {})
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first with offline cache fallback:
  // Online users (browser + installed local PWA) always receive fresh deploys immediately,
  // while offline launches fall back seamlessly to the cached shell.
  event.respondWith(
    fetch(new Request(req, { cache: 'no-cache' }))
      .then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          void caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => {
          if (hit) return hit;
          if (req.mode === 'navigate') {
            if (url.pathname === '/app' || url.pathname.startsWith('/app/')) {
              return caches.match('./app/index.html', { ignoreSearch: true });
            }
            return caches.match('./index.html', { ignoreSearch: true });
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
