// SD Gundam Dungeon+ Offline Cache Service Worker (Network-first with automatic offline fallback)
const CACHE_NAME = 'sd-gundam-dungeon-plus-v3';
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
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).then(resp => {
      if (resp && resp.status === 200) {
        const clone = resp.clone();
        caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
      }
      return resp;
    }).catch(() => caches.match(event.request))
  );
});
