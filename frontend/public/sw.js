// CampusNav Service Worker - PWA offline caching
const CACHE_NAME = 'campusnav-v2';
const URLS_TO_CACHE = [
  '/',
  '/map',
  '/locations',
  '/navigation',
  '/manifest.json'
];

// Install
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(URLS_TO_CACHE))
  );
  self.skipWaiting();
});

// Activate - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch - network first, fallback to cache
self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Skip non-GET and chrome-extension
  if (request.method !== 'GET' || request.url.startsWith('chrome-extension')) return;
  // Skip API and Google Maps - always network
  if (request.url.includes('/api/') || request.url.includes('maps.googleapis.com') || request.url.includes('maps.gstatic.com') || request.url.includes('routes.googleapis.com') || request.url.includes('fonts.googleapis.com') || request.url.includes('fonts.gstatic.com')) {
    return;
  }
  event.respondWith(
    fetch(request)
      .then((response) => {
        // cache successful responses
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request).then((r) => r || new Response("Offline", { status: 503, statusText: "Offline" })))
  );
});
