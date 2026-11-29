/**
 * Knewbie Service Worker
 * Provides robust offline asset caching and network fallback
 * without interfering with development live reloads or external fonts.
 */

const CACHE_NAME = 'knewbie-cache-v2';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/knewbie-icon.png',
  '/manifest.json',
  '/css/styles.css',
  '/js/main.js',
  '/js/glossary.js',
  '/js/exerciseData.js',
  '/js/exerciseAnimations.js',
  '/js/exerciseVisualizer.js',
  '/js/workoutEngine.js',
  '/js/oneRmCalculator.js',
  '/js/storage.js',
  '/js/player.js',
  '/js/utils.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS_TO_CACHE))
      .catch(err => {
        console.warn('[Knewbie SW] Pre-cache warning:', err);
      })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME) {
            console.log('[Knewbie SW] Removing stale cache:', key);
            return caches.delete(key);
          }
          return null;
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests
  if (request.method !== 'GET' || url.origin !== location.origin) {
    return;
  }

  // Network-first strategy for HTML documents, Cache-first with background refresh for assets
  if (request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
          return response;
        })
        .catch(() => {
          return caches.match('/index.html');
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) {
        // Stale-while-revalidate update in background
        fetch(request)
          .then(networkResp => {
            if (networkResp && networkResp.status === 200) {
              caches.open(CACHE_NAME).then(cache => cache.put(request, networkResp));
            }
          })
          .catch(() => {});
        return cached;
      }

      return fetch(request).then(networkResp => {
        if (networkResp && networkResp.status === 200) {
          const clone = networkResp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
        }
        return networkResp;
      });
    })
  );
});
