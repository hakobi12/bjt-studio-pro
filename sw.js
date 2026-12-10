// BJT Studio Pro — Offline-First Service Worker (Stale-While-Revalidate for Shell & JSON + Selective Audio Cache)
const SHELL_CACHE = 'bjt-shell-v3';
const AUDIO_CACHE = 'bjt-audio-v1';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/styles/tokens.css',
  './src/styles/layout.css',
  './src/styles/components.css',
  './src/app.js',
  './data/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== AUDIO_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Audio tracks: check selective bjt-audio-v1 cache first, fallback to network
  if (url.pathname.endsWith('.mp3') || url.pathname.endsWith('.m4a') || url.hostname.includes('bjt-audio-cdn')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        return cached || fetch(req);
      })
    );
    return;
  }

  // Same-origin App Shell, JS modules, CSS, and 15 JSON datasets: Stale-While-Revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const netPromise = fetch(req)
          .then((res) => {
            if (res && res.status === 200) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || netPromise;
      })
    );
  }
});
