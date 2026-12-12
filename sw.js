/* =========================================================
 * Service Worker — KOPANA Smart Attendance RAT (PWA)
 * Strategi Network-First untuk aset statis same-origin,
 * agar pembaruan aplikasi langsung tampil saat online.
 * Request API (POST / cross-origin) tidak pernah di-cache.
 * ========================================================= */

var CACHE_NAME = 'kopana-rat-pwa-v1';
var PRECACHE_URLS = [
  './',
  './index.html',
  './config.js',
  './logo.png',
  './icon-512.png',
  './manifest.webmanifest'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS).catch(function () {});
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // Hanya tangani aset same-origin (biarkan CDN & Google Apps Script langsung lewat jaringan)
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req).then(function (networkRes) {
      if (networkRes && networkRes.ok) {
        var copy = networkRes.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(req, copy).catch(function () {});
        });
      }
      return networkRes;
    }).catch(function () {
      return caches.match(req).then(function (cached) {
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return Response.error();
      });
    })
  );
});
