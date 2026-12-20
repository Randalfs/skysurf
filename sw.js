/* Minimal service worker so browsers offer "Install app". Network-first, no caching (game updates instantly). */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function () { /* default network handling */ });
