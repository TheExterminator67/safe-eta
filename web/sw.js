/* Lets Darb open without internet. This site's own files: newest version first, saved copy if offline.
   Map squares (data/) and map pictures you have already seen: saved copy first. */
var V = 'darb-42', TILES = 'darb-tiles-1';
var SHELL = ['./', 'index.html', 'app.html', 'style.css?v=42', 'landing.css?v=42', 'landing.js?v=42', 'fonts.css?v=42', 'config.js?v=42', 'logic.js?v=42', 'walk.js?v=42', 'streets.js?v=42', 'health.js?v=42', 'app.js?v=42', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/fonts/alexandria-latin-wght-normal.woff2', 'vendor/fonts/alexandria-arabic-wght-normal.woff2', 'logo.png', 'logo-sm.png', 'icon.png', 'data/index.json'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(V).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* optional file */ }); })); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V && k !== TILES; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
function trim(name, max) { caches.open(name).then(function (c) { c.keys().then(function (k) { if (k.length > max) { c.delete(k[0]); } }); }); }
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url); if (r.method !== 'GET') { return; }
  if (u.hostname === 'tile.openstreetmap.org') {
    e.respondWith(caches.open(TILES).then(function (c) { return c.match(r).then(function (m) { return m || fetch(r).then(function (x) { if (x.ok || x.type === 'opaque') { c.put(r, x.clone()); trim(TILES, 500); } return x; }); }); })); return;
  }
  if (u.origin !== location.origin) { return; }
  if (/\/data\/\d+_\d+\.json$/.test(u.pathname)) {
    e.respondWith(caches.open(V).then(function (c) { return c.match(r).then(function (m) { return m || fetch(r).then(function (x) { if (x.ok) { c.put(r, x.clone()); } return x; }); }); })); return;
  }
  e.respondWith(fetch(r.mode === 'navigate' ? r : new Request(r, { cache: 'no-cache' })).then(function (x) { if (x.ok) { var y = x.clone(); caches.open(V).then(function (c) { c.put(r, y); }); } return x; }, function () { return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || (r.mode === 'navigate' ? caches.match('app.html') : Response.error()); }); }));
});
