/* My Family Wallet — service worker: makes the app open and work offline. */
const VERSION = 'mfw-v1.0.0';
const APP_CACHE = VERSION + '-app';
const CDN_CACHE = 'mfw-cdn-v1';
const APP_FILES = [
  './', './index.html', './styles.css', './app.js', './receipt.js', './manifest.json',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(APP_CACHE).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('mfw-v') && k !== APP_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Page navigations: network first (to get updates), cached app when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => { const copy = res.clone(); caches.open(APP_CACHE).then(c => c.put('./index.html', copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // App files: serve from cache immediately, refresh in the background
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(APP_CACHE).then(cache => cache.match(req).then(cached => {
        const network = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
        return cached || network;
      }))
    );
    return;
  }

  // OCR engine files from the CDN: cache after first download so scanning works offline later
  if (/(^|\.)jsdelivr\.net$|(^|\.)unpkg\.com$|tessdata/.test(url.hostname + url.pathname)) {
    event.respondWith(
      caches.open(CDN_CACHE).then(cache => cache.match(req).then(cached => cached || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
        return res;
      })))
    );
  }
  // Everything else (Google Maps links etc.) goes straight to the network.
});
