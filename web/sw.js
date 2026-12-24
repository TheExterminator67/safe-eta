/* Lets Darb open without internet. This site's own files: newest version first, saved copy if offline.
   Map squares (data/) and map pictures you have already seen: saved copy first. */
var V = 'darb-11', TILES = 'darb-tiles-1';
var SHELL = ['./', 'index.html', 'app.html', 'landing.css?v=58', 'landing.js?v=58', 'fonts.css?v=58', 'planner.css?v=58', 'config.js?v=58', 'logic.js?v=58', 'walk.js?v=58', 'streets.js?v=58', 'plan.js?v=58', 'crop.js?v=58', 'names.js?v=58', 'places.js?v=58', 'find.js?v=58', 'listen-model.js?v=58', 'understand.js?v=58', 'ear.js?v=58', 'city.html', 'city.css?v=58', 'city.js?v=58', 'city-data.js?v=58', 'needs-model.js?v=58', 'needs.js?v=58', 'words.js?v=58', 'planner.js?v=58', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/fonts/alexandria-latin-wght-normal.woff2', 'vendor/fonts/alexandria-arabic-wght-normal.woff2', 'vendor/fonts/atkinson-hyperlegible-latin-400-normal.woff2', 'vendor/fonts/atkinson-hyperlegible-latin-700-normal.woff2', 'darb-logo.svg', 'darb-logo-white.svg', 'icon.svg', 'icon.png', 'manifest.webmanifest', 'data/index.json'];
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
