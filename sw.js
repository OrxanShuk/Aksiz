/* Aksiz Skaner — oflayn iş üçün service worker.
   Qabıq faylları quraşdırmada, böyük model faylları ilk istifadədə keşə yazılır. */
const VERSION = 'aksiz-skaner-v5';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'fonts/literata-latin-400-normal.woff2',
  'fonts/literata-latin-600-normal.woff2',
  'fonts/literata-latin-ext-400-normal.woff2',
  'fonts/literata-latin-ext-600-normal.woff2',
  'vendor/ort.wasm.min.js',
  'vendor/ort-wasm-simd-threaded.mjs',
  'vendor/xlsx.mini.min.js'
];

/* Böyük fayllar (~26 MB). Yeniləmədə köhnə keşdən köçürülür ki, yenidən yüklənməsin.
   Bu fayllardan birini dəyişsəniz, adını da dəyişin (məs. models/rec-v2.onnx). */
const BIG = ['vendor/ort-wasm-simd-threaded.wasm', 'models/det.onnx', 'models/cls.onnx', 'models/rec-latin.onnx'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    /* cache: 'reload' — brauzerin öz keşindəki köhnə faylı yox, serverdəki yenisini götür */
    await cache.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    for (const url of BIG) {
      const old = await caches.match(url, { ignoreSearch: true });
      if (old) await cache.put(url, old);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('aksiz-skaner-') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const page = await cache.match('index.html') || await cache.match('./');
        if (page) return page;
      }
      throw err;
    }
  })());
});
