/* Третья опция — service worker сайту (збірка 20261215-144047).
   Гра просить ресурси за абсолютними шляхами /game/... і /gamesrc/... (як на dev-сервері). Сайт живе в /third-option-game/:
   /game/...    → Cache Storage 'to-data' (туди їх розпакував завантажувач з пакетів; ключ — /__to__/<шлях>)
   /gamesrc/... → файли цього сайту (код гри), завжди свіжі
   запис (PUT/MKCOL кешу текстур на dev-сервері) — 405: на сайті кеш уже готовий. */
'use strict';
const BASE = new URL('./', self.location).pathname;           // /third-option-game/
const DATA = 'to-data';
const key = (p) => self.location.origin + '/__to__/' + encodeURIComponent(p);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

let _cache = null;
const data = () => _cache || (_cache = caches.open(DATA));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin) return;
  let path = u.pathname;
  if (path.startsWith(BASE + 'game/')) path = path.slice(BASE.length - 1);
  if (path.startsWith('/game/')) {
    const m = e.request.method;
    if (m !== 'GET' && m !== 'HEAD') { e.respondWith(new Response(null, { status: 405 })); return; }
    let p; try { p = decodeURIComponent(path.slice(6)); } catch (x) { p = path.slice(6); }
    e.respondWith(data().then(c => c.match(key(p))).then(r => {
      if (!r) return new Response(null, { status: 404 });
      return m === 'HEAD' ? new Response(null, { status: 200, headers: r.headers }) : r;
    }));
    return;
  }
  if (path.startsWith('/gamesrc/')) {
    e.respondWith(fetch(BASE + path.slice(1) + u.search, { cache: 'no-cache' }));
  }
});
