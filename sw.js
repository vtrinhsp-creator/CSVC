const CACHE_NAME = 'csvc-thpt-pwa-v5';
const APP_SHELL = [
    './',
    './index.html',
    './admin.html',
    './app-core.js',
    './firebase-config.js',
    './firebase-sync.js',
    './manifest.json',
    './manifest-admin.json',
    './icon-192.png',
    './icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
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
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);
    if (url.origin !== location.origin) return;
    event.respondWith(
        fetch(event.request)
            .then((resp) => {
                const clone = resp.clone();
                caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
                return resp;
            })
            .catch(() => caches.match(event.request))
    );
});
