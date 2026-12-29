// BJT Studio Pro — Service Worker (Network-First for App Shell & JSON + Cache-First for Selective Audio)
const SHELL_CACHE = 'bjt-shell-v47';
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

  // API endpoints and static guides go directly to the network.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/guide/')) return;

  // Audio tracks & CDN images: check selective cache first, fallback to network
  if (url.pathname.endsWith('.mp3') || url.pathname.endsWith('.m4a') || url.pathname.endsWith('.webp') || url.hostname.includes('bjt-audio-cdn')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        return cached || fetch(req);
      })
    );
    return;
  }

  // Same-origin App Shell, JS, CSS, JSON: Network-First so new deploys appear immediately, fallback to cache offline
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            caches.open(SHELL_CACHE).then((cache) => cache.put(req, res.clone()));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
});
