const CACHE_NAME = 'sensei-audio-tutor-cache-v1';
const CACHE_PREFIX = 'sensei-audio-tutor-cache-';

const APP_SHELL_ASSETS = [
  '/sensei-audio-tutor/',
  '/sensei-audio-tutor/index.html',
  '/sensei-audio-tutor/manifest.json',
  '/sensei-audio-tutor/style.css',
  '/sensei-audio-tutor/js/storage.js',
  '/sensei-audio-tutor/js/audio.js',
  '/sensei-audio-tutor/js/pdf.js',
  '/sensei-audio-tutor/js/gemini.js',
  '/sensei-audio-tutor/js/app.js',
  '/sensei-audio-tutor/icons/icon-192.png',
  '/sensei-audio-tutor/icons/icon-512.png',
  '/sensei-audio-tutor/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        APP_SHELL_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[SW] Pre-cache skipped:', url, err);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Always bypass cache for Gemini API calls
  if (url.hostname.includes('generativelanguage.googleapis.com')) {
    return;
  }

  // Same-origin app shell: cache-first, then network and update cache
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetchPromise = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return res;
          })
          .catch(() => cached || caches.match('/sensei-audio-tutor/index.html'));

        return cached || fetchPromise;
      })
    );
    return;
  }

  // External static CDNs (fonts, PDF.js, lamejs): stale-while-revalidate
  if (
    url.hostname.includes('cdnjs.cloudflare.com') ||
    url.hostname.includes('cdn.jsdelivr.net') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
