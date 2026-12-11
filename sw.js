// SD Gundam Dungeon+ Offline Cache Service Worker
// iOS-safe cache policy: core files are network-first; images use a small
// capped runtime cache. The previous worker cached every GIF forever
// (175 GIFs ≈ 104MB), which can trigger iOS storage pressure, tab freezes
// and website-data eviction that also endangers the localStorage save.
const CACHE_NAME = 'sd-gundam-dungeon-plus-v4-core';
const RUNTIME_CACHE = 'sd-gundam-dungeon-plus-v4-runtime';
const MAX_GIF_CACHE_ENTRIES = 24;
const MAX_RUNTIME_CACHE_ENTRIES = 96;
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/data_units.js',
  './js/data_game.js',
  './js/engine_growth.js',
  './js/engine_battle.js',
  './js/app.js',
  './assets/img/hero_banner.webp',
  './assets/img/bg_lava_colony.webp',
  './assets/img/bg_space_fortress.webp',
  './assets/img/bg_cyber_rift.webp',
  './assets/img/bg_lunar_base.webp',
  './assets/img/bg_trial_tower.webp',
  './assets/img/bg_gacha_hangar.webp',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== RUNTIME_CACHE)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

async function trimRuntimeCache(cache) {
  const keys = await cache.keys();
  const gifKeys = keys.filter(req => new URL(req.url).pathname.includes('/assets/gifs/'));
  const excessGifs = gifKeys.length - MAX_GIF_CACHE_ENTRIES;
  for (let i = 0; i < excessGifs; i++) {
    await cache.delete(gifKeys[i]);
  }
  const remaining = await cache.keys();
  const excess = remaining.length - MAX_RUNTIME_CACHE_ENTRIES;
  for (let i = 0; i < excess; i++) {
    await cache.delete(remaining[i]);
  }
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const resp = await fetch(request, { cache: 'no-store' });
    if (resp && resp.status === 200) {
      await cache.put(request, resp.clone());
    }
    return resp;
  } catch (e) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw e;
  }
}

async function imageStaleWhileRevalidate(event) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(event.request, { ignoreSearch: true });
  const network = fetch(event.request)
    .then(async resp => {
      if (resp && resp.status === 200) {
        await cache.put(event.request, resp.clone());
        await trimRuntimeCache(cache);
      }
      return resp;
    })
    .catch(() => cached);
  event.waitUntil(network.catch(() => {}));
  return cached || network;
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  const isImage = /\.(?:gif|webp|png|jpe?g|svg)$/i.test(path);
  if (isImage) {
    event.respondWith(imageStaleWhileRevalidate(event));
    return;
  }

  // HTML/JS/CSS/manifest: always try the network first so fixes reach iOS
  // immediately, with the core cache only as an offline fallback.
  event.respondWith(networkFirst(event.request, CACHE_NAME));
});
