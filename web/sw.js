/* Lets Darb open without internet. This site's own files: newest version first, saved copy if offline.
   Map squares (data/) and map pictures you have already seen: saved copy first. */
var V = 'darb-10', TILES = 'darb-tiles-1';
var SHELL = ['./', 'index.html', 'app.html', 'landing.css?v=57', 'landing.js?v=57', 'fonts.css?v=57', 'planner.css?v=57', 'config.js?v=57', 'logic.js?v=57', 'walk.js?v=57', 'streets.js?v=57', 'plan.js?v=57', 'crop.js?v=57', 'names.js?v=57', 'places.js?v=57', 'find.js?v=57', 'listen-model.js?v=57', 'understand.js?v=57', 'ear.js?v=57', 'city.html', 'city.css?v=57', 'city.js?v=57', 'city-data.js?v=57', 'needs-model.js?v=57', 'needs.js?v=57', 'words.js?v=57', 'planner.js?v=57', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/fonts/alexandria-latin-wght-normal.woff2', 'vendor/fonts/alexandria-arabic-wght-normal.woff2', 'vendor/fonts/atkinson-hyperlegible-latin-400-normal.woff2', 'vendor/fonts/atkinson-hyperlegible-latin-700-normal.woff2', 'darb-logo.svg', 'darb-logo-white.svg', 'icon.svg', 'icon.png', 'manifest.webmanifest', 'data/index.json'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(V).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* optional file */ }); })); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V && k !== TILES; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
function trim(name, max) { caches.open(name).then(function (c) { c.keys().then(function (k) { if (k.length > max) { c.delete(k[0]); } }); }); }
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url); if (r.method !== 'GET') { return; }
  if (u.hostname === 'tile.openstreetmap.org') {
    e.respondWith(caches.open(TILES).then(function (c) { return c.match(r).then(function (m) { return m || fetch(r).then(function (x) { if (x.ok || x.type === 'opaque') { c.put(r, x.clone()); trim(TILES, 500); } return x; }); }); })); return;
  }
  var ours = u.hostname === 'theexterminator67.github.io' && /\/data\//.test(u.pathname);   // the published map files, used by a copy that has none of its own
  if (u.origin !== location.origin && !ours) { return; }
  if (/\/data\/\d+_\d+\.json$/.test(u.pathname)) {
    e.respondWith(caches.open(V).then(function (c) { return c.match(r).then(function (m) { return m || fetch(r).then(function (x) { if (x.ok) { c.put(r, x.clone()); } return x; }); }); })); return;
  }
  e.respondWith(fetch(r.mode === 'navigate' || ours ? r : new Request(r, { cache: 'no-cache' })).then(function (x) { if (x.ok) { var y = x.clone(); caches.open(V).then(function (c) { c.put(r, y); }); } return x; }, function () { return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || (r.mode === 'navigate' ? caches.match('app.html') : Response.error()); }); }));
});
