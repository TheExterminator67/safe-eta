/* Safe ETA, walking planner. Runs entirely in the browser: routes, buildings and weather come straight from public services. */
(function () {
  'use strict';
  var S = window.SafeETA, W = window.SafeWalk, L = window.L;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var r0 = function (x) { return Math.round(x); };
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  var MONTH_IDX = { Jan: 0, Mar: 2, May: 4, Jul: 6, Oct: 9, Dec: 11 };
  var PEOPLE = [{ key: 'adult', name: 'Adult', color: '#2563eb' }, { key: 'older', name: 'Older adult', color: '#0b7a75' }, { key: 'walker', name: 'Cane or walker', color: '#7c3aed' }, { key: 'wheelchair', name: 'Wheelchair', color: '#be185d' }, { key: 'child', name: 'Child', color: '#d97706' }];
  var MOBILE = { walker: 1, wheelchair: 1, mobility: 1 };
  var CFG = window.SAFE_ETA_CONFIG || {};
  function keyOf(k) { try { var v = localStorage.getItem('safeeta-key-' + k); if (v) { return v; } } catch (e) { /* none */ } return CFG[k] || ''; }
  var LANDMARKS = [
    ['Corniche, Abu Dhabi', 24.4756, 54.3320], ['Marina Mall', 24.4760, 54.3226], ['Al Bateen', 24.4540, 54.3350], ['Khalidiyah Mall', 24.4690, 54.3540],
    ['Al Wahda Mall', 24.4690, 54.3727], ['Al Maryah Island (The Galleria)', 24.5017, 54.3883], ['Al Reem Island', 24.4995, 54.4050], ['Saadiyat Island (Louvre Abu Dhabi)', 24.5336, 54.3985],
    ['NYU Abu Dhabi', 24.5232, 54.4350], ['Zayed Sports City', 24.4170, 54.4530], ['Sheikh Zayed Grand Mosque', 24.4128, 54.4749], ['Mussafah', 24.3500, 54.4900],
    ['Khalifa City', 24.4180, 54.5700], ['Al Raha Mall', 24.4528, 54.5917], ['Yas Mall', 24.4885, 54.6075], ['Masdar City', 24.4297, 54.6159], ['MBZUAI, Masdar City', 24.4331, 54.6143],
    ['Abu Dhabi International Airport', 24.4330, 54.6511]
  ].map(function (a) { return { name: a[0], lat: a[1], lon: a[2], src: 'Landmark' }; });
  var EXAMPLES = [
    { t: 'Fatima, older adult', s: 'July, 2 pm: Marina Mall to the Corniche', from: 'Marina Mall', to: 'Corniche, Abu Dhabi', age: 'older', sens: 1, month: 'Jul', hour: 14 },
    { t: 'The same walk in winter', s: 'December, 2 pm', from: 'Marina Mall', to: 'Corniche, Abu Dhabi', age: 'older', sens: 1, month: 'Dec', hour: 14 },
    { t: 'Wheelchair user', s: 'October, 4 pm: step-free, long sunny gaps count heavily', from: 'Marina Mall', to: 'Corniche, Abu Dhabi', age: 'wheelchair', sens: 2, month: 'Oct', hour: 16 },
    { t: 'Low vision, simple route', s: 'May, 10 am: fewer turns, read aloud', from: 'Khalidiyah Mall', to: 'Al Wahda Mall', age: 'adult', sens: 1, month: 'May', hour: 10, needs: { vision: 1, calm: true } },
    { t: 'Adult, longer walk', s: 'July, 1 pm: Khalidiyah Mall to Al Wahda Mall', from: 'Khalidiyah Mall', to: 'Al Wahda Mall', age: 'adult', sens: 0, month: 'Jul', hour: 13 },
    { t: 'Demo district (no internet)', s: 'Invented buildings, real sun. Works offline', demo: true, age: 'older', sens: 1, month: 'Jul', hour: 14 }
  ];
  var st = { from: null, to: null, age: 'older', sens: 1, month: 'Jul', hour: 14, accept: 6, wx: 'month', wxData: null, lang: 'en', mode: 'live', sel: 0, token: 0,
    layers: { shadow: 1, rest: 1, alt: 1, trees: 0 }, data: null, res: null, picking: null, focus: null, mem: {}, fit: true, ex: -1,
    needs: { vision: 0, hearing: false, calm: false, restOften: false, restGap: 0 }, a11y: { text: 0, contrast: false, font: false, motion: false, simple: false, voice: false, alerts: false }, step: 0 };
  var map, canvasR, G = {}, rafId = 0;

  // ------------------------------------------------------------------ small helpers
  function fetchJSON(url, opt, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t, o = opt || {};
    if (ctl) { o.signal = ctl.signal; t = setTimeout(function () { ctl.abort(); }, ms || 15000); }
    return fetch(url, o).then(function (r) { clearTimeout(t); if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function retry(fn, n) { return fn().catch(function (e) { if (n <= 1) { throw e; } return sleep(900).then(function () { return retry(fn, n - 1); }); }); }
  function haversine(a, b, c, d) { var R = 6371000, p = Math.PI / 180, x = (d - b) * p * Math.cos((a + c) / 2 * p), y = (c - a) * p; return R * Math.hypot(x, y); }
  function toast(msg, opt) {
    var t = $('toast'); opt = opt || {};
    t.className = 'toast' + (opt.err ? ' err' : ''); t.textContent = msg; t.hidden = false;
    if (opt.action) { var b = document.createElement('button'); b.type = 'button'; b.textContent = opt.action.label; b.onclick = function () { t.hidden = true; opt.action.fn(); }; t.appendChild(b); }
    clearTimeout(toast.t); if (!opt.action) { toast.t = setTimeout(function () { t.hidden = true; }, opt.ms || 6000); }
  }
  function busy(on, text) { $('busy').hidden = !on; if (text) { $('busy-text').textContent = text; } }
  function setMode(m, label) {
    st.mode = m; var c = $('mode-chip'); c.className = 'chip-mode' + (m === 'demo' ? ' demo' : '');
    $('mode-text').textContent = label || (m === 'demo' ? 'Demo district' : 'Live map data');
    document.body.classList.toggle('demo-fade', m === 'demo');
  }

  // ------------------------------------------------------------------ live data: routes, buildings, weather
  var FOOT = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/';
  var OVP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
  function parseRoute(r) {
    var steps = []; (r.legs || []).forEach(function (l) { (l.steps || []).forEach(function (s) { steps.push({ name: s.name || '', dist: s.distance, type: (s.maneuver || {}).type, mod: (s.maneuver || {}).modifier || '' }); }); });
    return { coords: r.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), distance_km: r.distance / 1000, duration_min: r.duration / 60, steps: steps };
  }
  function footRoutes(pts, alts) {
    var url = FOOT + pts.map(function (p) { return p[1] + ',' + p[0]; }).join(';') + '?overview=full&geometries=geojson&steps=true&alternatives=' + (alts ? 'true' : 'false');
    return retry(function () { return fetchJSON(url, {}, 15000); }, 3).then(function (j) { if (j.code !== 'Ok') { throw new Error('foot routing: ' + j.code); } return j.routes.map(parseRoute); });
  }
  function candidates(a, b) {
    return footRoutes([a, b], true).then(function (out) {
      var base = Math.min.apply(null, out.map(function (r) { return r.distance_km; })), dla = b[0] - a[0], dlo = b[1] - a[1], kx = Math.cos(a[0] * Math.PI / 180), ln = Math.hypot(dla, dlo * kx) || 1e-9;
      var nla = -dlo * kx / ln, nlo = dla / ln / kx;
      var vias = [[0.5, 0.0025], [0.5, -0.0025], [0.33, 0.0035], [0.67, -0.0035]].map(function (v) { return [a[0] + dla * v[0] + nla * v[1], a[1] + dlo * v[0] + nlo * v[1]]; });
      return Promise.all(vias.map(function (via) { return footRoutes([a, via, b], false).catch(function () { return []; }); })).then(function (lists) {
        lists.forEach(function (l) { l.forEach(function (r) { if (r.distance_km <= base * 1.6 && out.every(function (o) { return Math.abs(r.distance_km - o.distance_km) > 0.02; })) { out.push(r); } }); });
        return out.slice(0, 7);
      });
    });
  }
  function overpass(q) {
    function one(url) {
      return fetchJSON(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }, 30000)
        .then(function (j) { if (!j || !j.elements) { throw new Error('unexpected reply'); } return j; });
    }
    function first(ps) { return new Promise(function (res, rej) { var n = ps.length, msg = ''; ps.forEach(function (p) { p.then(res, function (e) { msg = msg || e.message; n--; if (n === 0) { rej(new Error(msg)); } }); }); }); }
    return first(OVP.map(one)).catch(function () { return sleep(2500).then(function () { return first(OVP.map(one)); }); });
  }
  function num(v) { var m = /^\s*([0-9]+(?:\.[0-9]+)?)/.exec(v || ''); return m ? parseFloat(m[1]) : null; }
  function features(bb) {
    var b = '(' + bb.join(',') + ')';
    var q = '[out:json][timeout:60];(way["building"]' + b + ';way["covered"="yes"]' + b + ';way["tunnel"="building_passage"]' + b + ';way["highway"]["covered"]' + b + ';way["building:part"]' + b +
      ';node["natural"="tree"]' + b + ';way["natural"="tree_row"]' + b + ';node["amenity"~"^(bench|shelter|cafe|restaurant|fast_food|drinking_water|library|place_of_worship)$"]' + b +
      ';node["shop"~"^(mall|supermarket|convenience)$"]' + b + ';way["shop"="mall"]' + b + ';way["leisure"="park"]' + b + ';);out geom tags;';
    return overpass(q).then(function (j) {
      var bld = [], cov = [], trees = [], ref = [], withH = 0;
      (j.elements || []).forEach(function (el) {
        var t = el.tags || {}, pts = el.geometry ? el.geometry.map(function (p) { return [Math.round(p.lat * 1e5) / 1e5, Math.round(p.lon * 1e5) / 1e5]; }) : null;
        if (el.type === 'way' && pts && pts.length > 1) {
          if (t.building || t['building:part']) {
            var h = num(t.height); if (h === null && num(t['building:levels'])) { h = num(t['building:levels']) * 3.2; }
            var real = h !== null; if (real) { withH++; }
            if (pts.length >= 4) { bld.push({ h: Math.round((real ? h : 12) * 10) / 10, p: pts.slice(0, -1) }); }
            if (t.shop === 'mall') { ref.push({ lat: pts[0][0], lon: pts[0][1], type: 'mall' }); }
          } else if (t.covered === 'yes' || t.tunnel === 'building_passage') { cov.push(pts); }
          else if (t.natural === 'tree_row') { pts.forEach(function (p) { trees.push(p); }); }
          else if (t.leisure === 'park') { ref.push({ lat: pts[0][0], lon: pts[0][1], type: 'park' }); }
        } else if (el.type === 'node') {
          var la = Math.round(el.lat * 1e5) / 1e5, lo = Math.round(el.lon * 1e5) / 1e5;
          if (t.natural === 'tree') { trees.push([la, lo]); }
          else { var kind = t.amenity || t.shop || 'place'; ref.push({ lat: la, lon: lo, type: kind === 'bench' ? 'bench' : (kind === 'shelter' ? 'shelter' : (kind === 'drinking_water' ? 'water' : 'cool')) }); }
        }
      });
      return { buildings: bld.slice(0, 6000), covered: cov, trees: trees, refuges: ref, withHeight: withH };
    });
  }
  // Wheelchair routes from openrouteservice (needs a key). Marked step-free; other routes are then not used for this person.
  var ORS_URL = 'https://api.heigit.org/openrouteservice/v2/directions/wheelchair/geojson';
  var ORS_TYPE = { 0: ['turn', 'left'], 1: ['turn', 'right'], 2: ['turn', 'sharp left'], 3: ['turn', 'sharp right'], 4: ['turn', 'slight left'], 5: ['turn', 'slight right'], 6: ['continue', 'straight'], 7: ['roundabout', ''], 8: ['roundabout', ''], 9: ['turn', 'uturn'], 10: ['arrive', ''], 11: ['depart', ''], 12: ['fork', 'slight left'], 13: ['fork', 'slight right'] };
  function orsRoutes(from, to) {
    var key = keyOf('ORS_KEY'); if (!key) { return Promise.reject(new Error('no key')); }
    var body = { coordinates: [[from.lon, from.lat], [to.lon, to.lat]], instructions: true, alternative_routes: { target_count: 3, weight_factor: 1.6, share_factor: 0.6 } };
    return fetchJSON(ORS_URL, { method: 'POST', headers: { 'Authorization': key, 'Content-Type': 'application/json', 'Accept': 'application/geo+json' }, body: JSON.stringify(body) }, 20000).then(function (j) {
      return (j.features || []).map(function (f) {
        var steps = []; ((f.properties || {}).segments || []).forEach(function (sg) { (sg.steps || []).forEach(function (x) { var t = ORS_TYPE[x.type] || ['continue', '']; steps.push({ name: x.name && x.name !== '-' ? x.name : '', dist: x.distance, type: t[0], mod: t[1] }); }); });
        var sm = (f.properties || {}).summary || {};
        return { coords: f.geometry.coordinates.map(function (c) { return [c[1], c[0]]; }), distance_km: (sm.distance || 0) / 1000, duration_min: (sm.duration || 0) / 60, steps: steps, stepFree: true, src: 'ors' };
      });
    });
  }
  function liveData(from, to) {
    return candidates([from.lat, from.lon], [to.lat, to.lon]).then(function (routes) {
      var lats = [], lons = []; routes.forEach(function (r) { r.coords.forEach(function (c) { lats.push(c[0]); lons.push(c[1]); }); });
      var pad = 0.0013, bb = [Math.min.apply(null, lats) - pad, Math.min.apply(null, lons) - pad, Math.max.apply(null, lats) + pad, Math.max.apply(null, lons) + pad].map(function (x) { return +x.toFixed(6); });
      return features(bb).then(function (f) { return { routes: routes, feats: f, degraded: null }; }, function (e) {
        return { routes: routes, feats: { buildings: [], covered: [], trees: [], refuges: [], withHeight: 0 }, degraded: 'Shade and rest-place data could not be loaded (' + e.message + '). The routes are real, but shade is unknown.' };
      });
    });
  }
  function weather(lat, lon) {
    var key = 'wx-' + lat.toFixed(2) + lon.toFixed(2) + new Date().toDateString();
    if (st.mem[key]) { return Promise.resolve(st.mem[key]); }
    return fetchJSON('https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(4) + '&longitude=' + lon.toFixed(4) + '&hourly=temperature_2m,relative_humidity_2m&timezone=Asia%2FDubai&forecast_days=1', {}, 10000)
      .then(function (j) { return (st.mem[key] = { temp: j.hourly.temperature_2m, rh: j.hourly.relative_humidity_2m }); });
  }
  var CKEY = 'safeeta-walk-cache-v2';
  function cacheGet(k) { try { var c = JSON.parse(localStorage.getItem(CKEY) || '{}'); return c[k] || null; } catch (e) { return null; } }
  function cachePut(k, v) { try { var c = JSON.parse(localStorage.getItem(CKEY) || '{}'), keys = Object.keys(c); if (keys.length > 3) { delete c[keys[0]]; } c[k] = v; var s = JSON.stringify(c); if (s.length < 3.5e6) { localStorage.setItem(CKEY, s); } } catch (e) { /* storage full or unavailable */ } }

  function prepare(raw, origin) {
    var pj = W.projector(origin.lat, origin.lon), f = raw.feats;
    var scene = W.sceneFromServer({ buildings: f.buildings, covered: f.covered, trees: f.trees, refuges: f.refuges }, pj);
    return { raw: raw, pj: pj, scene: scene, feats: f, routes: raw.routes.map(function (r) { return { coords: r.coords, steps: r.steps, stepFree: r.stepFree, src: r.src, turns: countTurns(r.steps), pts: r.coords.map(function (c) { return pj.fwd(c[0], c[1]); }) }; }), degraded: raw.degraded };
  }
  function countTurns(steps) { var n = 0; (steps || []).forEach(function (x) { if ((x.type === 'turn' || x.type === 'fork' || x.type === 'end of road' || x.type === 'roundabout' || x.type === 'rotary') && x.mod !== 'straight') { n++; } }); return n; }
  function pathTurns(pts) {
    var n = 0, k; for (k = 1; k < pts.length - 1; k++) { var a = Math.atan2(pts[k][1] - pts[k - 1][1], pts[k][0] - pts[k - 1][0]), b = Math.atan2(pts[k + 1][1] - pts[k][1], pts[k + 1][0] - pts[k][0]), d = Math.abs(((b - a) * 180 / Math.PI + 540) % 360 - 180); if (d > 30) { n++; } }
    return n;
  }

  // ------------------------------------------------------------------ conditions and the person
  function person(age) {
    var p = { age: age || st.age, sens: st.sens };
    if (!age || age === st.age) {   // the person planning: add their needs
      var n = st.needs;
      if (MOBILE[p.age]) { p.avoidSteps = true; }
      if (n.restOften) { p.restGap = n.restGap || 200; }
      p.turnW = n.calm ? 1.2 : (n.vision ? 0.6 : 0);
    }
    return p;
  }
  function needsStepFree() { return !!MOBILE[st.age]; }
  function sunAt(lat, lon, hour) {
    if (st.wx === 'live') { var n = new Date(Date.now() + 4 * 3600000); return W.sunFor(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), hour, lat, lon); }
    return W.sunFor(2026, MONTH_IDX[st.month], 15, hour, lat, lon);
  }
  function envAt(hour) { return (st.wx === 'live' && st.wxData) ? S.envFrom(st.wxData.temp[hour], st.wxData.rh[hour], 'live') : S.climate(hour, st.month); }
  function wxLabel() { return (st.wx === 'live' && st.wxData) ? 'Open-Meteo forecast for today' : 'Typical ' + S.MONTH_NAMES[st.month] + ' profile'; }

  // ------------------------------------------------------------------ planning
  function tripKey() { return [st.from.lat, st.from.lon, st.to.lat, st.to.lon].map(function (x) { return x.toFixed(4); }).join(','); }
  function plan() {
    if (!st.from || !st.to) { renderEmpty(); drawMap(); return; }
    if (st.from.lat === st.to.lat && st.from.lon === st.to.lon) { toast('Choose two different places.'); return; }
    var tok = ++st.token, wxp = Promise.resolve(null);
    st.sel = null; st.focus = null; st.fit = true;
    if (st.mode === 'demo') { st.data = null; return finish(tok); }
    if (haversine(st.from.lat, st.from.lon, st.to.lat, st.to.lon) > 4000) { toast('Walks under 4 km only. Choose places closer together.', { err: true }); return; }
    busy(true, 'Finding routes and shade');
    var key = tripKey(), dp;
    if (st.mem[key]) { dp = Promise.resolve(st.mem[key]); }
    else { dp = liveData(st.from, st.to).then(function (raw) { if (!raw.degraded) { st.mem[key] = raw; cachePut(key, raw); } return raw; })
      .catch(function (e) { var c = cacheGet(key); if (c) { toast('No connection. Showing the saved copy of this walk.'); return c; } throw e; }); }
    if (st.wx === 'live') { wxp = weather(st.to.lat, st.to.lon).then(function (w) { st.wxData = w; }, function () { st.wx = 'month'; st.wxData = null; syncControls(); toast('Live weather could not be reached. Using a typical month.'); }); }
    var orsp = Promise.resolve(null);
    st.orsState = null;
    if (needsStepFree()) {
      if (!keyOf('ORS_KEY')) { st.orsState = 'nokey'; }
      else if (st.mem['ors' + key]) { orsp = Promise.resolve(st.mem['ors' + key]); st.orsState = 'ok'; }
      else { orsp = orsRoutes(st.from, st.to).then(function (l) { st.mem['ors' + key] = l; st.orsState = l.length ? 'ok' : 'none'; return l; }, function (e) { st.orsState = 'fail'; st.orsErr = e.message; return null; }); }
    }
    Promise.all([dp, wxp, orsp]).then(function (r) {
      if (tok !== st.token) { return; }
      var raw = r[0];
      if (r[2] && r[2].length) { raw = Object.assign({}, raw, { routes: r[2].concat(raw.routes.map(function (x) { return Object.assign({}, x, { stepFree: false }); })) }); }
      st.data = prepare(raw, st.from);
      if (r[0].degraded) { toast(r[0].degraded, { ms: 12000 }); }
      finish(tok);
    }).catch(function (e) {
      if (tok !== st.token) { return; }
      busy(false);
      toast('Could not load live walking data (' + e.message + ').', { err: true, action: { label: 'Use the demo district', fn: function () { startExample(EXAMPLES.length - 1); } } });
    });
  }
  function showTab(t) {
    ['plan', 'routes', 'details'].forEach(function (k) { $('tab-' + k).hidden = k !== t; });
    Array.prototype.forEach.call(document.querySelectorAll('.tabs [data-tab]'), function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === t)); });
    $('side').scrollTop = 0; $('side').classList.remove('low');
  }
  function finish(tok) { if (tok !== st.token) { return; } busy(false); compute(); if (st.res) { showTab('routes'); } }

  function demoRoutes(age, sun, env) {
    var d = W.district();
    return W.districtRoutes(st.from.node, st.to.node, sun, person(age), env);
  }
  function compute() {
    if (!st.from || !st.to) { return; }
    var demo = st.mode === 'demo', d, pj, scene, routes, sun, env = envAt(st.hour);
    if (demo) { d = W.district(); pj = W.projector(W.DIST.lat, W.DIST.lon); scene = d.scene; sun = sunAt(W.DIST.lat, W.DIST.lon, st.hour); routes = demoRoutes(st.age, sun, env); }
    else { if (!st.data) { return; } pj = st.data.pj; scene = st.data.scene; sun = sunAt(st.from.lat, st.from.lon, st.hour);
      routes = st.data.routes.map(function (r) { var pr = W.routeProfile(r.pts, scene, sun); pr.turns = r.turns; return { pts: r.pts, coords: r.coords, steps: r.steps, stepFree: r.stepFree, src: r.src, prof: pr }; }); }
    if (demo) { routes.forEach(function (r) { r.prof.turns = pathTurns(r.pts); if (MOBILE[st.age]) { r.stepFree = true; } }); }
    if (!routes.length) { toast('No walking route found between these places.', { err: true }); return; }
    var p = person(), pk = W.pickWalk(routes, env, sun, p, st.accept), cmp = W.compareWalk(env, sun, p, routes, st.accept);
    var rest = routes.map(function (r, i) { return i; }).filter(function (i) { return i !== pk.shortIdx && i !== pk.safeIdx; }).sort(function (a, b) { return pk.info[a].strain.score - pk.info[b].strain.score; });
    var order = [pk.safeIdx]; if (pk.shortIdx !== pk.safeIdx) { order.push(pk.shortIdx); } order = order.concat(rest);
    var all = PEOPLE.map(function (q) {
      var rr = demo ? demoRoutes(q.key, sun, env) : routes, pp = person(q.key); if (demo) { rr.forEach(function (r) { r.prof.turns = pathTurns(r.pts); }); }
      var k = W.pickWalk(rr, env, sun, pp, st.accept);
      return { key: q.key, name: q.name, color: q.color, idx: k.safeIdx, same: demo ? false : k.safeIdx === pk.safeIdx, time: k.info[k.safeIdx].time, strain: k.info[k.safeIdx].strain, shade: rr[k.safeIdx].prof.shadeFrac };
    });
    var keep = st.sel;
    st.res = { demo: demo, pj: pj, scene: scene, sun: sun, env: env, routes: routes, pk: pk, cmp: cmp, order: order, all: all, d: d };
    st.sel = (keep !== null && keep < routes.length && !demo) ? keep : pk.safeIdx;
    renderResults(); scheduleDraw(); announce();
  }
  function announce() {
    var R = st.res, inf = R.pk.info[st.sel], p = R.routes[st.sel].prof;
    var msg = rname(st.sel) + ': ' + r0(inf.time) + ' minutes, ' + r0(100 * p.shadeFrac) + ' percent in shade, heat strain ' + inf.strain.label + '. ' + W.PROMPTS[R.cmp.level].en;
    $('announce').textContent = msg;
    if (st.a11y.voice && !st.quiet) { say(msg); }
    if (st.a11y.alerts) { buzz([120]); }
  }
  function scheduleDraw() { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(drawMap); }

  // ------------------------------------------------------------------ results panel
  var TYPES = { bench: ['B', 'Bench or shelter'], shelter: ['B', 'Bench or shelter'], mall: ['C', 'Cool place indoors'], cafe: ['C', 'Cool place indoors'], cool: ['C', 'Cool place indoors'], water: ['W', 'Drinking water'], park: ['P', 'Park'] };
  function rname(i) {
    var R = st.res, pk = R.pk;
    if (i === pk.safeIdx) { return pk.safeIdx === pk.shortIdx ? 'Best route' : 'Shade-first route'; }
    if (i === pk.shortIdx) { return 'Shortest route'; }
    return 'Option ' + (R.order.indexOf(i) + 1);
  }
  function routeTags(i) {
    var R = st.res, pk = R.pk, t = [], r = R.routes[i], mxS = -1, mxR = -1, j;
    if (i === pk.safeIdx) { t.push('<span class="tag rec">Recommended</span>'); }
    if (i === pk.shortIdx && i !== pk.safeIdx) { t.push('<span class="tag">Fastest</span>'); } else if (i === pk.shortIdx) { t.push('<span class="tag">Also the shortest</span>'); }
    for (j = 0; j < R.routes.length; j++) { mxS = Math.max(mxS, R.routes[j].prof.shadeFrac); mxR = Math.max(mxR, R.routes[j].prof.stops.length); }
    if (R.routes.length > 1 && r.prof.shadeFrac >= mxS - 1e-9) { t.push('<span class="tag g">Most shade</span>'); }
    if (R.routes.length > 1 && mxR > 0 && r.prof.stops.length >= mxR) { t.push('<span class="tag g">Most rest places</span>'); }
    if (r.stepFree === true) { t.push('<span class="tag g">Step-free</span>'); }
    if ((st.needs.calm || st.needs.vision) && R.routes.length > 1 && r.prof.turns !== undefined) { var mt = Infinity; R.routes.forEach(function (q) { mt = Math.min(mt, q.prof.turns); }); if (r.prof.turns <= mt) { t.push('<span class="tag g">Fewest turns</span>'); } }
    return t.join('');
  }
  function lvlColorPos(score) { return Math.max(2, Math.min(98, score)); }
  function renderEmpty() {
    $('sumbar').hidden = true; st.res = null;
    $('res-routes').innerHTML = '<div class="card empty"><b>No walk planned yet</b>Search a start and a destination above, tap the pin button to pick on the map, or try an example in the Plan tab.</div>'; $('res-details').innerHTML = $('res-routes').innerHTML;
  }
  function legsFor(R, i) {
    var r = R.routes[i], p = r.prof, legs = [], total = p.lenM;
    function shadeIn(a, b) { var num = 0, den = 0; p.samples.forEach(function (q) { var lo = Math.max(a, q.at - q.len / 2), hi = Math.min(b, q.at + q.len / 2); if (hi > lo) { num += q.s * (hi - lo); den += hi - lo; } }); return den > 0 ? num / den : 1; }
    var arrows = { left: '\u2190', right: '\u2192', straight: '\u2191', 'slight left': '\u2196', 'slight right': '\u2197', 'sharp left': '\u21B0', 'sharp right': '\u21B1', uturn: '\u21B6' };
    if (r.steps && r.steps.length) {
      var at = 0, n = r.steps.length;
      r.steps.forEach(function (s, k) {
        var first = k === 0, last = k === n - 1, nm = s.name ? ' ' + s.name : '', txt, ic = arrows[s.mod] || '\u2191';
        if (s.type === 'arrive' && !last) { return; } if (s.type === 'depart' && !first) { return; }
        if (s.type === 'depart') { txt = 'Start walking' + (s.name ? ' on ' + s.name : ''); ic = '\u25CF'; }
        else if (s.type === 'arrive') { txt = 'Arrive at your destination'; ic = '\u2691'; }
        else if (s.type === 'turn' || s.type === 'end of road' || s.type === 'fork' || s.type === 'on ramp' || s.type === 'off ramp') { txt = (s.mod && s.mod !== 'straight') ? 'Turn ' + s.mod + (s.name ? ' onto ' + s.name : '') : 'Continue' + (s.name ? ' on ' + s.name : ''); }
        else if (s.type === 'roundabout' || s.type === 'rotary') { txt = 'At the roundabout, continue' + (s.name ? ' on ' + s.name : ''); ic = '\u21BB'; }
        else { txt = 'Continue' + (s.name ? ' on ' + s.name : ''); }
        if (s.dist >= 6 || s.type === 'arrive' || s.type === 'depart') { legs.push({ kind: 'go', ic: ic, title: txt, start: at, end: at + s.dist, shade: shadeIn(at, at + s.dist) }); }
        at += s.dist;
      });
    } else {
      var runs = [], cur = null;
      p.samples.forEach(function (q) { var sh = q.s >= 0.5; if (!cur || cur.sh !== sh) { cur = { sh: sh, a: q.at - q.len / 2, b: q.at + q.len / 2 }; runs.push(cur); } else { cur.b = q.at + q.len / 2; } });
      for (var k = runs.length - 2; k >= 0; k--) { if (runs[k].b - runs[k].a < 30 && runs.length > 1) { var m = k > 0 ? k - 1 : k + 1; runs[m].a = Math.min(runs[m].a, runs[k].a); runs[m].b = Math.max(runs[m].b, runs[k].b); runs.splice(k, 1); } }
      legs.push({ kind: 'go', ic: '\u25CF', title: 'Start walking', start: 0, end: 0, shade: 1 });
      runs.forEach(function (x) { legs.push({ kind: 'go', ic: '\u2191', title: x.sh ? 'Keep going, mostly in shade' : 'Cross a sunny stretch', start: x.a, end: x.b, shade: x.sh ? 1 : 0 }); });
      legs.push({ kind: 'go', ic: '\u2691', title: 'Arrive at your destination', start: total, end: total, shade: 1 });
    }
    p.stops.forEach(function (s) { var ty = TYPES[s.type] || TYPES.cool; legs.push({ kind: 'rest', ic: ty[0], title: ty[1] + ' nearby', start: s.at, end: s.at, x: s.x, y: s.y }); });
    legs.sort(function (a, b) { return a.start - b.start || (a.kind === 'rest' ? 1 : -1); });
    return legs;
  }
  function whenChart(R, i) {
    var r = R.routes[i], p = person(), bars = [], h, best = null;
    try {
      for (h = 6; h <= 19; h++) {
        var sun = sunAt(R.demo ? W.DIST.lat : st.from.lat, R.demo ? W.DIST.lon : st.from.lon, h), env = envAt(h), prof = W.routeProfile(r.pts, R.scene, sun), s = W.strain(env, prof, sun, p);
        bars.push({ h: h, v: s.score, label: s.label }); if (!best || s.score < best.v - 1e-9) { best = bars[bars.length - 1]; }
      }
    } catch (e) { return ''; }
    var W0 = 340, H = 92, bw = W0 / bars.length, col = function (v) { return v >= 75 ? '#c0392b' : (v >= 50 ? '#d9640f' : (v >= 25 ? '#e8a100' : '#2a8a4a')); };
    var svg = '<svg viewBox="0 0 ' + W0 + ' ' + (H + 22) + '" role="img" aria-label="Heat strain by hour of day for this route">' + bars.map(function (b, k) {
      var hh = Math.max(3, b.v / 100 * H), cur = b.h === st.hour;
      return '<rect x="' + (k * bw + 2) + '" y="' + (H - hh) + '" width="' + (bw - 4) + '" height="' + hh + '" rx="3" fill="' + col(b.v) + '"' + (cur ? ' stroke="#0f2230" stroke-width="2"' : '') + '><title>' + S.fmtTime(b.h) + ': ' + b.label + ' (' + r0(b.v) + ')</title></rect>' +
        ((b.h % 2 === 0) ? '<text x="' + (k * bw + bw / 2) + '" y="' + (H + 14) + '" text-anchor="middle" font-size="10" fill="#5b6b77">' + b.h + '</text>' : '');
    }).join('') + '</svg>';
    var now = bars.filter(function (b) { return b.h === st.hour; })[0];
    return '<section class="card when"><h2>When to go</h2>' + svg + '<p class="cap">Lowest strain around <b>' + S.fmtTime(best.h) + '</b> (' + best.label + '). At ' + S.fmtTime(st.hour) + ' it is <b class="lvl ' + now.label + '">' + now.label + '</b> for this route.</p></section>';
  }
  function renderResults() {
    var R = st.res, c = R.cmp, i = st.sel, r = R.routes[i], pk = R.pk, inf = pk.info[i], p = r.prof, s = inf.strain, h = '';
    var short = pk.info[pk.shortIdx], safe = pk.info[pk.safeIdx];
    var deg = !R.demo && st.data && st.data.degraded;
    var title = deg ? 'Routes found, shade unknown' : (c.same ? 'The shortest walk is also the best one' : 'Take the shade-first route');
    var sub = deg ? 'The shade and rest-place service did not answer, so the routes cannot be ranked by shade. Try again in a moment.' : c.same ? 'No other route within ' + st.accept + ' extra minutes is easier on the body.' : (safe.time - short.time < 0.5 ? 'About the same time, but it cuts' : 'It adds ' + r1(safe.time - short.time) + ' min but cuts') + ' heat strain by ' + c.cut + '% and puts ' + r0(100 * (R.routes[pk.safeIdx].prof.shadeFrac - R.routes[pk.shortIdx].prof.shadeFrac)) + ' more points of the walk in shade.';
    h += '<section class="hero-res"><div class="k">' + esc(S.MONTH_NAMES[st.month] && st.wx === 'month' ? S.MONTH_NAMES[st.month] + ', ' + S.fmtTime(st.hour) : 'Today, ' + S.fmtTime(st.hour)) + ' &middot; ' + esc((PEOPLE.filter(function (q) { return q.key === st.age; })[0] || {}).name) + '</div><div class="big">' + title + '</div><p>' + esc(sub) + '</p>' +
      '<div class="stats"><div class="stat"><small>Walking time</small><b>' + r0(inf.time) + ' min</b></div><div class="stat"><small>In shade</small><b>' + (deg ? 'unknown' : r0(100 * p.shadeFrac) + '%') + '</b></div><div class="stat"><small>Heat strain</small><b>' + (deg ? 'unknown' : s.label) + '</b></div></div>' + (deg ? '<button type="button" class="btn retry" id="btn-retry">Try loading shade data again</button>' : '') +
      '<div class="hero-act"><button type="button" class="btn light" id="btn-step">Start step by step</button><button type="button" class="btn light ghost2" id="btn-say">Read aloud</button></div></section>' + stepNote();
    var lang = st.lang, prompts = W.PROMPTS[c.level];
    h += '<section class="alert ' + c.level + '"><div ' + (lang === 'ar' || lang === 'ur' ? 'dir="rtl" lang="' + lang + '"' : 'lang="' + lang + '"') + '>' + esc(prompts[lang]) + '</div><div class="langs" role="group" aria-label="Language">' +
      [['en', 'English'], ['ar', '\u0627\u0644\u0639\u0631\u0628\u064A\u0629'], ['ur', '\u0627\u0631\u062F\u0648'], ['hi', '\u0939\u093F\u0928\u094D\u0926\u0940']].map(function (l) { return '<button type="button" data-lang="' + l[0] + '" aria-pressed="' + (l[0] === lang) + '">' + l[1] + '</button>'; }).join('') + '</div></section>';
    h += '<section class="card"><h2>Routes (' + R.routes.length + ')</h2><div class="routes">' + R.order.map(function (k) {
      var q = R.routes[k], f = pk.info[k];
      return '<button type="button" class="rt" data-route="' + k + '" aria-pressed="' + (k === i) + '"><span class="name">' + esc(rname(k)) + ' ' + routeTags(k) + '</span><span class="time">' + r0(f.time) + ' min</span>' +
        '<span class="sub">' + r1(q.prof.lenM / 1000) + ' km &middot; ' + r0(100 * q.prof.shadeFrac) + '% shade &middot; longest sunny stretch ' + r0(q.prof.longestSunM) + ' m &middot; ' + q.prof.stops.length + ' rest place' + (q.prof.stops.length === 1 ? '' : 's') + '</span>' +
        '<span class="bar" title="Shade share"><i style="width:' + r0(100 * q.prof.shadeFrac) + '%"></i></span>' +
        '<span class="strain"><span>Strain</span><span class="g"><i style="margin-left:' + lvlColorPos(f.strain.score) + '%"></i></span><span class="lvl ' + f.strain.label + '">' + f.strain.label + '</span></span></button>';
    }).join('') + '</div></section>';
    h += '<button type="button" class="nexttab" data-tab="details">See directions, best time and reasons</button>';
    var routesHtml = h; h = '';
    var legs = legsFor(R, i);
    h += '<section class="card"><h2>Directions</h2><ol class="steps" id="steps">' + legs.map(function (g, k) {
      var cls = g.kind === 'rest' ? 'rs' : (g.shade < 0.5 ? 'su' : ''), meta = g.kind === 'rest' ? 'about ' + r0(g.start) + ' m along the walk' : (g.end > g.start ? (g.shade >= 0.5 ? 'mostly in shade' : 'mostly in the sun') : '');
      return '<li data-leg="' + k + '"><span class="ic ' + cls + '">' + esc(g.ic) + '</span><div><b>' + esc(g.title) + '</b>' + (meta ? '<small>' + meta + '</small>' : '') + '</div><span class="d">' + (g.end > g.start ? r0(g.end - g.start) + ' m' : '') + '</span></li>';
    }).join('') + '</ol></section>';
    R.legs = legs;
    h += whenChart(R, i);
    h += '<section class="card ptcard"><h2>The same walk for each person</h2><table class="ptable"><thead><tr><th>Person</th><th>Best route</th><th>Time</th><th>Strain</th></tr></thead><tbody>' + R.all.map(function (q) {
      return '<tr class="' + (q.key === st.age ? 'me' : '') + '"><td><i style="--c:' + q.color + '"></i>' + esc(q.name) + '</td><td>' + (R.demo ? 'Own route' : esc(rname(q.idx))) + '</td><td>' + r0(q.time) + ' min</td><td><b class="lvl ' + q.strain.label + '">' + q.strain.label + '</b></td></tr>';
    }).join('') + '</tbody></table><p class="note">Same trip, same time, same heat sensitivity. Only how each person gets around changes: pace, steps and rest places.</p></section>';
    h += '<section class="card why"><h2>Why this route</h2><ul>' + c.reasons.concat(needReasons(R, i)).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="note" id="quality">' + qualityText(R) + '</p></section>';
    $('res-routes').innerHTML = routesHtml; $('res-details').innerHTML = h;
    var sb = $('sumbar'); sb.hidden = false;
    sb.innerHTML = '<div class="s"><small>' + esc(rname(i)) + '</small><b>' + r0(inf.time) + '<em>min</em></b></div><div class="s"><small>In shade</small><b>' + (deg ? '?' : r0(100 * p.shadeFrac) + '<em>%</em>') + '</b></div><div class="s"><small>Heat strain</small><b class="lvl ' + (deg ? '' : s.label) + '">' + (deg ? 'unknown' : s.label) + '</b></div><div class="s"><small>' + esc(wxLabel()) + '</small><b>' + r0(R.env.temp) + '<em>&deg;C, feels ' + r0(R.env.hi) + '&deg;</em></b></div>';
    bindResults();
  }
  function stepNote() {
    if (!needsStepFree() || st.res.demo) { return ''; }
    var o = st.orsState;
    if (o === 'ok') { return '<div class="alert ok-note">Step-free routes from openrouteservice. They use OpenStreetMap kerb and step data, which is thin in Abu Dhabi, so check the route before you go.</div>'; }
    var why = o === 'nokey' ? 'No openrouteservice key is set, so these routes are not checked for steps.' : (o === 'none' ? 'openrouteservice found no wheelchair route here, so these routes are not checked for steps.' : 'The wheelchair routing service did not answer (' + esc(st.orsErr || '') + '), so these routes are not checked for steps.');
    return '<div class="alert warn-note"><b>Not checked for steps.</b> ' + why + ' Try the demo district to see step-free routing.</div>';
  }
  function needReasons(R, i) {
    var r = R.routes[i], out = [], n = st.needs;
    if (n.restOften) { out.push('You asked for rest places about every ' + (n.restGap || 200) + ' m. The longest gap on this route is ' + r0(r.prof.maxGapM) + ' m.'); }
    if ((n.calm || n.vision) && r.prof.turns !== undefined) { out.push('This route has ' + r.prof.turns + ' turn' + (r.prof.turns === 1 ? '' : 's') + '. Routes with fewer turns are preferred for you.'); }
    if (r.stepFree === true) { out.push('This route is marked step-free.'); }
    return out;
  }
  function qualityText(R) {
    if (R.demo) { return 'Demo district: the buildings, trees and rest places are invented. Only the sun position and heat index are real.'; }
    var f = st.data.feats, nb = f.buildings.length, pct = nb ? r0(100 * f.withHeight / nb) : 0;
    return 'Map data near this walk: ' + nb + ' buildings (' + pct + '% have a height in OpenStreetMap; the rest are assumed 12 m), ' + f.trees.length + ' trees, ' + f.refuges.length + ' places to rest or cool down. Missing map data means missing shade or rest places, so treat results as an estimate. OpenStreetMap rarely records steps, so live routes cannot promise step-free.';
  }
  function bindResults() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-route]'), function (b) { b.onclick = function () { st.sel = +b.getAttribute('data-route'); st.focus = null; renderResults(); drawMap(); }; });
    if ($('btn-retry')) { $('btn-retry').onclick = function () { delete st.mem[tripKey()]; plan(); }; }
    $('btn-step').onclick = function () { openStep(0); };
    $('btn-say').onclick = function () { var R = st.res, c = R.cmp; say(document.querySelector('.hero-res .big').textContent + '. ' + document.querySelector('.hero-res p').textContent + ' ' + W.PROMPTS[c.level].en); };
    Array.prototype.forEach.call(document.querySelectorAll('.nexttab'), function (b) { b.onclick = function () { showTab(b.getAttribute('data-tab')); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (b) { b.onclick = function () { st.lang = b.getAttribute('data-lang'); renderResults(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('#steps li'), function (li) { li.onclick = function () { focusLeg(+li.getAttribute('data-leg'), li); }; });
  }
  function focusLeg(k, li) {
    var R = st.res, g = R.legs[k], r = R.routes[st.sel]; if (!g) { return; }
    Array.prototype.forEach.call(document.querySelectorAll('#steps li'), function (x) { x.classList.toggle('on', x === li); });
    if (G.focus) { G.focus.clearLayers(); }
    if (g.kind === 'rest') { map.setView(R.pj.inv(g.x, g.y), Math.max(map.getZoom(), 18), { animate: !st.a11y.motion }); return; }
    var pts = [], a = g.start, b = Math.max(g.end, g.start + 1);
    r.prof.samples.forEach(function (q) { if (q.at >= a - q.len / 2 && q.at <= b + q.len / 2) { pts.push(R.pj.inv(q.x, q.y)); } });
    if (pts.length < 2) { var m = R.pj.inv(r.pts[Math.min(r.pts.length - 1, 0)][0], r.pts[0][1]); map.setView(pts[0] || m, Math.max(map.getZoom(), 17)); return; }
    L.polyline(pts, { color: '#2563eb', weight: 10, opacity: 0.9, lineCap: 'round' }).addTo(G.focus);
    map.fitBounds(L.latLngBounds(pts), { padding: [80, 80], maxZoom: 18, animate: !st.a11y.motion });
  }

  // ------------------------------------------------------------------ map
  function initMap() {
    map = L.map('map', { zoomControl: false, attributionControl: true }).setView([24.4756, 54.3320], 15);
    L.control.zoom({ position: window.innerWidth <= 860 ? 'topright' : 'bottomright' }).addTo(map);
    setTiles();
    canvasR = L.canvas({ padding: 0.4 });
    ['shadow', 'trees', 'alt', 'sel', 'focus', 'rest', 'pins'].forEach(function (k) { G[k] = L.layerGroup().addTo(map); });
    map.on('click', function (e) { onMapClick(e.latlng); });
    window.addEventListener('resize', function () { map.invalidateSize(); });
  }
  var tileLayer = null;
  function setTiles() {
    if (!map) { return; }
    if (tileLayer) { map.removeLayer(tileLayer); }
    var key = keyOf('MAPTILER_KEY'), hc = st.a11y.contrast;
    if (key) {
      tileLayer = L.tileLayer('https://api.maptiler.com/maps/' + (hc ? 'toner-v2' : 'streets-v2') + '/256/{z}/{x}/{y}.png?key=' + encodeURIComponent(key), { maxZoom: 19, attribution: '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap contributors</a>' });
      tileLayer.on('tileerror', function () { if (!setTiles.warned) { setTiles.warned = 1; toast('The MapTiler key did not work, so the free map is shown. Check the key and its allowed websites.', { err: true, ms: 9000 }); try { localStorage.removeItem('safeeta-key-MAPTILER_KEY'); } catch (e) { /* none */ } CFG.MAPTILER_KEY = ''; setTiles(); } });
    } else {
      tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' });
    }
    tileLayer.addTo(map); tileLayer.bringToBack();
    $('mt-logo').hidden = !key; document.body.classList.toggle('mt', !!key);
  }
  function icon(html, size) { return L.divIcon({ className: '', html: html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }); }
  function drawPins() {
    G.pins.clearLayers();
    [['from', 'pinA', 'A'], ['to', 'pinB', 'B']].forEach(function (x) {
      var pl = st[x[0]]; if (!pl) { return; }
      var ll = (st.mode === 'demo' && pl.node !== undefined && st.res && st.res.pj) ? st.res.pj.inv(W.district().nodes[pl.node].x, W.district().nodes[pl.node].y) : [pl.lat, pl.lon];
      var m = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="' + x[1] + '"><span>' + x[2] + '</span></div>', iconSize: [30, 30], iconAnchor: [15, 30] }), draggable: st.mode !== 'demo', zIndexOffset: 1000, title: x[0] === 'from' ? 'Start (drag to move)' : 'Destination (drag to move)' }).addTo(G.pins);
      m.on('dragend', function () { var p = m.getLatLng(); setPlace(x[0], { lat: p.lat, lon: p.lng, name: 'Dropped pin' }); });
    });
  }
  function shadeRuns(R, r) {
    var runs = [], cur = null;
    r.prof.samples.forEach(function (q) { var sh = q.s >= 0.5, ll = R.pj.inv(q.x, q.y); if (!cur || cur.sh !== sh) { if (cur) { cur.pts.push(ll); } cur = { sh: sh, pts: [ll] }; runs.push(cur); } else { cur.pts.push(ll); } });
    if (runs.length) { runs[0].pts.unshift(R.pj.inv(r.pts[0][0], r.pts[0][1])); var lp = r.pts[r.pts.length - 1]; runs[runs.length - 1].pts.push(R.pj.inv(lp[0], lp[1])); }
    return runs;
  }
  function drawMap() {
    if (!map) { return; }
    drawPins(); ['shadow', 'trees', 'alt', 'sel', 'focus', 'rest'].forEach(function (k) { G[k].clearLayers(); });
    var R = st.res; if (!R || st.sel === null) { return; }
    var sel = R.routes[st.sel], bounds = L.latLngBounds([]), inv = R.pj.inv;
    R.routes.forEach(function (r, i) {
      var ll = r.pts.map(function (q) { return inv(q[0], q[1]); }); ll.forEach(function (q) { bounds.extend(q); });
      if (i === st.sel) { return; }
      if (!st.layers.alt && i !== R.pk.shortIdx) { return; }
      var short = i === R.pk.shortIdx;
      L.polyline(ll, { color: '#fff', weight: 8, opacity: 0.9 }).addTo(G.alt);
      var ln = L.polyline(ll, short ? { color: '#1f2937', weight: 3.5, dashArray: '8 7' } : { color: '#94a3b8', weight: 4, opacity: 0.85 }).addTo(G.alt);
      ln.bindTooltip(rname(i) + ': ' + r0(R.pk.info[i].time) + ' min, ' + r0(100 * r.prof.shadeFrac) + '% shade', { sticky: true });
      var hit = L.polyline(ll, { color: '#000', weight: 18, opacity: 0 }).addTo(G.alt); hit.on('click', function (e) { L.DomEvent.stopPropagation(e); st.sel = i; renderResults(); drawMap(); });
    });
    var all = sel.pts.map(function (q) { return inv(q[0], q[1]); });
    L.polyline(all, { color: '#fff', weight: 13, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(G.sel);
    shadeRuns(R, sel).forEach(function (run) { L.polyline(run.pts, { color: run.sh ? '#0b7a75' : '#f0a500', weight: 7, lineCap: 'butt', lineJoin: 'round' }).addTo(G.sel); });
    // shadows
    if (st.layers.shadow) {
      var bb = bounds.pad(0.08), n = 0, sc = R.scene, sun = R.sun;
      for (var k = 0; k < sc.bld.length && n < 2500; k++) {
        var b = sc.bld[k], c0 = inv(b.p[0][0], b.p[0][1]); if (!bb.contains(c0)) { continue; }
        var poly = W.shadowPoly(b, sun); if (poly.length < 3) { continue; } n++;
        L.polygon(poly.map(function (q) { return inv(q[0], q[1]); }), { renderer: canvasR, stroke: false, fillColor: '#1e3a5f', fillOpacity: 0.24, interactive: false }).addTo(G.shadow);
        if (R.demo) { L.polygon(b.p.map(function (q) { return inv(q[0], q[1]); }), { renderer: canvasR, color: '#64748b', weight: 1, fillColor: '#cbd5e1', fillOpacity: 0.85, interactive: false }).addTo(G.shadow); }
      }
    }
    // trees
    if (st.layers.trees) {
      var trees = R.demo ? R.d.trees.map(function (q) { return inv(q[0], q[1]); }) : st.data.feats.trees, bb2 = bounds.pad(0.08), m = 0;
      trees.forEach(function (q) { if (m < 1800 && bb2.contains(q)) { m++; L.circleMarker(q, { renderer: canvasR, radius: 3, stroke: false, fillColor: '#3f9b5a', fillOpacity: 0.85, interactive: false }).addTo(G.trees); } });
    }
    // rest places
    if (st.layers.rest) {
      var onRoute = {}; sel.prof.stops.forEach(function (s) { onRoute[s.x.toFixed(0) + ',' + s.y.toFixed(0)] = s; });
      sel.prof.stops.forEach(function (s) {
        var ty = TYPES[s.type] || TYPES.cool;
        L.marker(inv(s.x, s.y), { icon: icon('<div class="mk ' + ty[0] + '">' + ty[0] + '</div>', 26), zIndexOffset: 500 }).bindTooltip(ty[1] + ', about ' + r0(s.at) + ' m along the walk').addTo(G.rest);
      });
    }
    if (R.demo) {
      R.d.edges.forEach(function (e) { if (!e.steps) { return; } var a = R.d.nodes[e.a], b2 = R.d.nodes[e.b]; L.marker(inv((a.x + b2.x) / 2, (a.y + b2.y) / 2), { icon: icon('<div class="mk S">S</div>', 26) }).bindTooltip('Stepped crossing: reduced-mobility routes avoid it').addTo(G.rest); });
    }
    if (st.fit) { st.fit = false; map.fitBounds(bounds, { paddingTopLeft: [40, 70], paddingBottomRight: [40, 120], maxZoom: 18, animate: !st.a11y.motion }); }
  }
  function onMapClick(ll) {
    var which = st.picking || (!st.from ? 'from' : (!st.to ? 'to' : null));
    if (!which) { return; }
    if (st.mode === 'demo') { toast('The demo district has fixed places. Use the search boxes.'); return; }
    setPicking(null); setPlace(which, { lat: ll.lat, lon: ll.lng, name: 'Dropped pin' });
  }
  function setPicking(w) {
    st.picking = w; document.body.classList.toggle('picking', !!w);
    Array.prototype.forEach.call(document.querySelectorAll('.pin'), function (b) { b.classList.toggle('on', b.getAttribute('data-pick') === w); });
    var h = $('pick-hint'); h.hidden = !w; h.textContent = w ? 'Click the map to set the ' + (w === 'from' ? 'start' : 'destination') + '.' : '';
  }

  // ------------------------------------------------------------------ places and search
  function setPlace(which, it) {
    st[which] = { lat: it.lat, lon: it.lon, name: it.name, node: it.node }; $('in-' + which).value = it.name;
    if (which === 'from' && !st.to && st.mode === 'live') { map.setView([it.lat, it.lon], Math.max(map.getZoom(), 15)); }
    plan(); if (!st.from || !st.to) { drawPins(); }
  }
  function localSuggest(q) {
    q = (q || '').toLowerCase().trim();
    if (st.mode === 'demo') { return W.district().nodes.map(function (n, k) { var ll = W.projector(W.DIST.lat, W.DIST.lon).inv(n.x, n.y); return { name: n.name, lat: ll[0], lon: ll[1], node: k, src: 'Demo' }; }).filter(function (x) { return !q || x.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 12); }
    return LANDMARKS.filter(function (x) { return !q || x.name.toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
  }
  function remoteSuggest(q) {
    var local = localSuggest(q);
    if (st.mode === 'demo' || q.trim().length < 3) { return Promise.resolve(local); }
    return fetchJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=ae&viewbox=54.2,24.6,54.7,24.2&bounded=1&q=' + encodeURIComponent(q), {}, 7000).then(function (j) {
      return local.concat(j.map(function (x) { return { name: String(x.display_name).split(', United Arab Emirates')[0], lat: +x.lat, lon: +x.lon, src: 'Map' }; })).slice(0, 8);
    }, function () { return local; });
  }
  function bindSearch(which) {
    var inp = $('in-' + which), ul = $('ls-' + which), items = [], act = -1, t;
    function show(list) { items = list; act = -1; ul.innerHTML = list.map(function (it, k) { return '<li role="option" data-i="' + k + '">' + esc(it.name) + (it.src ? '<small>' + it.src + '</small>' : '') + '</li>'; }).join(''); ul.hidden = !list.length; inp.setAttribute('aria-expanded', String(!!list.length)); }
    function choose(it) { if (!it) { return; } ul.hidden = true; setPlace(which, it); inp.blur(); }
    inp.addEventListener('input', function () { clearTimeout(t); var v = inp.value; show(localSuggest(v)); t = setTimeout(function () { remoteSuggest(v).then(function (l) { if (inp.value === v && document.activeElement === inp) { show(l); } }); }, 300); });
    inp.addEventListener('focus', function () { inp.select(); show(localSuggest(inp.value === (st[which] || {}).name ? '' : inp.value)); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, Math.min(items.length - 1, act + (e.key === 'ArrowDown' ? 1 : -1))); Array.prototype.forEach.call(ul.children, function (li, k) { li.setAttribute('aria-selected', String(k === act)); }); }
      else if (e.key === 'Enter') { e.preventDefault(); choose(items[act >= 0 ? act : 0]); }
      else if (e.key === 'Escape') { ul.hidden = true; }
    });
    ul.addEventListener('mousedown', function (e) { var li = e.target.closest('li'); if (li) { e.preventDefault(); choose(items[+li.getAttribute('data-i')]); } });
    inp.addEventListener('blur', function () { setTimeout(function () { ul.hidden = true; }, 150); });
  }
  function findLandmark(name) { return LANDMARKS.filter(function (x) { return x.name === name; })[0]; }

  // ------------------------------------------------------------------ controls
  function syncControls() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-age]'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-age') === st.age)); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sens]'), function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-sens') === st.sens)); });
    $('wx-month').setAttribute('aria-pressed', String(st.wx === 'month')); $('wx-live').setAttribute('aria-pressed', String(st.wx === 'live'));
    $('sel-month').value = st.month; $('sel-month').style.display = st.wx === 'live' ? 'none' : '';
    $('rng-hour').value = st.hour; $('out-hour').textContent = S.fmtTime(st.hour); $('rng-accept').value = st.accept; $('out-accept').textContent = st.accept + ' min';
    Array.prototype.forEach.call(document.querySelectorAll('.ex-b'), function (b, k) { b.classList.toggle('on', k === st.ex); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-need]'), function (b) { var k = b.getAttribute('data-need'), on = k === 'vision1' ? st.needs.vision === 1 : (k === 'vision2' ? st.needs.vision === 2 : !!st.needs[k]); b.setAttribute('aria-pressed', String(on)); });
    $('needsum').textContent = needSummary();
    saveProfile();
  }
  function recompute() { st.ex = -1; syncControls(); if (st.res || st.data || st.mode === 'demo') { compute(); } }
  function startExample(k, keepProfile) {
    var e = EXAMPLES[k]; st.ex = keepProfile ? -1 : k; if (!keepProfile) { st.age = e.age; st.sens = e.sens; } st.month = e.month; st.hour = e.hour; st.wx = 'month'; st.wxData = null; st.sel = null;
    if (!keepProfile) { st.needs = Object.assign({ vision: 0, hearing: false, calm: false, restOften: false, restGap: 0 }, e.needs || {}); applyNeedsToDisplay(); }
    setPicking(null);
    if (e.demo) {
      setMode('demo'); var d = W.district(), pj = W.projector(W.DIST.lat, W.DIST.lon), a = d.id['0,0'], b = d.id['5,4'];
      [['from', a], ['to', b]].forEach(function (x) { var n = d.nodes[x[1]], ll = pj.inv(n.x, n.y); st[x[0]] = { lat: ll[0], lon: ll[1], name: n.name, node: x[1] }; $('in-' + x[0]).value = n.name; });
    } else {
      setMode('live'); var f = findLandmark(e.from), t = findLandmark(e.to);
      st.from = { lat: f.lat, lon: f.lon, name: f.name }; st.to = { lat: t.lat, lon: t.lon, name: t.name }; $('in-from').value = f.name; $('in-to').value = t.name;
    }
    if (!keepProfile) { st.ex = k; } syncControls(); plan();
  }
  function saveOffline() {
    var trips = [['Marina Mall', 'Corniche, Abu Dhabi'], ['Khalidiyah Mall', 'Al Wahda Mall']], msg = $('offline-msg'), b = $('btn-offline'), ok = 0, k = 0;
    b.disabled = true;
    function next() {
      if (k >= trips.length) { b.disabled = false; msg.textContent = ok + ' of ' + trips.length + ' walks saved in this browser.'; return; }
      var f = findLandmark(trips[k][0]), t = findLandmark(trips[k][1]); msg.textContent = 'Saving walk ' + (k + 1) + ' of ' + trips.length + '...'; k++;
      liveData(f, t).then(function (raw) { if (!raw.degraded) { var key = [f.lat, f.lon, t.lat, t.lon].map(function (x) { return x.toFixed(4); }).join(','); st.mem[key] = raw; cachePut(key, raw); ok++; } }).catch(function () { /* skip */ }).then(next);
    }
    next();
  }
  function bindControls() {
    var mo = $('sel-month'); Object.keys(MONTH_IDX).forEach(function (m) { var o = document.createElement('option'); o.value = m; o.textContent = S.MONTH_NAMES[m]; mo.appendChild(o); });
    $('btn-offline').onclick = saveOffline;
    $('examples').innerHTML = EXAMPLES.map(function (e, k) { return '<button type="button" class="ex-b" data-ex="' + k + '"><b>' + esc(e.t) + '</b><span>' + esc(e.s) + '</span></button>'; }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-ex]'), function (b) { b.onclick = function () { startExample(+b.getAttribute('data-ex')); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-age]'), function (b) { b.onclick = function () { var was = MOBILE[st.age]; st.age = b.getAttribute('data-age'); st.sel = null; if (!!MOBILE[st.age] !== !!was && st.mode === 'live') { st.ex = -1; syncControls(); plan(); } else { recompute(); } }; });
    radioKeys(document.querySelector('.people'), '[data-age]');
    Array.prototype.forEach.call(document.querySelectorAll('[data-need]'), function (b) { b.onclick = function () {
      var k = b.getAttribute('data-need'), n = st.needs;
      if (k === 'vision1') { n.vision = n.vision === 1 ? 0 : 1; } else if (k === 'vision2') { n.vision = n.vision === 2 ? 0 : 2; } else { n[k] = !n[k]; }
      applyNeedsToDisplay(); recompute();
    }; });
    $('btn-health').onclick = function () { openDlg('dlg-health', $('btn-health')); };
    Array.prototype.forEach.call(document.querySelectorAll('[data-sens]'), function (b) { b.onclick = function () { st.sens = +b.getAttribute('data-sens'); recompute(); }; });
    mo.onchange = function () { st.month = mo.value; recompute(); };
    $('rng-hour').oninput = function () { st.hour = +this.value; recompute(); };
    $('rng-accept').oninput = function () { st.accept = +this.value; recompute(); };
    $('wx-month').onclick = function () { st.wx = 'month'; recompute(); };
    $('wx-live').onclick = function () { st.wx = 'live'; st.ex = -1; syncControls(); if (st.from && st.to && st.mode === 'live') { weather(st.to.lat, st.to.lon).then(function (w) { st.wxData = w; compute(); }, function () { st.wx = 'month'; syncControls(); toast('Live weather could not be reached. Using a typical month.'); }); } else { compute(); } };
    $('btn-swap').onclick = function () { var a = st.from; st.from = st.to; st.to = a; $('in-from').value = st.from ? st.from.name : ''; $('in-to').value = st.to ? st.to.name : ''; plan(); };
    Array.prototype.forEach.call(document.querySelectorAll('.pin'), function (b) { b.onclick = function () { var w = b.getAttribute('data-pick'); if (st.mode === 'demo') { toast('The demo district has fixed places. Use the search boxes.'); return; } setPicking(st.picking === w ? null : w); if (window.innerWidth <= 860) { $('side').classList.add('low'); } }; });
    Array.prototype.forEach.call(document.querySelectorAll('.tog'), function (b) { b.onclick = function () { var k = b.getAttribute('data-layer'); st.layers[k] = st.layers[k] ? 0 : 1; b.setAttribute('aria-pressed', String(!!st.layers[k])); drawMap(); }; });
    $('grab').onclick = function () { $('side').classList.toggle('low'); setTimeout(function () { map.invalidateSize(); }, 300); };
    bindSearch('from'); bindSearch('to');
    Array.prototype.forEach.call(document.querySelectorAll('.tabs [data-tab]'), function (b) { b.onclick = function () { showTab(b.getAttribute('data-tab')); }; });
    radioKeys(document.querySelector('.tabs'), '[data-tab]', true);
  }

  // ------------------------------------------------------------------ needs, accessibility, voice
  var AGE_WORDS = { adult: 'walks easily', older: 'walks slowly', walker: 'uses a cane or walker', wheelchair: 'uses a wheelchair', child: 'a child' };
  function needSummary() {
    var n = st.needs, w = [AGE_WORDS[st.age] || st.age, ['heat affects normally', 'heat affects more', 'heat affects a lot'][st.sens]];
    if (n.vision === 1) { w.push('low vision'); } if (n.vision === 2) { w.push('blind'); }
    if (n.hearing) { w.push('deaf or hard of hearing'); } if (n.calm) { w.push('simple, calm route'); }
    if (n.restOften) { w.push('rests about every ' + (n.restGap || 200) + ' m'); }
    if (MOBILE[st.age]) { w.push('step-free'); }
    return 'Planning for: ' + w.join(', ') + '.';
  }
  function saveProfile() { try { sessionStorage.setItem('safeeta-profile', JSON.stringify({ age: st.age, sens: st.sens, needs: st.needs })); } catch (e) { /* none */ } }
  function loadProfile() {
    try { var p = JSON.parse(sessionStorage.getItem('safeeta-profile') || 'null'); if (p && p.age) { st.age = p.age === 'mobility' ? 'walker' : p.age; st.sens = p.sens; st.needs = Object.assign(st.needs, p.needs || {}); return true; } } catch (e) { /* none */ }
    return false;
  }
  var A11Y_KEYS = ['text', 'contrast', 'font', 'motion', 'simple', 'voice', 'alerts'];
  st.auto = {};
  function wantFromNeeds() {
    var n = st.needs, w = {};
    if (n.vision >= 1) { w.text = n.vision === 2 ? 2 : 1; w.contrast = true; w.font = true; w.voice = true; }
    if (n.hearing) { w.alerts = true; }
    if (n.calm) { w.simple = true; w.motion = true; }
    return w;
  }
  function applyNeedsToDisplay() {
    var w = wantFromNeeds();
    A11Y_KEYS.forEach(function (k) {
      var cur = st.a11y[k], want = w[k];
      if (want && (k === 'text' ? cur < want : !cur)) { st.a11y[k] = want; st.auto[k] = true; }
      else if (!want && st.auto[k]) { st.a11y[k] = k === 'text' ? 0 : false; delete st.auto[k]; }
    });
    applyA11y(); syncControls();
  }
  function loadA11y() {
    try { var a = JSON.parse(localStorage.getItem('safeeta-a11y') || 'null'); if (a) { Object.assign(st.a11y, a); } } catch (e) { /* none */ }
    if (!localStorage.getItem('safeeta-a11y')) {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { st.a11y.motion = true; }
      if (window.matchMedia && matchMedia('(prefers-contrast: more)').matches) { st.a11y.contrast = true; }
    }
    applyA11y();
  }
  function applyA11y() {
    var a = st.a11y, b = document.body;
    b.classList.toggle('t1', a.text === 1); b.classList.toggle('t2', a.text === 2);
    b.classList.toggle('hc', !!a.contrast); b.classList.toggle('rf', !!a.font); b.classList.toggle('rm', !!a.motion); b.classList.toggle('simple', !!a.simple);
    Array.prototype.forEach.call(document.querySelectorAll('[data-text]'), function (x) { x.setAttribute('aria-pressed', String(+x.getAttribute('data-text') === a.text)); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-a11y]'), function (x) { x.checked = !!a[x.getAttribute('data-a11y')]; });
    if (map) {
      map.options.zoomAnimation = !a.motion; map.options.fadeAnimation = !a.motion; map.options.markerZoomAnimation = !a.motion;
      if (applyA11y.hc !== !!a.contrast) { applyA11y.hc = !!a.contrast; setTiles(); }
      setTimeout(function () { map.invalidateSize(); }, 60);
    }
    try { localStorage.setItem('safeeta-a11y', JSON.stringify(a)); } catch (e) { /* none */ }
  }
  var VOICE_LANG = { en: 'en-GB', ar: 'ar-AE', ur: 'ur-PK', hi: 'hi-IN' };
  function say(text, lang) {
    if (!('speechSynthesis' in window) || !text) { return false; }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text), want = VOICE_LANG[lang || 'en'], vs = speechSynthesis.getVoices();
      u.lang = want; u.rate = st.needs.calm ? 0.85 : 0.95;
      var v = vs.filter(function (x) { return x.lang === want; })[0] || vs.filter(function (x) { return x.lang.slice(0, 2) === want.slice(0, 2); })[0]; if (v) { u.voice = v; }
      speechSynthesis.speak(u); return true;
    } catch (e) { return false; }
  }
  function buzz(p) { try { if (navigator.vibrate) { navigator.vibrate(p); } } catch (e) { /* none */ } }

  // dialogs: focus moves in, Tab stays in, Escape closes, focus goes back
  var openD = null, opener = null;
  function focusables(el) { return Array.prototype.filter.call(el.querySelectorAll('button,[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])'), function (x) { return !x.disabled && x.offsetParent !== null; }); }
  function openDlg(id, from) {
    if (openD) { closeDlg(); }
    var d = $(id); openD = d; opener = from || document.activeElement; d.hidden = false;
    if (!d.classList.contains('step-dlg')) { $('dlg-back').hidden = false; }
    var f = focusables(d); (f[1] || f[0] || d).focus();
  }
  function closeDlg() {
    if (!openD) { return; }
    var d = openD; d.hidden = true; $('dlg-back').hidden = true; openD = null;
    if (d.id === 'dlg-step' && 'speechSynthesis' in window) { speechSynthesis.cancel(); }
    if (opener && opener.focus) { opener.focus(); }
  }
  document.addEventListener('keydown', function (e) {
    if (!openD) { return; }
    if (e.key === 'Escape') { e.preventDefault(); closeDlg(); return; }
    if (e.key === 'Tab') { var f = focusables(openD); if (!f.length) { return; } var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    if (openD.id === 'dlg-step' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openStep(st.step + (e.key === 'ArrowRight' ? 1 : -1)); }
  });
  // arrow keys inside radio groups and the tab bar
  function radioKeys(box, sel, tabs) {
    if (!box) { return; }
    box.addEventListener('keydown', function (e) {
      if (['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].indexOf(e.key) < 0) { return; }
      var items = Array.prototype.slice.call(box.querySelectorAll(sel)), k = items.indexOf(document.activeElement); if (k < 0) { return; }
      e.preventDefault(); var n = items[(k + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]; n.focus(); n.click();
    });
    if (tabs) { Array.prototype.forEach.call(box.querySelectorAll(sel), function (b) { b.setAttribute('aria-controls', 'tab-' + b.getAttribute('data-tab')); }); }
  }
  function bindA11y() {
    $('btn-a11y').onclick = function () { openDlg('dlg-a11y', $('btn-a11y')); };
    $('dlg-back').onclick = closeDlg;
    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) { b.onclick = closeDlg; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-text]'), function (b) { b.onclick = function () { st.a11y.text = +b.getAttribute('data-text'); delete st.auto.text; applyA11y(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-a11y]'), function (c) { c.onchange = function () { var k = c.getAttribute('data-a11y'); st.a11y[k] = c.checked; delete st.auto[k]; applyA11y(); if (k === 'voice' && c.checked) { say('Read aloud is on.'); } if (k === 'simple' && st.res) { renderResults(); } }; });
    $('btn-voicetest').onclick = function () { if (!say('This is how directions will sound. Turn left onto the Corniche, mostly in shade.')) { toast('This browser cannot speak. Try Chrome, Edge or Safari.', { err: true }); } };
    $('btn-a11y-reset').onclick = function () { st.a11y = { text: 0, contrast: false, font: false, motion: false, simple: false, voice: false, alerts: false }; st.auto = {}; applyA11y(); };
    $('key-mt').value = keyOf('MAPTILER_KEY'); $('key-ors').value = keyOf('ORS_KEY');
    $('btn-keys').onclick = function () {
      try { [['MAPTILER_KEY', 'key-mt'], ['ORS_KEY', 'key-ors']].forEach(function (x) { var v = $(x[1]).value.trim(); if (v) { localStorage.setItem('safeeta-key-' + x[0], v); } else { localStorage.removeItem('safeeta-key-' + x[0]); } }); } catch (e) { /* none */ }
      setTiles.warned = 0; setTiles(); $('keys-msg').textContent = 'Saved in this browser.'; if (needsStepFree()) { plan(); }
    };
  }

  // ------------------------------------------------------------------ health document (demo, read on this device)
  var lastFound = null;
  function bindHealth() {
    var inp = $('health-file'), drop = $('drop');
    inp.onchange = function () { if (inp.files && inp.files[0]) { readDoc(inp.files[0]); } };
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) { readDoc(f); } });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (b) { b.onclick = function () {
      var url = b.getAttribute('data-sample'); $('health-out').innerHTML = '<p class="note">Opening the sample...</p>';
      fetch(url).then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.blob(); }).then(function (bl) { readDoc(new File([bl], url.split('/').pop(), { type: 'application/pdf' })); }, function (e) { $('health-out').innerHTML = '<p class="err-t">Could not open the sample (' + esc(e.message) + ').</p>'; });
    }; });
  }
  function readDoc(file) {
    var out = $('health-out'); out.innerHTML = '<p class="note">Reading ' + esc(file.name) + ' on this device...</p>';
    window.SafeHealth.fileText(file).then(function (text) {
      var r = window.SafeHealth.read(text); text = null; lastFound = r.found;
      $('health-file').value = '';
      if (!r.found.length) { out.innerHTML = '<div class="hres"><b>Nothing to fill in.</b><p class="note">No walking needs were found in ' + esc(file.name) + '. You can still choose them yourself in the planner.</p></div>'; return; }
      out.innerHTML = '<div class="hres"><h3>Found in ' + esc(file.name) + '</h3><p class="note">Untick anything that is wrong. The words each one is based on are shown.</p><ul class="hfound">' + r.found.map(function (f, k) {
        return '<li><label><input type="checkbox" checked data-hf="' + k + '"><span><b>' + esc(f.label) + '</b><small>Based on: \u201C' + esc(f.quote) + '\u201D</small></span></label></li>';
      }).join('') + '</ul><div class="row"><button type="button" class="btn" id="btn-happly">Use these settings</button><button type="button" class="btn ghost" id="btn-hcancel">Discard</button></div></div>';
      $('btn-happly').onclick = function () { var sel = []; Array.prototype.forEach.call(document.querySelectorAll('[data-hf]'), function (c) { if (c.checked) { sel.push(lastFound[+c.getAttribute('data-hf')]); } }); applyHealth(sel); };
      $('btn-hcancel').onclick = function () { lastFound = null; out.innerHTML = '<p class="note">Discarded. Nothing was kept.</p>'; };
      var f0 = out.querySelector('input'); if (f0) { f0.focus(); }
    }, function (e) { out.innerHTML = '<p class="err-t">' + esc(e.message) + '</p>'; });
  }
  function applyHealth(found) {
    var m = {}, rank = { adult: 0, child: 0, older: 1, walker: 2, wheelchair: 3 };
    (found || []).forEach(function (o) { Object.keys(o.set).forEach(function (k) { var v = o.set[k]; if (k === 'age') { if (m.age === undefined || rank[v] > rank[m.age]) { m.age = v; } } else if (typeof v === 'number') { m[k] = Math.max(m[k] || 0, v); } else { m[k] = m[k] || v; } }); });
    var wasMob = !!MOBILE[st.age];
    st.age = m.age || 'adult'; st.sens = m.sens || 0;   // a document describes one person: it replaces the profile
    st.needs = { vision: m.vision || 0, hearing: !!m.hearing, calm: !!m.calm, restOften: !!m.restOften, restGap: m.restGap || 0 };
    if (m.motion) { st.a11y.motion = true; }
    lastFound = null; $('health-out').innerHTML = '';
    st.ex = -1; applyNeedsToDisplay(); closeDlg(); showTab('plan');
    toast('Filled in from the document. The document itself was not kept.', { ms: 7000 });
    if (!!MOBILE[st.age] !== wasMob && st.mode === 'live') { plan(); } else { recompute(); }
  }

  // ------------------------------------------------------------------ step by step
  function bindStep() {
    $('step-prev').onclick = function () { openStep(st.step - 1); };
    $('step-next').onclick = function () { openStep(st.step + 1); };
    $('step-say').onclick = function () { say(stepText(st.res.legs[st.step])); };
  }
  function stepText(g) {
    if (!g) { return ''; }
    if (g.kind === 'rest') { return g.title + ', about ' + r0(g.start) + ' metres along the walk. Stop here if you need to.'; }
    var d = g.end > g.start ? ' Walk about ' + r0(g.end - g.start) + ' metres' + (g.shade >= 0.5 ? ', mostly in shade.' : ', mostly in the sun. Keep to the shaded side if you can.') : '';
    return g.title + '.' + d;
  }
  function openStep(k) {
    var R = st.res; if (!R || !R.legs || !R.legs.length) { return; }
    k = Math.max(0, Math.min(R.legs.length - 1, k)); st.step = k;
    var g = R.legs[k], n = R.legs.length, cls = g.kind === 'rest' ? 'rs' : (g.shade < 0.5 ? 'su' : '');
    $('step-n').textContent = 'Step ' + (k + 1) + ' of ' + n;
    $('step-card').innerHTML = '<span class="ic ' + cls + '" aria-hidden="true">' + esc(g.ic) + '</span><b>' + esc(g.title) + '</b>' +
      (g.end > g.start ? '<span class="dist">' + r0(g.end - g.start) + ' m</span><span class="shade ' + cls + '">' + (g.shade >= 0.5 ? 'Mostly in shade' : 'Mostly in the sun: keep to the shaded side') + '</span>' : (g.kind === 'rest' ? '<span class="shade rs">About ' + r0(g.start) + ' m along the walk</span>' : ''));
    $('step-prev').disabled = k === 0; $('step-next').disabled = k === n - 1; $('step-next').textContent = k === n - 1 ? 'You have arrived' : 'Next step';
    if (!openD || openD.id !== 'dlg-step') { openDlg('dlg-step', $('btn-step')); }
    var li = document.querySelector('#steps li[data-leg="' + k + '"]'); focusLeg(k, li);
    if (st.a11y.voice) { say(stepText(g)); }
    if (st.a11y.alerts) { buzz(g.shade < 0.5 ? [200, 100, 200] : [150]); var c = $('step-card'); c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); }
  }

  // ------------------------------------------------------------------ pages: evidence and method
  function pageFromHash() { var h = (location.hash || '#plan').slice(1); return ['plan', 'evidence', 'about'].indexOf(h) >= 0 ? h : 'plan'; }
  function showPage() {
    var p = pageFromHash();
    ['plan', 'evidence', 'about'].forEach(function (k) { $('page-' + k).hidden = k !== p; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-page]'), function (a) { a.classList.toggle('on', a.getAttribute('data-page') === p); });
    if (p === 'plan' && map) { setTimeout(function () { map.invalidateSize(); }, 50); }
    if (p === 'evidence') { renderClimate(); renderSurvey(); }
  }
  function renderClimate() {
    var h = ''; Object.keys(MONTH_IDX).forEach(function (m) { var e = S.climate(14, m), pct = Math.min(100, e.hi / 60 * 100); h += '<div class="wrow"><span>' + S.MONTH_NAMES[m] + '</span><div class="wbar"><i style="width:' + pct + '%;background:' + (e.hi >= 51 ? '#c0392b' : (e.hi >= 39 ? '#d9640f' : (e.hi >= 32 ? '#e8a100' : '#2a8a4a'))) + '"></i></div><b>' + r0(e.hi) + '&deg;</b></div>'; });
    $('climate-body').innerHTML = h + '<p class="note">Bands: 32 and above is extreme caution, 39 and above is danger, 51 and above is extreme danger (US National Weather Service).</p>';
  }
  function renderWeights() {
    var names = { heat: 'Heat on the body', sun: 'Minutes in direct sun', gap: 'Gap between rest places', dur: 'Walk duration' };
    $('weights').innerHTML = Object.keys(W.WEIGHTS).map(function (k) { return '<div class="wrow"><span>' + names[k] + '</span><div class="wbar"><i style="width:' + W.WEIGHTS[k] * 100 / 0.4 + '%"></i></div><b>' + r0(W.WEIGHTS[k] * 100) + '%</b></div>'; }).join('');
  }
  function bindBench() {
    $('btn-bench').onclick = function () {
      var b = $('btn-bench'); b.disabled = true; b.textContent = 'Running...';
      setTimeout(function () {
        var x = W.walkBench(st.accept), cut = x.shortMean > 0 ? r0((x.shortMean - x.safeMean) / x.shortMean * 100) : 0, hot = x.hotN ? r0((x.hotShort - x.hotSafe) / x.hotShort * 100) : 0;
        $('bench-body').innerHTML = '<div class="kpis"><div class="kpi"><small>Trips tested</small><b>' + x.n + '</b></div><div class="kpi"><small>Heat strain, shortest to shade-first</small><b>' + r0(x.shortMean) + ' to ' + r0(x.safeMean) + '</b></div><div class="kpi"><small>Cut in heat strain</small><b>' + cut + '%</b></div>' +
          '<div class="kpi"><small>Extra walking</small><b>+' + r1(x.meanExtra) + ' min</b></div><div class="kpi"><small>More shade</small><b>+' + r0(100 * x.shadeGain) + ' pts</b></div><div class="kpi"><small>Trips with a different route</small><b>' + r0(100 * x.differShare) + '%</b></div></div>' +
          '<p class="note">' + (x.hotN ? 'On the ' + x.hotN + ' hot, high-sun trips the cut was ' + hot + '% (' + r0(x.hotShort) + ' to ' + r0(x.hotSafe) + '). ' : '') + 'Invented district, real sun, placeholder weights: this tests the method, not Abu Dhabi.</p>';
        b.disabled = false; b.textContent = 'Run the test bench again';
      }, 30);
    };
  }
  var SKEY = 'safeeta-walk-survey';
  function surveyRows() { try { return JSON.parse(localStorage.getItem(SKEY) || '[]'); } catch (e) { return []; } }
  function renderSurvey() {
    var rows = surveyRows(); $('survey-n').textContent = rows.length + ' answer' + (rows.length === 1 ? '' : 's');
    if (!rows.length) { $('survey-out').innerHTML = '<p class="note">No answers yet.</p>'; return; }
    var qs = [['freq', 'Walks outside'], ['change', 'Changes where or when in summer'], ['extra', 'Extra minutes accepted for shade'], ['who', 'Answering for']], h = '';
    qs.forEach(function (q) { var c = {}; rows.forEach(function (r) { c[r[q[0]]] = (c[r[q[0]]] || 0) + 1; }); h += '<h3 style="font-size:14px;margin:10px 0 4px">' + q[1] + '</h3>' + Object.keys(c).map(function (k) { return '<div class="mrow"><span>' + esc(k) + '</span><div class="wbar"><i style="width:' + c[k] / rows.length * 100 + '%"></i></div><b>' + c[k] + '</b></div>'; }).join(''); });
    $('survey-out').innerHTML = h + '<button type="button" class="btn ghost" id="btn-svcopy">Copy answers as CSV</button><span class="note" id="sv-msg"></span>';
    $('btn-svcopy').onclick = function () { var csv = 'freq,change,extra,who\n' + rows.map(function (r) { return [r.freq, r.change, r.extra, r.who].join(','); }).join('\n'); (navigator.clipboard ? navigator.clipboard.writeText(csv) : Promise.reject()).then(function () { $('sv-msg').textContent = ' Copied.'; }, function () { $('sv-msg').textContent = ' Copy blocked here.'; }); };
  }
  function bindEvidence() {
    $('survey-form').onsubmit = function (e) {
      e.preventDefault(); var f = e.target, row = {}, ok = true;
      ['freq', 'change', 'extra', 'who'].forEach(function (k) { var c = f.querySelector('input[name=' + k + ']:checked'); if (!c) { ok = false; } else { row[k] = c.value; } });
      if (!ok) { $('survey-msg').textContent = 'Answer all four questions.'; return; }
      var rows = surveyRows(); rows.push(row); try { localStorage.setItem(SKEY, JSON.stringify(rows)); } catch (x) { /* storage unavailable */ }
      f.reset(); $('survey-msg').textContent = 'Added.'; renderSurvey();
    };
    var notes = $('iv-notes'); try { notes.value = localStorage.getItem('safeeta-interview') || ''; } catch (e) { /* none */ }
    notes.oninput = function () { try { localStorage.setItem('safeeta-interview', notes.value); } catch (e) { /* none */ } };
    $('btn-ivcopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(notes.value) : Promise.reject()).then(function () { $('iv-msg').textContent = 'Copied.'; }, function () { $('iv-msg').textContent = 'Copy blocked here.'; }); };
  }

  // ------------------------------------------------------------------ start
  function init() {
    initMap(); bindControls(); bindEvidence(); bindBench(); renderWeights(); syncControls();
    window.addEventListener('hashchange', showPage); showPage();
    if (window.innerWidth <= 860) { $('side').classList.remove('low'); }
    var had = loadProfile(); loadA11y(); bindA11y(); bindHealth(); bindStep();
    renderEmpty(); startExample(0, had);
    window.__safeeta = { st: st, compute: compute, startExample: startExample, health: applyHealth };
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
