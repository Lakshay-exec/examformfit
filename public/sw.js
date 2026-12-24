const CACHE_NAME = 'examformfit-v4';
const APP_SHELL = [
  '/',
  '/manifest.json',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
  '/ssc-signature-photo-resizer',
  '/ibps-sbi-application-kit-resizer',
  '/pan-card-200-dpi-photo-signature-resizer',
  '/neet-jee-cuet-photo-resizer',
  '/us-schengen-visa-photo-resizer',
  '/pdf-compressor-under-100kb',
  '/portal-upload-error-fixer',
  '/heic-to-jpg',
  '/webp-to-jpg',
  '/jpg-to-pdf',
  '/pdf-to-jpg',
  '/merge-pdf',
  '/unlock-pdf',
  '/video-compressor',
  '/video-to-jpg',
  '/video-to-audio',
  '/exams',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  if (url.origin === self.location.origin) {
    // Use network-first for HTML navigations so users always receive new asset hashes after deploys
    if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
      event.respondWith(
        fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => caches.match(request).then((c) => c || caches.match('/')))
      );
      return;
    }

    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached || caches.match('/'));
        return cached || networkFetch;
      })
    );
  }
});
