// Becomes /sw.js when the site is built (see vite.config.js).
//
// It keeps only the files that make up the app, so AthleteOS can open without a connection and say so.
// Anything under /api goes straight to the server: nothing personal is stored, and numbers are never stale.
const VERSION = '__VERSION__';
const SHELL = '__SHELL__';
const PREFIX = 'athleteos-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
  );
});

// Hosts may vary answers by origin, which would hide stored copies from some requests.
const stored = (request) => caches.match(request, { ignoreVary: true });

// File names under /assets change with their content, so a stored copy is always right.
const fromCacheFirst = async (request) => {
  const copy = await stored(request);
  if (copy) return copy;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api')) return;

  if (request.mode === 'navigate') event.respondWith(fetch(request).catch(() => stored('/')));
  else if (pathname.startsWith('/assets/')) event.respondWith(fromCacheFirst(request));
});
