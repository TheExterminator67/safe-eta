/* DARB, the safest walk in the heat. Runs in the browser: routes, buildings and weather come straight from public services. */
(function () {
  'use strict';
  var S = window.SafeETA, W = window.SafeWalk, ST = window.DarbStreets, L = window.L;
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var r0 = function (x) { return Math.round(x); };
  var fmtH = function (h) { h = Math.round(h); return ((h + 11) % 12 + 1) + (h >= 12 ? ' pm' : ' am'); };
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  var MONTH_IDX = { Jan: 0, Mar: 2, May: 4, Jul: 6, Oct: 9, Dec: 11 };
  var PEOPLE = [{ key: 'adult', name: 'Walks easily', color: '#2563eb' }, { key: 'older', name: 'Walks slowly', color: '#0b7a75' }, { key: 'walker', name: 'Cane or walker', color: '#7c3aed' }, { key: 'wheelchair', name: 'Wheelchair', color: '#be185d' }, { key: 'child', name: 'Child', color: '#d97706' }];
  var MOBILE = { walker: 1, wheelchair: 1, mobility: 1 };
  var CFG = window.SAFE_ETA_CONFIG || {};
  function keyOf(k) { try { var v = localStorage.getItem('safeeta-key-' + k); if (v) { return v; } } catch (e) { /* none */ } return CFG[k] || ''; }
  var LANDMARKS = [
    ['Lake Park, Corniche', 24.4928, 54.3566], ['Ansari Medical Centre', 24.4852, 54.3561], ['World Trade Center Mall', 24.4874, 54.3573], ['Qasr Al Hosn', 24.4823, 54.3553], ['NMC Specialty Hospital', 24.4838, 54.3611],
    ['Al Wahda Mall', 24.4708, 54.3723], ['Mosque near Al Wahda Mall', 24.4666, 54.3772], ['Main Bus Terminal', 24.4706, 54.3767], ['Khalidiyah Mall', 24.4699, 54.3518], ['Abu Dhabi Mall', 24.4961, 54.3832], ['Corniche Hospital', 24.5014, 54.3697],
    ['Marina Mall', 24.4756, 54.3223], ['Corniche, west end', 24.4756, 54.3320], ['Al Maryah Island (The Galleria)', 24.5017, 54.3883], ['Louvre Abu Dhabi', 24.5336, 54.3985],
    ['NYU Abu Dhabi', 24.5232, 54.4350], ['Sheikh Zayed Grand Mosque', 24.4128, 54.4749], ['Yas Mall', 24.4885, 54.6075], ['Masdar City', 24.4297, 54.6159], ['MBZUAI, Masdar City', 24.4331, 54.6143],
    ['Al Bateen', 24.4540, 54.3350], ['Al Reem Island', 24.4995, 54.4050], ['Zayed Sports City', 24.4170, 54.4530], ['Khalifa City', 24.4180, 54.5700], ['Al Raha Mall', 24.4528, 54.5917]
  ].map(function (a) { return { name: a[0], lat: a[1], lon: a[2], src: 'Landmark' }; });
  var EXAMPLES = [
    { t: 'Fatima, walks slowly', s: 'July, 2 pm: from the clinic to Lake Park', from: 'Ansari Medical Centre', to: 'Lake Park, Corniche', age: 'older', sens: 1, month: 'Jul', hour: 14 },
    { t: 'Wheelchair user', s: 'October, 10 am: Al Wahda Mall to the mosque', from: 'Al Wahda Mall', to: 'Mosque near Al Wahda Mall', age: 'wheelchair', sens: 2, month: 'Oct', hour: 10 },
    { t: 'Low vision, simple route', s: 'May, 3 pm: fewer turns, spoken directions', from: 'Al Wahda Mall', to: 'Mosque near Al Wahda Mall', age: 'adult', sens: 1, month: 'May', hour: 15, needs: { vision: 1, calm: true } },
    { t: 'Fatima\u2019s walk in winter', s: 'December, 2 pm: from the clinic to Lake Park', from: 'Ansari Medical Centre', to: 'Lake Park, Corniche', age: 'older', sens: 1, month: 'Dec', hour: 14 },
    { t: 'Demo district (works offline)', s: 'Invented streets with stairs, real sun', demo: true, age: 'wheelchair', sens: 1, month: 'Jul', hour: 14 }
  ];
  function nowHour() { var d = new Date(Date.now() + 4 * 3600000); return d.getUTCHours(); }
  var st = { from: null, to: null, age: 'older', sens: 1, month: 'Jul', hour: nowHour(), accept: 6, wx: 'live', wxData: null, lang: 'en', mode: 'live', sel: 0, token: 0,
    layers: { shadow: 1, rest: 1, alt: 1, trees: 0 }, data: null, res: null, picking: null, focus: null, mem: {}, fit: true, ex: -1, screen: 'home', pickFor: 'to',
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
    st.mode = m; var c = $('mode-chip'); c.className = 'mode' + (m === 'demo' ? ' demo' : '');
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
  // The walking map: saved squares for central Abu Dhabi (opens at once, works offline), live OpenStreetMap everywhere else.
  var MAPIDX = null, SQ = {};
  function mapIndex() { return MAPIDX || (MAPIDX = fetchJSON('data/index.json', {}, 8000).catch(function () { MAPIDX = null; return null; })); }
  function square(k) { return SQ[k] || (SQ[k] = fetchJSON('data/' + k + '.json', {}, 15000).catch(function (e) { delete SQ[k]; throw e; })); }
  function areaMap(bb) {
    return mapIndex().then(function (ix) {
      if (!ix || !ST.covered(ix.regions, bb)) { throw new Error('not saved'); }
      var ks = ST.tilesFor(bb).filter(function (k) { return ix.tiles.indexOf(k) >= 0; });
      return Promise.all(ks.map(square)).then(function (l) { var T = {}; ks.forEach(function (k, i) { T[k] = l[i]; }); var f = ST.unpack(T); f.saved = ix.built; return f; });
    }).catch(function () { return overpass(ST.query(bb)).then(ST.parse); });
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
    return areaMap(ST.areaFor(from, to)).then(function (f) { return { routes: null, feats: f, degraded: null }; }, function (e) {
      // the street map did not load: fall back to a plain walking route, and say that shade is unknown
      return candidates([from.lat, from.lon], [to.lat, to.lon]).then(function (routes) {
        return { routes: routes, feats: { buildings: [], covered: [], trees: [], refuges: [], ways: [], withHeight: 0 }, degraded: 'Shade and rest-place data could not be loaded (' + e.message + '). The routes are real, but shade is unknown.' };
      });
    });
  }
  function weather(lat, lon) {
    var key = 'wx-' + lat.toFixed(2) + lon.toFixed(2) + new Date().toDateString();
    if (st.mem[key]) { return Promise.resolve(st.mem[key]); }
    return fetchJSON('https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(4) + '&longitude=' + lon.toFixed(4) + '&hourly=temperature_2m,relative_humidity_2m&timezone=Asia%2FDubai&forecast_days=1', {}, 10000)
      .then(function (j) { return (st.mem[key] = { temp: j.hourly.temperature_2m, rh: j.hourly.relative_humidity_2m }); });
  }
  var CKEY = 'darb-walk-cache-v3';
  function cacheGet(k) { try { var c = JSON.parse(localStorage.getItem(CKEY) || '{}'); return c[k] || null; } catch (e) { return null; } }
  function cachePut(k, v) { try { var c = JSON.parse(localStorage.getItem(CKEY) || '{}'), keys = Object.keys(c); if (keys.length > 3) { delete c[keys[0]]; } c[k] = v; var s = JSON.stringify(c); if (s.length < 3.5e6) { localStorage.setItem(CKEY, s); } } catch (e) { /* storage full or unavailable */ } }

  function prepare(raw, from, to) {
    var pj = W.projector(from.lat, from.lon), f = raw.feats, scene = W.sceneFromServer({ buildings: f.buildings, covered: f.covered, trees: f.trees, refuges: f.refuges }, pj);
    var G = raw.routes ? null : ST.graph(f.ways, pj, from, to);
    return { raw: raw, pj: pj, scene: scene, feats: f, G: G, extra: (raw.extra || []).concat(raw.routes || []).map(function (r) { return { steps: r.steps, stepFree: r.stepFree, src: r.src, turns: countTurns(r.steps), pts: r.coords.map(function (c) { return pj.fwd(c[0], c[1]); }) }; }), degraded: raw.degraded };
  }
  // every walk worth comparing at this hour, for someone who can or cannot use stairs
  function liveRoutes(sun, noStairs) {
    var d = st.data, l = d.G ? ST.routes(d.G, d.scene, sun, { avoidSteps: noStairs, breathe:breathe, vision:!!st.needs.vision }) : [];
    l.forEach(function (r) { r.stepFree = noStairs ? 'mapped' : (r.stairs ? false : undefined); });
    if (d.extra.length && (noStairs || !l.length)) { l = d.extra.map(function (r) { return Object.assign({}, r); }).concat(l); }
    l.forEach(function (r) { var t = r.turns; r.prof = W.routeProfile(r.pts, d.scene, sun); r.prof.turns = t; r.prof.benchGap=benchGap(r.prof); r.prof.stops = thin(r.prof.stops); });
    return l;
  }
  // one place to rest every 90 m or so is enough on the map and in the directions; benches, water and malls come first
  function thin(stops) {
    var pr = { bench: 3, shelter: 3, water: 3, mall: 2, park: 1, cool: 1 }, out = [];
    stops.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (s) { var l = out[out.length - 1]; if (!l || s.at - l.at >= 90) { out.push(s); } else if ((pr[s.type] || 0) > (pr[l.type] || 0)) { out[out.length - 1] = s; } });
    return out;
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
      p.ratings=ratings; p.limits=limits; p.unknown=!!(st.data && st.data.degraded); p.turnW = n.calm ? 1.2 : (n.vision ? 0.6 : 0.25);
    }
    return p;
  }
  function needsStepFree() { return !!MOBILE[st.age]; }
  function sunAt(lat, lon, hour) {
    if (st.wx === 'live') { var n = new Date(Date.now() + 4 * 3600000); return W.sunFor(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), hour, lat, lon); }
    return W.sunFor(2026, MONTH_IDX[st.month], 15, hour, lat, lon);
  }
  function envAt(hour) { var base = (st.wx === 'live' && st.wxData) ? S.envFrom(st.wxData.temp[hour], st.wxData.rh[hour], 'live') : S.climate(hour, st.month); return future ? S.envFrom(base.temp+2, base.rh, 'scenario') : base; }
  function wxLabel() { return (st.wx === 'live' && st.wxData) ? 'Open-Meteo forecast for today' : 'Typical ' + S.MONTH_NAMES[st.month] + ' profile'; }
  // ------------------------------------------------------------------ planning
  function tripKey() { return [st.from.lat, st.from.lon, st.to.lat, st.to.lon].map(function (x) { return x.toFixed(4); }).join(','); }
  function plan() {
    if (!st.from || !st.to) { drawMap(); return; }
    if (st.from.lat === st.to.lat && st.from.lon === st.to.lon) { toast('Choose two different places.'); return; }
    var tok = ++st.token, wxp = Promise.resolve(null);
    st.sel = null; st.focus = null; st.fit = true;
    if (st.mode === 'demo') { st.data = null; return finish(tok); }
    if (haversine(st.from.lat, st.from.lon, st.to.lat, st.to.lon) > 4000) { toast('Walks under 4 km only. Choose places closer together.', { err: true }); return; }
    busy(true, 'Finding the safest walk');
    var key = tripKey(), dp;
    if (st.mem[key]) { dp = Promise.resolve(st.mem[key]); }
    else { dp = liveData(st.from, st.to).then(function (raw) { if (!raw.degraded) { st.mem[key] = raw; if (!raw.feats.saved) { cachePut(key, raw); } } return raw; })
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
      if (r[2] && r[2].length) { raw = Object.assign({}, raw, { extra: r[2] }); }
      st.data = prepare(raw, st.from, st.to);
      if (st.data.G && Math.max(st.data.G.offA, st.data.G.offB) > 300) { toast('One of these places is far from a street you can walk on. The route goes to the nearest one.', { ms: 8000 }); }
      if (r[0].degraded) { toast(r[0].degraded, { ms: 12000 }); }
      finish(tok);
    }).catch(function (e) {
      if (tok !== st.token) { return; }
      busy(false);
      toast('Could not load live walking data (' + e.message + ').', { err: true, action: { label: 'Use the demo district', fn: function () { startExample(EXAMPLES.length - 1); } } });
    });
  }
  function demoRoutes(age, sun, env) {
    var d = W.district();
    return W.districtRoutes(st.from.node, st.to.node, sun, person(age), env);
  }
  function compute() {
    if (!st.from || !st.to) { return; }
    var demo = st.mode === 'demo', d, pj, scene, routes, sun, env = envAt(st.hour);
    if (demo) { d = W.district(); pj = W.projector(W.DIST.lat, W.DIST.lon); scene = d.scene; sun = sunAt(W.DIST.lat, W.DIST.lon, st.hour); routes = demoRoutes(st.age, sun, env); }
    else { if (!st.data) { return; } pj = st.data.pj; scene = st.data.scene; sun = sunAt(st.from.lat, st.from.lon, st.hour);
      routes = liveRoutes(sun, needsStepFree()); }
    if (demo) { routes.forEach(function (r) { r.prof.benchGap=benchGap(r.prof); r.prof.turns = pathTurns(r.pts); if (MOBILE[st.age]) { r.stepFree = true; } }); }
    if (!routes.length) { toast('No walking route was found between these places. Try a place nearby, or move the start.', { err: true }); st.res = null; drawMap(); if (st.screen === 'route' || st.screen === 'go') { go('pick'); } return; }
    var p = person(), pk = W.pickWalk(routes, env, sun, p, st.accept), cmp = W.compareWalk(env, sun, p, routes, st.accept);
    if(pk.noMatch)cmp.reasons=["No candidate matches all limits."]; else if(ratings.length>=3 || Object.keys(limits).length || breathe || st.needs.vision) cmp.reasons=["Darb compares eligible candidates using estimated exposure, walking time, rest gaps and mapped road features."];
    var rest = routes.map(function (r, i) { return i; }).filter(function (i) { return i !== pk.shortIdx && i !== pk.safeIdx; }).sort(function (a, b) { return pk.info[a].strain.score - pk.info[b].strain.score; });
    var order = [pk.safeIdx]; if (pk.shortIdx !== pk.safeIdx) { order.push(pk.shortIdx); } order = order.concat(rest);
    var alt = null, everyone = function () { return PEOPLE.map(function (q) {
      var rr = demo ? demoRoutes(q.key, sun, env) : (!!MOBILE[q.key] === needsStepFree() ? routes : (alt = alt || liveRoutes(sun, !!MOBILE[q.key]))), pp = person(q.key); if (demo) { rr.forEach(function (r) { r.prof.turns = pathTurns(r.pts); }); }
      if(!rr.length)return {name:q.name+" · unavailable",time:0,shade:0,strain:{label:"unknown"}}; var k = W.pickWalk(rr, env, sun, pp, st.accept);
      return { key: q.key, name: q.name, color: q.color, idx: k.safeIdx, time: k.info[k.safeIdx].time, strain: k.info[k.safeIdx].strain, shade: rr[k.safeIdx].prof.shadeFrac };
    }); };
    var keep = st.keepSel ? st.sel : null; st.keepSel = false;
    st.res = { demo: demo, pj: pj, scene: scene, sun: sun, env: env, routes: routes, pk: pk, cmp: cmp, order: order, everyone: everyone, d: d };
    st.sel = keep !== null && keep < routes.length ? keep : pk.safeIdx;
    renderResults(); scheduleDraw(); announce();
  }
  function announce() {
    var R = st.res, inf = R.pk.info[st.sel], p = R.routes[st.sel].prof;
    var msg = (R.demo?'Fictional route. ':'')+(inf.failures.length?'Outside limits: '+inf.failures.join(', ')+'. ':'') + (future?'Simulated 2056. ':'') + rname(st.sel) + ': ' + r0(inf.time) + ' minutes, ' + r0(100 * p.shadeFrac) + ' percent in shade, heat strain ' + inf.strain.label + '. ' + W.PROMPTS[R.cmp.level].en;
    $('announce').textContent = msg;
    if (st.a11y.voice && !st.quiet && st.screen !== 'go') { clearTimeout(announce.t); announce.t = setTimeout(function () { say(msg); }, 500); }
    if (st.a11y.alerts) { buzz([120]); }
  }
  function scheduleDraw() { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(drawMap); }
  // ------------------------------------------------------------------ results panel
  var TYPES = { bench: ['B', 'Bench or shelter'], shelter: ['B', 'Bench or shelter'], mall: ['C', 'Cool place indoors'], cafe: ['C', 'Cool place indoors'], cool: ['C', 'Cool place indoors'], water: ['W', 'Drinking water'], park: ['P', 'Park'] };
  function rname(i) {
    var R = st.res, pk = R.pk; if(pk.noMatch)return 'Option '+(R.order.indexOf(i)+1);
    if (i === pk.safeIdx) { return pk.safeIdx === pk.shortIdx ? 'Best route' : 'Darb\u2019s route'; }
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
        else if (s.type === 'turn' || s.type === 'end of road' || s.type === 'fork' || s.type === 'on ramp' || s.type === 'off ramp') { var same = s.name && k > 0 && r.steps[k - 1].name === s.name; txt = (s.mod && s.mod !== 'straight') ? (/^slight/.test(s.mod) ? 'Bear ' + s.mod.slice(7) : 'Turn ' + s.mod) + (s.name ? (same ? ' and stay on ' : ' onto ') + s.name : '') : 'Continue' + (s.name ? ' on ' + s.name : ''); }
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
      return '<rect x="' + (k * bw + 2) + '" y="' + (H - hh) + '" width="' + (bw - 4) + '" height="' + hh + '" rx="3" fill="' + col(b.v) + '"' + (cur ? ' stroke="currentColor" stroke-width="2.5"' : '') + '><title>' + fmtH(b.h) + ': ' + b.label + ' (' + r0(b.v) + ')</title></rect>' +
        ((b.h % 3 === 0) ? '<text x="' + (k * bw + bw / 2) + '" y="' + (H + 14) + '" text-anchor="middle" font-size="11" fill="currentColor">' + fmtH(b.h) + '</text>' : '');
    }).join('') + '</svg>';
    var now = bars.filter(function (b) { return b.h === st.hour; })[0];
    if(!now) return '<div class="chart">'+svg+'<p>Daytime comparison only.</p></div>';
    return '<div class="chart">' + svg + '<p class="cap">Lowest strain around <b>' + fmtH(best.h) + '</b> (' + best.label + '). At ' + fmtH(st.hour) + ' it is <b class="lvl ' + now.label + '">' + now.label + '</b> for this route.</p></div>';
  }
  function stepNote() {
    if (!needsStepFree() || st.res.demo) { return ''; }
    var o = st.orsState;
    if (st.data.G && o !== 'ok') { return '<div class="alert ok-note"><b>Avoids every staircase on the map.</b> Kerbs, ramps and some stairs in Abu Dhabi are not mapped yet, so check a new route before relying on it.</div>'; }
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
    return (f.saved ? 'Walking map saved on ' + f.saved + '. ' : '') + 'Map data near this walk: ' + (f.ways ? f.ways.length + ' streets and paths, ' : '') + nb + ' buildings (' + pct + '% have a height in OpenStreetMap; the rest are assumed 12 m), ' + f.trees.length + ' trees, ' + f.refuges.length + ' places to rest or cool down. Missing map data means missing shade or rest places, so treat results as an estimate. Kerbs, ramps and some stairs are not mapped yet.';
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
    map = L.map('map', { zoomControl: false, attributionControl: true, zoomSnap: 0.25, zoomDelta: 1 }).setView([24.4539, 54.3773], 13);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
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
    [['from', 'pinA', 'A'], ['to', 'pinB', '\u2691']].forEach(function (x) {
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
  function dark() { return document.documentElement.dataset.theme === 'dark'; }
  function drawMap() {
    if (!map) { return; }
    var D = dark(), CASE = D ? '#0B1D1B' : '#fff', cSh = D ? '#2FC4B2' : '#0b7a75', cSu = D ? '#FFBE3D' : '#f0a500';
    drawPins(); ['shadow', 'trees', 'alt', 'sel', 'focus', 'rest'].forEach(function (k) { G[k].clearLayers(); });
    var R = st.res; if (!R || st.sel === null) { return; }
    var sel = R.routes[st.sel], bounds = L.latLngBounds([]), inv = R.pj.inv;
    R.routes.forEach(function (r, i) {
      var ll = r.pts.map(function (q) { return inv(q[0], q[1]); }); ll.forEach(function (q) { bounds.extend(q); });
      if (i === st.sel) { return; }
      if (!st.layers.alt && i !== R.pk.shortIdx) { return; }
      var short = i === R.pk.shortIdx;
      L.polyline(ll, { color: CASE, weight: 8, opacity: 0.9 }).addTo(G.alt);
      var ln = L.polyline(ll, short ? { color: D ? '#FF8E7A' : '#8E1F1F', weight: 5, dashArray: '10 8' } : { color: D ? '#7E9A93' : '#8a938f', weight: 4, opacity: 0.8 }).addTo(G.alt);
      ln.bindTooltip(rname(i) + ': ' + r0(R.pk.info[i].time) + ' min, ' + r0(100 * r.prof.shadeFrac) + '% shade', { sticky: true });
      var hit = L.polyline(ll, { color: '#000', weight: 18, opacity: 0 }).addTo(G.alt); hit.on('click', function (e) { L.DomEvent.stopPropagation(e); st.sel = i; renderResults(); drawMap(); });
    });
    var all = sel.pts.map(function (q) { return inv(q[0], q[1]); });
    var cas = L.polyline(all, { color: CASE, weight: 14, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(G.sel);
    var sig = tripKey() + st.sel + sel.prof.lenM.toFixed(0), fresh = drawMap.sig !== sig && !st.a11y.motion && !NAV; drawMap.sig = sig;
    if (fresh) { trace(cas); }
    shadeRuns(R, sel).forEach(function (run, i) { var ln = L.polyline(run.pts, { color: run.sh ? cSh : cSu, weight: 8, lineCap: 'butt', lineJoin: 'round' }).addTo(G.sel); if (fresh && ln._path) { ln._path.style.cssText = 'opacity:0;transition:opacity .35s ' + (0.15 + Math.min(1, i * 0.04)) + 's'; requestAnimationFrame(function () { requestAnimationFrame(function () { ln._path.style.opacity = 1; }); }); } });
    // shadows
    if (st.layers.shadow || raised) {
      var bb = bounds.pad(0.08), n = 0, sc = R.scene, sun = R.sun;
      for (var k = 0; k < sc.bld.length && n < 2500; k++) {
        var b = sc.bld[k], c0 = inv(b.p[0][0], b.p[0][1]); if (!bb.contains(c0)) { continue; }
        var poly = W.shadowPoly(b, sun); if (poly.length < 3) { continue; } n++;
        L.polygon(poly.map(function (q) { return inv(q[0], q[1]); }), { renderer: canvasR, stroke: false, fillColor: D ? '#000' : '#16324f', fillOpacity: !st.layers.shadow ? 0 : D ? 0.5 : 0.26, interactive: false }).addTo(G.shadow);
        if (raised && n<=550) {
          var z=Math.min(16,(b.h||12)*0.32), roof=b.p.map(function(q){return inv(q[0]+z*.42,q[1]+z);});
          L.polygon(b.p.map(function(q){return inv(q[0],q[1]);}).concat(roof.slice().reverse()),{renderer:canvasR,interactive:false,stroke:false,fillColor:'#58727a',fillOpacity:.72}).addTo(G.shadow);
          L.polygon(roof,{renderer:canvasR,interactive:false,color:'#899e9d',weight:1,fillColor:D?'#506265':'#fff9ef',fillOpacity:.95}).addTo(G.shadow);
        } else if (R.demo) { L.polygon(b.p.map(function (q) { return inv(q[0], q[1]); }), { renderer: canvasR, color: D ? '#3f6d6e' : '#b9914b', weight: 1, fillColor: D ? '#31585a' : '#e3c68e', fillOpacity: 0.9, interactive: false }).addTo(G.shadow); }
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
    if (st.fit) { st.fit = false; map.stop(); map.invalidateSize({ animate: false, pan: false }); map.fitBounds(bounds, { paddingTopLeft: [40, 88], paddingBottomRight: [40, 34], maxZoom: 18, animate: false }); }
  }
  function trace(ln) { var p = ln._path; if (!p || !p.getTotalLength) { return; } p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1); p.classList.add('draw'); setTimeout(function () { p.classList.remove('draw'); }, 1300); }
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
  function findLandmark(name) { return LANDMARKS.filter(function (x) { return x.name === name; })[0]; }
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
  function saveProfile() { try { sessionStorage.setItem('safeeta-profile', JSON.stringify({ age: st.age, sens: st.sens, needs: st.needs, notes: st.notes || [] })); } catch (e) { /* none */ } }
  function loadProfile() {
    try { var p = JSON.parse(sessionStorage.getItem('safeeta-profile') || 'null'); if (p && p.age) { st.age = p.age === 'mobility' ? 'walker' : p.age; st.sens = p.sens; st.needs = Object.assign(st.needs, p.needs || {}); st.notes = p.notes || []; return true; } } catch (e) { /* none */ }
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
    try { var a = JSON.parse(localStorage.getItem('darb-a11y') || 'null'); if (a) { Object.assign(st.a11y, a); } } catch (e) { /* none */ }
    if (!localStorage.getItem('darb-a11y')) {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { st.a11y.motion = true; }
      if (window.matchMedia && matchMedia('(prefers-contrast: more)').matches) { st.a11y.contrast = true; }
    }
    applyA11y();
  }
  function applyA11y() {
    var a = st.a11y, b = document.body;
    b.classList.toggle('t1', a.text === 1); b.classList.toggle('t2', a.text === 2);
    b.classList.toggle('hc', !!a.contrast); b.classList.toggle('rf', !!a.font); b.classList.toggle('rm', !!a.motion); b.classList.toggle('simple', !!a.simple);
    Array.prototype.forEach.call(document.querySelectorAll('[data-text]'), function (x) { x.checked = +x.getAttribute('data-text') === a.text; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-a11y]'), function (x) { x.checked = !!a[x.getAttribute('data-a11y')]; });
    if (map) {
      map.options.zoomAnimation = !a.motion; map.options.fadeAnimation = !a.motion; map.options.markerZoomAnimation = !a.motion;
      if (applyA11y.hc !== !!a.contrast) { applyA11y.hc = !!a.contrast; setTiles(); }
      setTimeout(function () { map.invalidateSize(); }, 60);
    }
    // remember only what the person chose; settings switched on by a profile or an example end with it
    var keep = Object.assign({}, a); Object.keys(st.auto).forEach(function (k) { keep[k] = k === 'text' ? 0 : false; });
    try { localStorage.setItem('darb-a11y', JSON.stringify(keep)); } catch (e) { /* none */ }
  }
  function setTheme(t, keep) {
    var apply = function () { document.documentElement.dataset.theme = t; $('theme').setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); if (map) { drawMap(); } };
    if (keep) { try { localStorage.setItem('darb-theme', t); } catch (e) { /* none */ } }
    if (keep && document.startViewTransition && !st.a11y.motion) { document.startViewTransition(apply); } else { apply(); }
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
    st.ex = -1; applyNeedsToDisplay(); closeDlg();
    toast('Filled in from the document. The document itself was not kept.', { ms: 7000 });
    if (!!MOBILE[st.age] !== wasMob && st.mode === 'live') { plan(); } else { recompute(); }
  }
  // ================================================================== screens
  var TITLES = { home: 'Where do you want to go?', pick: 'Choose a place', route: 'Your route is ready', go: 'On your way', needs: 'What helps you?', about: 'About Darb' };
  var lastMain = 'home', ORDER = ['home', 'pick', 'route', 'go', 'needs', 'about'];
  function go(s) { if (location.hash !== '#' + s) { location.hash = s; } else { show(); } }
  function show() {
    var s = (location.hash || '#home').slice(1); if (!TITLES[s]) { s = 'home'; }
    if ((s === 'route' || s === 'go') && (!st.res || st.sel==null)) { s = st.to ? 'pick' : 'home'; }
    if (s === 'home' || s === 'route' || s === 'pick') { lastMain = s; }
    var was = st.screen; st.screen = s;
    var stage = $('stage'), fwd = ORDER.indexOf(s) >= ORDER.indexOf(was); stage.classList.remove('fwd', 'back'); if (was !== s) { void stage.offsetWidth; stage.classList.add(fwd ? 'fwd' : 'back'); }
    $('stage').setAttribute('data-screen', s); $('h1').textContent = TITLES[s];
    document.title = TITLES[s].replace('?', '') + ' | Darb';
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === s || (a.getAttribute('data-nav') === 'home' && (s === 'pick' || s === 'route' || s === 'go'))); });
    if (s !== 'pick') { setPicking(null); }
    if (s === 'pick') { renderPlaces(); }
    document.body.setAttribute('data-screen', s);
    if (s === 'go' && (st.sel==null || st.res.pk.info[st.sel].failures.length)){go('route');return;} if (s === 'go') { setTimeout(function(){if(st.screen==='go')navStart();}, 80); } else if (NAV) { navStop(); }
    if (s === 'route' && was === 'go' && 'speechSynthesis' in window) { speechSynthesis.cancel(); }
    if (s === 'home') { renderHome(); }
    syncControls();
    if (map) { setTimeout(function () { map.invalidateSize({ animate: false }); if (st.res && (s === 'route' || s === 'go')) { st.fit = s === 'route'; drawMap.sig = s === 'route' ? '' : drawMap.sig; scheduleDraw(); } }, 60); }
    
    if (was && was !== s) { $('h1').focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  function finish(tok) { if (tok !== st.token) { return; } busy(false); compute(); if (st.res && (st.screen === 'home' || st.screen === 'pick')) { go('route'); } }

  // ================================================================== home
  function homePlace() { try { return JSON.parse(localStorage.getItem('darb-home') || 'null'); } catch (e) { return null; } }
  function renderHome() {
    var h = homePlace(); $('t-homego-sub').textContent = h ? h.name : 'Set your home first';
    $('who-line').textContent = needSummary();
  }

  // speak: browser speech recognition, then find the place
  function speak() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition, t = $('t-speak');
    if (!SR) { toast('This browser cannot listen. Type the place instead.', { err: true }); st.pickFor = 'to'; go('pick'); setTimeout(function () { $('in-q').focus(); }, 100); return; }
    var rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 3;
    t.classList.add('listening'); $('t-speak-sub').textContent = 'Listening. Say a place';
    if (st.a11y.alerts) { buzz([80]); }
    rec.onresult = function (e) {
      var heard = e.results[0][0].transcript.replace(/^(take me to|go to|i want to go to|to)\s+/i, '').trim();
      toast('You said: \u201C' + heard + '\u201D'); findAndGo(heard);
    };
    rec.onerror = function (e) { toast(e.error === 'not-allowed' ? 'Microphone access was blocked. Allow it, or type the place.' : 'I did not catch that. Try again, or type the place.', { err: true }); };
    rec.onend = function () { t.classList.remove('listening'); $('t-speak-sub').textContent = 'Say where to go'; };
    try { rec.start(); } catch (e) { rec.onend(); }
  }
  function findAndGo(text) {
    var q = text.toLowerCase(), hit = LANDMARKS.filter(function (x) { var n = x.name.toLowerCase(); return n.indexOf(q) >= 0 || q.indexOf(n.split(',')[0].split(' (')[0]) >= 0; })[0];
    if (hit) { setPlace('to', hit); return; }
    remoteSuggest(text).then(function (l) { var r = l.filter(function (x) { return x.src === 'Map'; })[0] || l[0]; if (r) { setPlace('to', r); } else { toast('No place found for \u201C' + text + '\u201D. Pick one from the list.', { err: true }); st.pickFor = 'to'; go('pick'); $('in-q').value = text; renderPlaces(); } });
  }

  // ================================================================== picking places
  function setPlace(which, it) {
    var p = { lat: it.lat, lon: it.lon, name: it.name, node: it.node };
    if (which === 'home') { try { localStorage.setItem('darb-home', JSON.stringify(p)); } catch (e) { /* none */ } toast('Saved ' + it.name + ' as home.'); st.pickFor = 'to'; renderHome(); renderPlaces(); syncControls(); return; }
    if (st.mode === 'demo' && p.node === undefined) { setMode('live'); st.data = null; if (which === 'to' && st.from && st.from.node !== undefined) { st.from = null; } }
    st[which] = p; st.ex = -1;
    if (which === 'from') { st.pickFor = 'to'; syncControls(); if (st.to) { plan(); } else { renderPlaces(); } return; }
    ensureFrom().then(plan);
  }
  function ensureFrom() {
    if (st.from) { return Promise.resolve(); }
    return new Promise(function (res) {
      var fallback = function (why) { var m = findLandmark('Ansari Medical Centre'); st.from = { lat: m.lat, lon: m.lon, name: m.name }; toast(why + ' Starting from ' + m.name + '. You can change it in Pick a place.', { ms: 8000 }); syncControls(); res(); };
      if (!navigator.geolocation) { fallback('Your location is not available.'); return; }
      busy(true, 'Finding where you are');
      navigator.geolocation.getCurrentPosition(function (pos) {
        busy(false); var la = pos.coords.latitude, lo = pos.coords.longitude;
        if (haversine(la, lo, 24.45, 54.45) > 70000) { fallback('You seem to be outside Abu Dhabi.'); return; }
        st.from = { lat: la, lon: lo, name: 'My location' }; syncControls(); res();
      }, function () { busy(false); fallback('Your location could not be found.'); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
    });
  }
  function renderPlaces() {
    var q = $('in-q').value, ul = $('places'), list = localSuggest(q), pf = st.pickFor;
    var extra = pf === 'from' ? [{ name: 'My location', loc: true, src: 'GPS' }] : [];
    var hp = homePlace(); if (pf === 'to' && hp && !q) { extra.push({ name: hp.name, lat: hp.lat, lon: hp.lon, src: 'Home' }); }
    draw(extra.concat(list));
    clearTimeout(renderPlaces.t);
    if (q.trim().length >= 3 && st.mode !== 'demo') { renderPlaces.t = setTimeout(function () { remoteSuggest(q).then(function (l) { if ($('in-q').value === q) { draw(extra.concat(l)); } }); }, 350); }
    function draw(items) {
      ul.innerHTML = items.map(function (it, k) { return '<li><button type="button" data-pl="' + k + '">' + esc(it.name) + (it.src ? '<small>' + esc(it.src === 'Map' ? 'Map search' : it.src) + '</small>' : '') + '</button></li>'; }).join('') || '<li class="note">No places found.</li>';
      $$('[data-pl]').forEach(function (b) { b.onclick = function () {
        var it = items[+b.getAttribute('data-pl')];
        if (it.loc) { st.from = null; ensureFrom().then(function () { st.pickFor = 'to'; syncControls(); if (st.to) { plan(); } else { renderPlaces(); } }); return; }
        setPlace(pf, it);
      }; });
    }
  }
  function setPicking(w) {
    st.picking = w; document.body.classList.toggle('picking', !!w);
    var h = $('pick-hint'); h.hidden = !w; h.textContent = w ? 'Tap the map to set ' + (w === 'from' ? 'the starting point' : (w === 'home' ? 'your home' : 'where to go')) : '';
  }
  function onMapClick(ll) {
    if (!st.picking) { return; }
    if (st.mode === 'demo') { toast('The demo district has fixed places. Pick one from the list.'); return; }
    var w = st.picking; setPicking(null); setPlace(w, { lat: ll.lat, lon: ll.lng, name: 'Point on the map' });
  }

  // ================================================================== examples
  function startExample(k, keepProfile) {
    ratings=[]; var e = EXAMPLES[k]; st.ex = k; st.month = e.month; st.hour = e.hour; st.wx = 'month'; st.wxData = null; st.sel = null;
    if (!keepProfile) { st.age = e.age; st.sens = e.sens; st.needs = Object.assign({ vision: 0, hearing: false, calm: false, restOften: false, restGap: 0 }, e.needs || {}); applyNeedsToDisplay(); }
    if (e.demo) {
      setMode('demo'); var d = W.district(), pj = W.projector(W.DIST.lat, W.DIST.lon), a = d.id['0,0'], b = d.id['5,4'];
      [['from', a], ['to', b]].forEach(function (x) { var n = d.nodes[x[1]], ll = pj.inv(n.x, n.y); st[x[0]] = { lat: ll[0], lon: ll[1], name: n.name, node: x[1] }; });
    } else {
      setMode('live'); var f = findLandmark(e.from), t = findLandmark(e.to);
      st.from = { lat: f.lat, lon: f.lon, name: f.name }; st.to = { lat: t.lat, lon: t.lon, name: t.name };
    }
    syncControls(); plan();
  }

  // ================================================================== route screen
  var I = {
    walk: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FFD978" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M7 12l3-4 4 2 3 3M11 15l-1-4"/></svg>',
    shade: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FFD978" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0118 0zM12 12v8a2 2 0 01-4 0"/></svg>',
    stairs: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FFD978" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h5v-5h5v-5h5V5h3"/></svg>',
    bench: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FFD978" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11h18M3 15h18M5 15v5M19 15v5M5 11V6h14v5"/></svg>',
    heat: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FFD978" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 14.8V4a2 2 0 00-4 0v10.8a4 4 0 104 0z"/></svg>'
  };
  function renderResults() {
    var R = st.res, c = R.cmp, i = st.sel, r = R.routes[i], pk = R.pk, inf = pk.info[i], p = r.prof, s = inf.strain;
    var short = pk.info[pk.shortIdx], safe = pk.info[pk.safeIdx], deg = !R.demo && st.data && st.data.degraded;
    var verdict = deg ? 'Shade could not be loaded right now, so these routes are not ranked by shade.' : (c.same ? 'The shortest walk is also the easiest on your body.' : '');
    if (Object.keys(limits).length || breathe || st.needs.vision) verdict='Estimates only. Check access before leaving.'; else if (i !== pk.safeIdx) { verdict = 'This is ' + (i === pk.shortIdx ? 'the shortest route' : 'another option') + '. Darb recommends the ' + (pk.safeIdx === pk.shortIdx ? 'shortest' : 'shadier') + ' one.'; }
    var stairs = r.stepFree === true ? 'No stairs' : (r.stepFree === 'mapped' ? 'No stairs on the map' : (MOBILE[st.age] ? 'Stairs not checked' : ''));
    var when = st.wx === 'live' ? 'Today, ' + fmtH(st.hour) : S.MONTH_NAMES[st.month] + ', ' + fmtH(st.hour);
    var h = '<section class="rc" aria-label="Route summary"><span class="to">' + esc(st.to.name) + '</span>' +
      '<div class="row">' + I.walk + r0(inf.time) + ' minute walk</div>' +
      '<div class="row">' + I.shade + (deg ? 'Shade unknown' : r0(100 * p.shadeFrac) + '% in shade') + '</div>' +
      (stairs ? '<div class="row">' + I.stairs + stairs + '</div>' : '') +
      '<div class="row">' + I.bench + p.stops.length + ' place' + (p.stops.length === 1 ? '' : 's') + ' to rest or cool down</div>' +
      '<div class="row">' + I.heat + 'Heat <span class="lvl ' + (deg ? '' : s.label) + '">' + (deg ? '?' : s.label) + '</span></div>' +
      versus(R, i, deg) +
      '<div class="verdict">' + esc(when) + ', ' + esc(r0(R.env.temp) + '\u00B0C, feels like ' + r0(R.env.hi) + '\u00B0') + (verdict ? '<br>' + esc(verdict) : '') + '</div>' +
      (deg ? '<button type="button" class="btn ghost" id="btn-retry" style="margin-top:12px">Try loading shade again</button>' : '') + '</section>' + stepNote();
    var lang = st.lang, prompts = W.PROMPTS[c.level];
    h += '<section class="alert ' + c.level + '"><div ' + (lang === 'ar' || lang === 'ur' ? 'dir="rtl" lang="' + lang + '"' : 'lang="' + lang + '"') + '>' + esc(prompts[lang]) + '</div><div class="langs" role="group" aria-label="Language of the warning">' +
      [['en', 'English'], ['ar', '\u0627\u0644\u0639\u0631\u0628\u064A\u0629'], ['ur', '\u0627\u0631\u062F\u0648'], ['hi', '\u0939\u093F\u0928\u094D\u0926\u0940']].map(function (l) { return '<button type="button" data-lang="' + l[0] + '" aria-pressed="' + (l[0] === lang) + '">' + l[1] + '</button>'; }).join('') + '</div></section>';
    $('route-card').innerHTML = h;
    $('others').innerHTML = R.order.map(function (k) {
      var q = R.routes[k], f = pk.info[k];
      return '<button type="button" class="rt" data-route="' + k + '" aria-pressed="' + (k === i) + '"><span class="nm">' + esc(rname(k)) + '</span><span class="tm">' + r0(f.time) + ' min</span><span class="tags">' + (f.failures.length ? 'Outside limits · '+f.failures.join(', ') : routeTags(k)) + '</span><span class="sb">' + (deg?'?':r0(100 * q.prof.shadeFrac)) + '% shade &middot; ' + q.prof.stops.length + ' rest places &middot; heat ' + f.strain.label.toLowerCase() + '</span></button>';
    }).join('');
    if (!$('timechart').hidden) { $('timechart').innerHTML = whenChart(R, i); }
    var why = '<ul>' + c.reasons.concat(needReasons(R, i)).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    why += '<div id="why-all"></div><p class="note">' + qualityText(R) + '</p>';
    $('why').innerHTML = why; fillWhy();
    R.legs = legsFor(R, i); renderPlanner(R,i,deg);
    if (st.step >= R.legs.length) { st.step = 0; }
    $$('[data-route]').forEach(function (b) { b.onclick = function () { st.sel = +b.getAttribute('data-route'); st.step = 0; renderResults(); drawMap(); announce(); document.querySelector('[data-route="'+st.sel+'"]').focus(); }; });
    $$('[data-lang]').forEach(function (b) { b.onclick = function () { st.lang = b.getAttribute('data-lang'); renderResults(); if (st.a11y.voice) { say(W.PROMPTS[st.res.cmp.level][st.lang], st.lang); } }; });
    if ($('btn-retry')) { $('btn-retry').onclick = function () { delete st.mem[tripKey()]; plan(); }; }
    if (st.screen === 'go' && NAV && NAV.rerouting) { navStop(); go('route'); toast('Review the new route before restarting.'); }
  }
  function fillWhy() {
    var d = document.querySelector('details.more'), R = st.res; if (!d || !d.open || !$('why-all') || !R) { return; }
    $('why-all').innerHTML = '<h3 style="font-size:19px;margin:14px 0 4px">The same walk for other people</h3><table class="ptable"><thead><tr><th>Person</th><th>Time</th><th>Shade</th><th>Heat</th></tr></thead><tbody>' + R.everyone().map(function (q) { return '<tr class="' + (q.key === st.age ? 'me' : '') + '"><td>' + esc(q.name) + '</td><td>' + r0(q.time) + ' min</td><td>' + r0(100 * q.shade) + '%</td><td><span class="lvl ' + q.strain.label + '">' + q.strain.label + '</span></td></tr>'; }).join('') + '</tbody></table>';
  }
  // the one comparison that matters: minutes in the open sun, shortest walk against Darb's walk
  function versus(R, i, deg) {
    if (deg || R.sun.el < 5) { return ''; }
    var pk = R.pk, a = pk.info[pk.shortIdx], j = i === pk.shortIdx ? pk.safeIdx : i, b = pk.info[j];
    if (pk.shortIdx === j) { return ''; }
    var mx = Math.max(a.time, b.time), row = function (nm, x) { var sun = Math.min(x.strain.sunMin, x.time); return '<div class="ln"><b>' + nm + '</b><div class="bar" role="img" aria-label="' + nm + ': ' + r0(x.time) + ' minutes, ' + r0(sun) + ' in the sun"><i class="s" style="width:' + (100 * sun / mx) + '%"></i><i class="h" style="width:' + (100 * (x.time - sun) / mx) + '%"></i><em>' + r0(sun) + ' min in the sun</em></div></div>'; };
    var saved = r0(a.strain.sunMin) - r0(b.strain.sunMin), more = r0(b.time) - r0(a.time);
    return '<div class="vs">' + row('Shortest', a) + row(j === pk.safeIdx ? 'Darb' : rname(j), b) + '<div class="key" aria-hidden="true"><span><i style="background:#F6B73C"></i>Sun</span><span><i style="background:#2C9A8E"></i>Shade</span></div>' +
      (saved > 0 ? '<p class="win">' + saved + ' fewer minutes in the sun, ' + (more > 0 ? 'for ' + more + ' more minute' + (more === 1 ? '' : 's') + ' of walking.' : 'in about the same time.') + '</p>' : '') + '</div>';
  }
  function routeSpeech() {
    var R = st.res, i = st.sel, inf = R.pk.info[i], p = R.routes[i].prof;
    return 'Walk to ' + st.to.name + '. ' + r0(inf.time) + ' minutes, ' + r0(100 * p.shadeFrac) + ' percent in shade, ' + p.stops.length + ' places to rest. Heat on the body is ' + inf.strain.label + '. ' + W.PROMPTS[R.cmp.level].en;
  }
  function toggle(btn, panel, fill) { var open = btn.getAttribute('aria-expanded') !== 'true'; btn.setAttribute('aria-expanded', String(open)); $(panel).hidden = !open; if (open && fill) { fill(); } }

  // ================================================================== On your way: live navigation, like a maps app
  // Follows GPS (or a preview walk) along the route: blue dot, map follows you, next turn with distance,
  // spoken prompts before each turn, rest places ahead, time left, and a new route if you go off it.
  var NAV = null;
  var ARW = { '\u2190': 'M13 21V9H4M9 4L4 9l5 5', '\u2192': 'M11 21V9h9M15 4l5 5-5 5', '\u2191': 'M12 21V4M6 10l6-6 6 6', '\u2196': 'M18 20L7 9M7 17V9h8', '\u2197': 'M6 20L17 9M17 17V9H9', '\u21B0': 'M13 21V9H4M9 4L4 9l5 5', '\u21B1': 'M11 21V9h9M15 4l5 5-5 5', '\u21B6': 'M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3', '\u21BB': 'M20 12a8 8 0 11-3-6.2M20 4v5h-5', '\u25CF': 'M12 21V4M6 10l6-6 6 6', '\u2691': 'M5 21V4h11l-2 4 2 4H5' };
  function arrowSvg(ic, size) { return '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="#FFC94A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + (ARW[ic] || ARW['\u2191']) + '"/></svg>'; }
  function fmtDist(m) { return m >= 1000 ? r1(m / 1000) + ' km' : (m >= 100 ? Math.round(m / 10) * 10 : Math.max(0, r0(m / 5) * 5)) + ' m'; }
  function routeGeom(r) { var cum = [0], k; for (k = 1; k < r.pts.length; k++) { cum.push(cum[k - 1] + Math.hypot(r.pts[k][0] - r.pts[k - 1][0], r.pts[k][1] - r.pts[k - 1][1])); } return cum; }
  function snap(x, y) {
    var pts = NAV.r.pts, cum = NAV.cum, best = { d: Infinity, along: 0, k: 0 }, k;
    for (k = 1; k < pts.length; k++) {
      var ax = pts[k - 1][0], ay = pts[k - 1][1], bx = pts[k][0], by = pts[k][1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      var t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), px = ax + t * dx, py = ay + t * dy, d = Math.hypot(x - px, y - py);
      if (d < best.d) { best = { d: d, along: cum[k - 1] + t * Math.sqrt(L2), k: k }; }
    }
    return best;
  }
  function pointAt(along) {
    var pts = NAV.r.pts, cum = NAV.cum, k = 1; along = Math.max(0, Math.min(NAV.total, along));
    while (k < pts.length - 1 && cum[k] < along) { k++; }
    var seg = (cum[k] - cum[k - 1]) || 1, t = (along - cum[k - 1]) / seg;
    return { x: pts[k - 1][0] + t * (pts[k][0] - pts[k - 1][0]), y: pts[k - 1][1] + t * (pts[k][1] - pts[k - 1][1]), hd: Math.atan2(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) * 180 / Math.PI };
  }
  function navStart() {
    navStop(true);
    var R = st.res; if (!R) { return; }
    var r = R.routes[st.sel], cum = routeGeom(r), scale = cum[cum.length - 1] / Math.max(1, r.prof.lenM);
    NAV = { R: R, r: r, cum: cum, total: cum[cum.length - 1], legs: R.legs.map(function (g) { return Object.assign({}, g, { start: g.start * scale, end: g.end * scale }); }),
      along: 0, mode: 'preview', speed: 5, paused: false, follow: true, said: {}, off: 0, done: false, timer: 0, watch: null, last: Date.now(), layer: L.layerGroup().addTo(map), pace: r.prof.lenM / Math.max(30, R.pk.info[st.sel].time * 60) };
    NAV.me = L.marker(R.pj.inv(r.pts[0][0], r.pts[0][1]), { icon: L.divIcon({ className: '', html: '<div class="me-wrap"><svg class="cone" viewBox="0 0 44 44"><path d="M22 2 L32 22 L22 17 L12 22 Z" fill="#1A5FD0" opacity=".85"/></svg><div class="me-dot"></div></div>', iconSize: [44, 44], iconAnchor: [22, 22] }), zIndexOffset: 2000, keyboard: false, interactive: false }).addTo(NAV.layer);
    if (!map.getPane('navPane')) { map.createPane('navPane').style.zIndex = 460; }
    var navR = L.svg({ pane: 'navPane' });
    NAV.acc = L.circle(R.pj.inv(r.pts[0][0], r.pts[0][1]), { radius: 0, color: '#1A5FD0', weight: 1, fillOpacity: 0.12, interactive: false, pane: 'navPane', renderer: navR }).addTo(NAV.layer);
    NAV.done_line = L.polyline([], { color: '#7d817f', weight: 10, opacity: 0.95, lineCap: 'round', interactive: false, pane: 'navPane', renderer: navR }).addTo(NAV.layer);
    ['navtop', 'navbot'].forEach(function (id) { $(id).hidden = false; });
    $('navtop').classList.remove('arrived'); $('nv-voice').setAttribute('aria-pressed', String(!!st.a11y.voice)); $('nv-voice').textContent = st.a11y.voice ? 'Voice on' : 'Voice off';
    $('nv-list').innerHTML = NAV.legs.map(function (g, k) { return '<li data-k="' + k + '">' + esc(g.title) + (g.end > g.start ? ' <small>(' + fmtDist(g.end - g.start) + ')</small>' : '') + '</li>'; }).join('');
    map.on('dragstart', navDragged);
    $('nv-gps').hidden=R.demo || future || !r.steps || !r.steps.length || (needsStepFree()&&!r.stepFree);
    $('shareNow').hidden=R.demo || future;
    $('positionText').textContent='';
    navMode('preview');
    navUpdate(0, null, null);
    if (st.a11y.voice) { say('Preview. ' + NAV.legs[0].title + '. ' + r0(NAV.total) + ' metres to ' + st.to.name + '.'); }
  }
  function navMode(m) {
    if (!NAV) { return; }
    NAV.fix=null; NAV.mode = m; clearInterval(NAV.timer); if (NAV.watch !== null) { navigator.geolocation.clearWatch(NAV.watch); NAV.watch = null; }
    $('nv-modetext').textContent = m === 'gps' ? 'Following your GPS' : 'Preview walk';
    $$('.nv-speed, #nv-pause').forEach(function (e) { e.hidden = m === 'gps'; }); $('nv-gps').textContent = m === 'gps' ? 'Preview instead' : 'Use my GPS';
    if (m === 'gps') NAV.along=0;
    if (m === 'preview') {
      NAV.last = Date.now();
      NAV.timer = setInterval(function () {
        var now = Date.now(), dt = (now - NAV.last) / 1000; NAV.last = now;
        if (NAV.paused || NAV.done) { return; }
        var a = Math.min(NAV.total, NAV.along + NAV.pace * NAV.speed * dt), p = pointAt(a);
        navUpdate(a, p, null, p.hd);
      }, 250);
    } else {
      NAV.watch = navigator.geolocation.watchPosition(function (pos) {
        if(!NAV || NAV.mode!=='gps')return;
        var c=pos.coords; NAV.fix=[c.latitude,c.longitude]; NAV.fixTime=pos.timestamp; NAV.accuracy=c.accuracy;
        var p = NAV.R.pj.fwd(c.latitude, c.longitude), sn = snap(p[0], p[1]);
        if (sn.d > 35 && c.accuracy < 60) { NAV.off++; } else { NAV.off = 0; }
        if (NAV.off >= 3) { navReroute(c.latitude, c.longitude); return; }
        var along = Math.max(NAV.along - 10, sn.along);   // never jump far backwards
        navUpdate(along, { x: p[0], y: p[1] }, c.accuracy, (c.heading !== null && !isNaN(c.heading) && c.speed > 0.3) ? c.heading : pointAt(along).hd);
      }, function () { if(NAV)NAV.fix=null; toast('Lost your GPS signal. Trying again.', { err: true }); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 });
    }
  }
  function navReroute(lat, lon) {
    if (NAV.rerouting) { return; } NAV.rerouting = true;
    toast('You are off the route. Finding a new one from here.', { ms: 6000 });
    if (st.a11y.voice) { say('You are off the route. Finding a new one.'); }
    st.from = { lat: lat, lon: lon, name: 'My location' }; st.sel = null; plan();
  }
  function navDragged() { if (NAV) { NAV.follow = false; $('nv-center').hidden = false; } }
  function navUpdate(along, pos, acc, hd) {
    if (!NAV) { return; }
    var R = NAV.R; NAV.along = along;
    var p = pos || pointAt(along), ll = R.pj.inv(p.x, p.y);
    NAV.me.setLatLng(ll); NAV.acc.setLatLng(ll); NAV.acc.setRadius(acc || 0);
    var cone = NAV.me.getElement() && NAV.me.getElement().querySelector('.cone'); if (cone && hd !== undefined && hd !== null) { cone.style.transform = 'rotate(' + hd + 'deg)'; }
    // traveled part in grey
    var done = [], k; for (k = 0; k < NAV.r.pts.length && NAV.cum[k] <= along; k++) { done.push(R.pj.inv(NAV.r.pts[k][0], NAV.r.pts[k][1])); } done.push(ll); NAV.done_line.setLatLngs(done);
    if (NAV.follow) { map.setView(ll, Math.max(map.getZoom(), 18), { animate: !st.a11y.motion }); }
    // next manoeuvre: the first direction that starts ahead of us
    var legs = NAV.legs, nextI = -1, curI = 0;
    for (k = 0; k < legs.length; k++) { if (legs[k].kind !== 'go') { continue; } if (legs[k].start <= along + 3) { curI = k; } else if (nextI < 0) { nextI = k; } }
    var left = NAV.total - along, arrived = left < 15;
    var g = arrived ? null : (nextI >= 0 ? legs[nextI] : null), dist = g ? g.start - along : left;
    var text = arrived ? 'You have arrived' : (g ? g.title : 'Arrive at ' + st.to.name), ic = arrived ? '\u2691' : (g ? g.ic : '\u2691');
    $('nv-arrow').innerHTML = arrowSvg(ic, 64);
    $('nv-dist').textContent = arrived ? st.to.name : fmtDist(dist);
    $('nv-text').textContent = text;
    var then = null; if (g) { for (k = nextI + 1; k < legs.length; k++) { if (legs[k].kind === 'go') { then = legs[k]; break; } } }
    $('nv-then').textContent = arrived ? '' : (then ? 'Then ' + then.title.charAt(0).toLowerCase() + then.title.slice(1) : (legs[curI] && legs[curI].end > along ? (legs[curI].shade >= 0.5 ? 'Mostly in shade here' : 'Sunny here: keep to the shaded side') : ''));
    $('navtop').classList.toggle('arrived', arrived);
    // rest place or sunny stretch ahead
    var chip = $('navchip'), rest = null;
    legs.forEach(function (x) { if (x.kind === 'rest' && x.start > along - 5 && x.start - along < 120 && !rest) { rest = x; } });
    var cur = legs[curI];
    if (rest) { chip.hidden = false; chip.className = 'navchip'; chip.textContent = rest.title.replace(' nearby', '') + ' in ' + fmtDist(Math.max(0, rest.start - along)); }
    else if (cur && cur.end > along && cur.shade < 0.5 && cur.end - along > 60) { chip.hidden = false; chip.className = 'navchip sun'; chip.textContent = 'Sunny for ' + fmtDist(cur.end - along); }
    else { chip.hidden = true; }
    if (!chip.hidden) { chip.style.top = ($('navtop').offsetHeight + 24) + 'px'; }
    $('navsteps').style.top = ($('navtop').offsetHeight + 24) + 'px';
    // stats
    var mins = left / NAV.pace / 60, eta = new Date(Date.now() + mins * 60000);
    $('nv-eta').textContent = eta.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); $('nv-min').textContent = Math.max(0, Math.ceil(mins)); $('nv-m').textContent = fmtDist(left);
    var sum = 0, den = 0; NAV.r.prof.samples.forEach(function (q) { if (q.at * NAV.total / NAV.r.prof.lenM > along) { sum += q.s * q.len; den += q.len; } }); $('nv-shade').textContent = den ? r0(100 * sum / den) + '%' : '--';
    $$('#nv-list li').forEach(function (li) { var kk = +li.getAttribute('data-k'); li.className = kk === curI ? 'now' : (legs[kk].start < along - 3 && kk < curI ? 'past' : ''); });
    // spoken and felt prompts before a turn
    if (g) {
      [[200, 'In ' + fmtDist(200) + ', '], [60, 'Soon, '], [15, '']].forEach(function (th) {
        var key = nextI + ':' + th[0];
        if (dist <= th[0] && dist > (th[0] === 200 ? 60 : th[0] === 60 ? 15 : -10) && !NAV.said[key]) {
          NAV.said[key] = 1; var line = 'In '+fmtDist(dist)+', ' + g.title.charAt(0).toLowerCase() + g.title.slice(1) + '.';
          if (th[0] === 15) { line = g.title + '.'; if (st.a11y.alerts) { buzz(/left/i.test(g.title)?[100,90,100]:/right/i.test(g.title)?[400]:[180,90,180]); } }
          if (st.a11y.voice) { say(line.charAt(0).toUpperCase() + line.slice(1)); }
          $('announce').textContent = line;
        }
      });
    }
    if (arrived && !NAV.done) { NAV.done = true; clearInterval(NAV.timer); if (st.a11y.voice) { say('You have arrived at ' + st.to.name + '.'); } if (st.a11y.alerts) { buzz([300, 120, 300]); } $('announce').textContent = 'You have arrived at ' + st.to.name; }
  }
  function navStop(keepScreen) {
    if (!NAV) { return; }
    clearInterval(NAV.timer); if (NAV.watch !== null) { navigator.geolocation.clearWatch(NAV.watch); }
    map.off('dragstart', navDragged); map.removeLayer(NAV.layer); NAV = null;
    ['navtop', 'navbot', 'navchip', 'navsteps', 'nv-center'].forEach(function (id) { $(id).hidden = true; });
    $('nv-steps').setAttribute('aria-expanded', 'false');
    if ('speechSynthesis' in window) { speechSynthesis.cancel(); }
  }
  function renderGo() { if (st.screen === 'go') { navStart(); } }
  function bindNav() {
    $('nv-exit').onclick = function () { navStop(); go('route'); };
    $('nv-center').onclick = function () { if (!NAV) { return; } NAV.follow = true; $('nv-center').hidden = true; navUpdate(NAV.along, null, null); };
    $('nv-voice').onclick = function () { st.a11y.voice = !st.a11y.voice; delete st.auto.voice; applyA11y(); this.setAttribute('aria-pressed', String(st.a11y.voice)); this.textContent = st.a11y.voice ? 'Voice on' : 'Voice off'; if (st.a11y.voice) { say($('nv-dist').textContent + ', ' + $('nv-text').textContent); } };
    $('nv-rest').onclick = function () {
      if (!NAV) { return; } var r = null; NAV.legs.forEach(function (x) { if (x.kind === 'rest' && x.start > NAV.along - 5 && !r) { r = x; } });
      if (!r) { toast('There is no place to rest further along this route.', { err: true }); return; }
      var ll = NAV.R.pj.inv(r.x, r.y); NAV.follow = false; $('nv-center').hidden = false; map.setView(ll, 19, { animate: !st.a11y.motion });
      var msg = (NAV.mode==='preview'?'Preview. ':'') + r.title.replace(' nearby', '') + ' in ' + fmtDist(Math.max(0, r.start - NAV.along)) + ' along your route.'; toast(msg); if (st.a11y.voice) { say(msg); }
    };
    $('nv-steps').onclick = function () { var open = this.getAttribute('aria-expanded') !== 'true'; this.setAttribute('aria-expanded', String(open)); $('navsteps').hidden = !open; };
    $('nv-help').onclick = function () { openDlg('dlg-help', $('nv-help')); };
    $('nv-gps').onclick = function () {
      if (!NAV) { return; }
      if (NAV.mode === 'gps') { navMode('preview'); return; }
      if (!navigator.geolocation) { toast('GPS is not available on this device.', { err: true }); return; }
      navMode('gps'); toast('Following your GPS. If you are far from the route, Darb will find a new one from where you are.', { ms: 6000 });
    };
    $('nv-pause').onclick = function () { if (!NAV) { return; } NAV.paused = !NAV.paused; NAV.last = Date.now(); this.textContent = NAV.paused ? 'Play' : 'Pause'; };
    $$('[data-speed]').forEach(function (b) { b.onclick = function () { if (!NAV) { return; } NAV.speed = +b.getAttribute('data-speed'); $$('[data-speed]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; });
  }

  // ================================================================== controls
  function syncControls() {
    $$('[data-age]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-age') === st.age)); });
    $$('[data-sens]').forEach(function (b) { b.setAttribute('aria-checked', String(+b.getAttribute('data-sens') === st.sens)); });
    $$('[data-need]').forEach(function (c) { var k = c.getAttribute('data-need'); c.checked = k === 'vision1' ? st.needs.vision === 1 : (k === 'vision2' ? st.needs.vision === 2 : !!st.needs[k]); });
    $('chk-stairs').checked = !!MOBILE[st.age];
    $('needsum').textContent = needSummary(); $('who-line').textContent = needSummary();
    $('from-chip').textContent = st.from ? st.from.name : 'My location';
    $$('[data-for]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-for') === st.pickFor)); });
    var w = st.wx === 'live' ? 'now' : (st.month === 'Jul' && !st.whenPick ? 'summer' : 'pick');
    $$('[data-when]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-when') === w)); });
    $('lab-month').hidden = w !== 'pick'; planStrip();
    $('sel-month').value = st.month; $('rng-hour').value = Math.max(6, Math.min(19, st.hour)); $('out-hour').textContent = fmtH(st.hour);
    saveProfile();
  }
  function planStrip() {
    var el = $('wx-plan'); if (!el) { return; } $('wx').classList.toggle('other', st.wx !== 'live');
    var other = st.wx !== 'live'; el.hidden = !other; if (!other) { return; }
    var e = envAt(st.hour); el.innerHTML = 'Planned for <b>' + esc(S.MONTH_NAMES[st.month]) + ', ' + fmtH(st.hour) + '</b>. About ' + r0(e.temp) + '\u00B0C, feels like ' + r0(e.hi) + '\u00B0.';
  }
  function recompute() { syncControls(); if (st.res || st.data || st.mode === 'demo') { if (st.from && st.to) { compute(); } } }
  function changed(wasMob) { if (!st.from || !st.to) { syncControls(); return; } if (!!MOBILE[st.age] !== wasMob && st.mode === 'live') { syncControls(); plan(); } else { recompute(); } }
  function setNow() {
    st.wx = 'live'; st.hour = nowHour(); st.whenPick = false; syncControls();
    if (st.from && st.to && st.mode === 'live') { weather(st.to.lat, st.to.lon).then(function (w) { st.wxData = w; compute(); }, function () { st.wx = 'month'; syncControls(); toast('Live weather could not be reached. Using a typical month.'); compute(); }); } else { compute(); }
  }
  function saveOffline() {
    var msg = $('offline-msg'), b = $('btn-offline'); b.disabled = true; msg.textContent = 'Saving...';
    mapIndex().then(function (ix) {
      if (!ix) { throw new Error('no map'); } var left = ix.tiles.slice(), ok = 0, n = left.length;
      function one() { if (!left.length) { return Promise.resolve(); } return square(left.pop()).then(function () { ok++; if (ok % 10 === 0) { msg.textContent = r0(100 * ok / n) + '% saved'; } }, function () { /* skip */ }).then(one); }
      return Promise.all([one(), one(), one(), one(), one(), one()]).then(function () { msg.textContent = ok === n ? 'Saved. Central Abu Dhabi now works without internet on this device.' : ok + ' of ' + n + ' map squares saved. Try again to finish.'; });
    }).catch(function () { msg.textContent = 'Could not save the map. Check your connection and try again.'; }).then(function () { b.disabled = false; });
  }

  // weather strip: current conditions in Abu Dhabi from Open-Meteo
  var WXC = { 0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 95: 'Thunderstorm' };
  function loadWx() {
    fetchJSON('https://api.open-meteo.com/v1/forecast?latitude=24.4539&longitude=54.3773&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,uv_index&daily=sunset&timezone=Asia%2FDubai&forecast_days=1', {}, 10000).then(function (j) {
      var c = j.current, e = S.envFrom(c.temperature_2m, c.relative_humidity_2m), uv = c.uv_index, uvl = uv >= 11 ? 'Extreme' : uv >= 8 ? 'Very high' : uv >= 6 ? 'High' : uv >= 3 ? 'Moderate' : 'Low';
      $('wx-t').textContent = r0(c.temperature_2m) + '\u00B0C'; $('wx-c').textContent = (WXC[c.weather_code] || 'Now') + ', Abu Dhabi';
      $('wx-f').textContent = r0(c.apparent_temperature) + '\u00B0C'; $('wx-h').textContent = r0(c.relative_humidity_2m) + '%'; $('wx-w').textContent = r0(c.wind_speed_10m) + ' km/h';
      $('wx-u').textContent = uvl; var ss = (j.daily.sunset[0] || '').slice(11).split(':'); $('wx-s').textContent = ss.length > 1 ? ((+ss[0] + 11) % 12 + 1) + ':' + ss[1] + (+ss[0] >= 12 ? ' pm' : ' am') : '--';
      var col = e.hi >= 51 ? '#ff9a8a' : e.hi >= 39 ? '#ffc58a' : e.hi >= 32 ? '#ffe7a3' : '#cdebd5', old = $('wx').querySelector('.heat'); if (old) { old.remove(); }
      $('wx').insertAdjacentHTML('beforeend', '<span class="heat" style="background:' + col + '">Heat: ' + esc(e.band) + '</span>');
    }, function () { $('wx-c').textContent = 'Weather not available right now'; });
  }

  function bindUI() {
    $('theme').onclick = function () { setTheme(dark() ? 'light' : 'dark', true); }; setTheme(dark() ? 'dark' : 'light');
    document.querySelector('details.more').addEventListener('toggle', fillWhy);
    window.addEventListener('hashchange', show);
    $('t-speak').onclick = speak;
    $('t-homego').onclick = function () { var h = homePlace(); if (h) { setPlace('to', h); } else { st.pickFor = 'home'; go('pick'); toast('Choose your home first. Darb will remember it in this browser.'); } };
    $('t-pick').onclick = function () { st.pickFor = 'to'; };
    $('in-q').addEventListener('input', renderPlaces);
    $('in-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = document.querySelector('[data-pl]'); if (b) { b.click(); } } });
    $('from-chip').onclick = function () { st.pickFor = 'from'; syncControls(); renderPlaces(); $('in-q').focus(); };
    $$('[data-for]').forEach(function (b) { b.onclick = function () { st.pickFor = b.getAttribute('data-for'); syncControls(); renderPlaces(); }; });
    $('btn-mappick').onclick = function () { setPicking(st.picking ? null : st.pickFor); if (!st.picking) { return; } $('map').scrollIntoView({ behavior: st.a11y.motion ? 'auto' : 'smooth', block: 'center' }); };
    $('examples').innerHTML = EXAMPLES.map(function (e, k) { return '<button type="button" class="ex" data-ex="' + k + '"><b>' + esc(e.t) + '</b><span>' + esc(e.s) + '</span></button>'; }).join('');
    $$('[data-ex]').forEach(function (b) { b.onclick = function () { startExample(+b.getAttribute('data-ex')); }; });
    // route screen
    $('t-start').onclick = function () { st.step = 0; go('go'); };
    $('t-say').onclick = function () { if (!say(routeSpeech())) { toast('This browser cannot speak.', { err: true }); } };
    $('t-others').onclick = function () { toggle($('t-others'), 'others'); };
    $('t-time').onclick = function () { toggle($('t-time'), 'timechart', function () { $('timechart').innerHTML = whenChart(st.res, st.sel); }); };
    $$('[data-when]').forEach(function (b) { b.onclick = function () {
      var w = b.getAttribute('data-when');
      if (w === 'now') { setNow(); return; }
      st.wx = 'month'; st.wxData = null;
      if (w === 'summer') { st.month = 'Jul'; st.hour = 14; st.whenPick = false; } else { st.whenPick = true; if (st.hour < 6 || st.hour > 19) { st.hour = 14; } }
      recompute();
    }; });
    var mo = $('sel-month'); Object.keys(MONTH_IDX).forEach(function (m) { var o = document.createElement('option'); o.value = m; o.textContent = S.MONTH_NAMES[m]; mo.appendChild(o); });
    mo.onchange = function () { st.month = mo.value; st.whenPick = true; recompute(); };
    $('rng-hour').oninput = function () { st.hour = +this.value; $('out-hour').textContent = fmtH(st.hour); cancelAnimationFrame(st.hr); st.hr = requestAnimationFrame(recompute); };
    $$('.tog').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-layer'); st.layers[k] = st.layers[k] ? 0 : 1; b.setAttribute('aria-pressed', String(!!st.layers[k])); drawMap(); }; });
    var cn = $('contact-num'); try { cn.value = localStorage.getItem('darb-contact') || ''; } catch (e) { /* none */ }
    function contact() { var v = cn.value.replace(/[^0-9+]/g, ''); $('call-contact').href = v ? 'tel:' + v : '#'; $('contact-sub').textContent = v ? v : 'Add their number below'; try { localStorage.setItem('darb-contact', v); } catch (e) { /* none */ } }
    cn.oninput = contact; contact();
    $('call-contact').addEventListener('click', function (e) { if ($('call-contact').getAttribute('href') === '#') { e.preventDefault(); cn.focus(); } });
    // needs screen
    $$('[data-age]').forEach(function (b) { b.onclick = function () { var was = !!MOBILE[st.age]; st.age = b.getAttribute('data-age'); st.ex = -1; changed(was); }; });
    radioKeys(document.querySelector('[aria-labelledby=g-move]'), '[data-age]'); radioKeys(document.querySelector('[aria-labelledby=g-heat]'), '[data-sens]');
    $$('[data-sens]').forEach(function (b) { b.onclick = function () { st.sens = +b.getAttribute('data-sens'); recompute(); }; });
    $$('[data-need]').forEach(function (c) { c.onchange = function () {
      var k = c.getAttribute('data-need'), n = st.needs;
      if (k === 'vision1') { n.vision = c.checked ? 1 : 0; } else if (k === 'vision2') { n.vision = c.checked ? 2 : 0; } else { n[k] = c.checked; }
      applyNeedsToDisplay(); recompute();
    }; });
    $$('[data-a11y]').forEach(function (c) { c.onchange = function () { var k = c.getAttribute('data-a11y'); st.a11y[k] = c.checked; delete st.auto[k]; applyA11y(); if (k === 'voice' && c.checked) { say('Spoken directions are on.'); } if (k === 'alerts' && c.checked) { buzz([120]); } }; });
    $$('[data-text]').forEach(function (c) { c.onchange = function () { st.a11y.text = c.checked ? +c.getAttribute('data-text') : 0; delete st.auto.text; applyA11y(); }; });
    $('t-doc').onclick = function () { openDlg('dlg-health', $('t-doc')); };
    $('t-voicetest').onclick = function () { if (!say('This is how Darb sounds. In 40 metres, turn left at the ramp. The next part is mostly in shade.')) { toast('This browser cannot speak. Try Chrome, Edge or Safari.', { err: true }); } };
    $('t-done').onclick = function () { go(st.res ? 'route' : (lastMain === 'pick' ? 'pick' : 'home')); };
    // dialogs
    $('dlg-back').onclick = closeDlg;
    $$('[data-close]').forEach(function (b) { b.onclick = closeDlg; });
    // about
    $('btn-offline').onclick = saveOffline;
    $('key-mt').value = keyOf('MAPTILER_KEY'); $('key-ors').value = keyOf('ORS_KEY');
    $('btn-keys').onclick = function () {
      try { [['MAPTILER_KEY', 'key-mt'], ['ORS_KEY', 'key-ors']].forEach(function (x) { var v = $(x[1]).value.trim(); if (v) { localStorage.setItem('safeeta-key-' + x[0], v); } else { localStorage.removeItem('safeeta-key-' + x[0]); } }); } catch (e) { /* none */ }
      setTiles.warned = 0; setTiles(); $('keys-msg').textContent = 'Saved in this browser.'; if (needsStepFree() && st.to) { plan(); }
    };
    $('btn-bench').onclick = function () {
      var b = $('btn-bench'); b.disabled = true; b.textContent = 'Running...';
      setTimeout(function () {
        var x = W.walkBench(st.accept), cut = x.shortMean > 0 ? r0((x.shortMean - x.safeMean) / x.shortMean * 100) : 0;
        $('bench-body').innerHTML = '<div class="kpis"><div class="kpi"><small>Simulated walks</small><b>' + x.n + '</b></div><div class="kpi"><small>Heat strain, shortest to Darb</small><b>' + r0(x.shortMean) + ' to ' + r0(x.safeMean) + '</b></div><div class="kpi"><small>Lower heat strain</small><b>' + cut + '%</b></div>' +
          '<div class="kpi"><small>Extra walking</small><b>+' + r1(x.meanExtra) + ' min</b></div><div class="kpi"><small>More shade</small><b>+' + r0(100 * x.shadeGain) + ' pts</b></div><div class="kpi"><small>Walks with a different route</small><b>' + r0(100 * x.differShare) + '%</b></div></div><p class="note">Invented district, real sun, placeholder weights: this tests the method, not real people or real streets.</p>';
        b.disabled = false; b.textContent = 'Run it again';
      }, 30);
    };
  }


  // ================================================================== Talk to Darb: a free-text chatbot, on every screen
  // People write or say anything. What Darb understands changes the route and the screen at once.
  // What it cannot act on yet is kept as a note, so no need is lost. Uses Chrome's on-device AI when available, else word rules.
  st.notes = [];
  var BOT = { covered: {}, topic: null, open: false, started: false, done: false };
  var TOPICS = [
    ['move', 'How do you get around outside? Walking, a stick, crutches, a wheelchair, anything. Tell me in your own words.'],
    ['rest', 'How far can you go before you need a break?'],
    ['heat', 'How does the heat or the sun affect you?'],
    ['see', 'Is there anything about seeing the screen or the street I should know?'],
    ['hear', 'What about hearing? Should I talk to you, vibrate, or keep everything written?'],
    ['follow', 'What helps you find your way? Some people like fewer turns, landmarks, or hearing each step out loud.'],
    ['else', 'Is there anything else that makes going out hard, that I have not asked about?']
  ];
  var UNMET = [
    [/\b(toilets?|restrooms?|bathrooms?|washrooms?)\b/, 'toilets along the way'], [/\b(pray|musalla|mosque)/, 'places to pray'],
    [/\b(lifts?|elevators?|escalators?)\b/, 'lifts and elevators'], [/\b(parking|park the car|disabled bay)\b/, 'accessible parking'],
    [/\b(guide dog|service (dog|animal))\b/, 'places that welcome a guide dog'], [/\b(pharmac|chemist)\b/, 'pharmacies nearby'],
    [/\b(charg(e|ing) (my )?(chair|wheelchair|scooter))\b/, 'charging for a powered chair'], [/\b(carer|caregiver|companion|someone with me|helper)\b/, 'walking with a carer'],
    [/\b(wide|narrow) (path|pavement|sidewalk|door)/, 'path width'], [/\b(smooth|uneven|bumpy|sand|gravel|cobble)/, 'smooth ground'],
    [/\b(sign language|arabic sign|interpreter)\b/, 'sign language'], [/\b(pram|stroller|buggy)\b/, 'routes for a pram'],
    [/\b(lighting|dark|night|lit)\b/, 'well-lit streets']
  ];
  function botSay(html, plain) {
    var d = document.createElement('div'); d.className = 'bm d'; d.innerHTML = html; $('bot-log').appendChild(d); $('bot-log').scrollTop = 1e6;
    if (st.a11y.voice) { say(plain || d.textContent); }
    return d;
  }
  function botYou(t) { var d = document.createElement('div'); d.className = 'bm u'; d.textContent = t; $('bot-log').appendChild(d); $('bot-log').scrollTop = 1e6; }
  function nextTopic() { for (var k = 0; k < TOPICS.length; k++) { if (!BOT.covered[TOPICS[k][0]]) { return TOPICS[k]; } } return null; }
  function botOpen(open) {
    BOT.open = open; $('bot').hidden = !open; $('fab').setAttribute('aria-expanded', String(open));
    if (open) {
      if (!BOT.started) { BOT.started = true; botSay('Hi, I am Darb. Tell me in your own words what makes walking outside hard for you, or for the person you are planning for. Anything at all. I will change your route and the app to fit.'); BOT.topic = null; }
      setTimeout(function () { $('bot-text').focus(); }, 50);
    } else { $('fab').focus(); }
  }
  // on-device AI (Chrome's built-in model), only if already available on this computer
  var SYS = 'You help a walking-route app for Abu Dhabi understand what a person needs. Read their message and reply ONLY with JSON, no other text: ' +
    '{"mobility":"walk|slow|aid|wheelchair|child|null","heat":0|1|2|null,"rest_metres":number|null,"vision":0|1|2|null,"hearing":true|null,"simple_route":true|null,"spoken":true|null,"vibration":true|null,"bigger_text":true|null,"calm":true|null,"other_needs":["short phrase"]}. ' +
    'aid = cane, crutches, walker or anything that makes stairs hard. heat 2 = heat affects them a lot. vision 1 = low vision, 2 = blind. other_needs = needs the fields above do not cover. Use null when not mentioned. Never guess a diagnosis.';
  function aiSession() {
    if (aiSession.p) { return aiSession.p; }
    aiSession.p = (function () {
      try { var LM = self.LanguageModel; if (!LM || !LM.availability) { return Promise.resolve(null); }
        return LM.availability().then(function (a) { if (a !== 'available') { return null; } return LM.create({ initialPrompts: [{ role: 'system', content: SYS }] }); }).catch(function () { return null; });
      } catch (e) { return Promise.resolve(null); }
    })();
    return aiSession.p;
  }
  function aiRead(text) {
    return aiSession().then(function (s) {
      if (!s) { return null; }
      return Promise.race([s.prompt(text), new Promise(function (r) { setTimeout(function () { r(null); }, 12000); })]).then(function (out) {
        if (!out) { return null; } var m = /\{[\s\S]*\}/.exec(out); if (!m) { return null; } try { return JSON.parse(m[0]); } catch (e) { return null; }
      }, function () { return null; });
    });
  }
  // apply one understood need to the live settings; returns a plain sentence of what changed
  var ch = null;
  function setAge(a, why) { if (st.age !== a) { st.age = a; ch.push(why); } BOT.covered.move = true; }
  function setSens(v, why) { if (st.sens < v || (v === 0 && st.sens !== 0)) { st.sens = v; ch.push(why); } BOT.covered.heat = true; }
  function setRest(m, why) { st.needs.restOften = true; st.needs.restGap = m; ch.push(why); BOT.covered.rest = true; }
  function setNeed(k, v, why, topic) { if (st.needs[k] !== v) { st.needs[k] = v; ch.push(why); } if (topic) { BOT.covered[topic] = true; } }
  function setA11y(k, v, why, topic) { if (st.a11y[k] !== v) { st.a11y[k] = v; delete st.auto[k]; ch.push(why); } if (topic) { BOT.covered[topic] = true; } }
  function rulesRead(text) {
    var t = text.toLowerCase(), r = window.SafeHealth ? window.SafeHealth.read(text) : { found: [] };
    r.found.forEach(function (f) { var s = f.set;
      if (s.age === 'wheelchair') { setAge('wheelchair', 'routes without stairs, for a wheelchair'); }
      else if (s.age === 'walker') { setAge('walker', 'routes without stairs, a slower pace and more rest'); }
      else if (s.age === 'older') { setAge('older', 'a slower walking pace'); }
      if (s.sens !== undefined) { setSens(s.sens, s.sens === 2 ? 'shade counts a lot more' : 'shade counts more'); }
      if (s.restOften) { setRest(s.restGap || 200, 'a place to rest about every ' + (s.restGap || 200) + ' m'); }
      if (s.vision) { setNeed('vision', s.vision, s.vision === 2 ? 'spoken step-by-step directions and the biggest text' : 'large text, high contrast and spoken directions', 'see'); }
      if (s.hearing) { setNeed('hearing', true, 'written and vibration alerts, nothing needs sound', 'hear'); }
      if (s.calm) { setNeed('calm', true, 'simple routes with fewer turns', 'follow'); }
      if (s.motion) { setA11y('motion', true, 'nothing moving on the screen'); }
    });
    var m = /(\d{2,4})\s*(m|metres|meters|meter|metre)\b/.exec(t), km = /(\d+(?:\.\d+)?)\s*(km|kilomet)/.exec(t);
    if (m) { var g = Math.max(80, Math.min(600, +m[1])); setRest(g, 'a place to rest about every ' + g + ' m'); }
    else if (km && +km[1] >= 1) { if (st.needs.restOften) { st.needs.restOften = false; ch.push('no extra rest stops'); } BOT.covered.rest = true; }
    if (/\b(walk (fine|easily|ok|okay|well)|no problem walking|i'?m fit|healthy)\b/.test(t)) { setAge('adult', 'a normal walking pace'); }
    if (/\b(stick|canes?|crutch|walker|rollator|zimmer|walking frame|walking aid)/.test(t) && !/white cane/.test(t) && st.age !== 'wheelchair') { setAge('walker', 'routes without stairs, a slower pace and more rest'); }
    if (/\b(wheel ?chair|scooter)/.test(t)) { setAge('wheelchair', 'routes without stairs, for a wheelchair'); }
    if (/\b(slow(ly)?|elderly|older|old age|grand(ma|pa|mother|father)|my (mum|mom|dad|father|mother)|years? old|aged? \d)/.test(t) && !MOBILE[st.age]) { setAge('older', 'a slower walking pace'); }
    if (/\b(stairs|steps|kerbs?|curbs?|ramps?)\b/.test(t) && !MOBILE[st.age]) { setAge('walker', 'routes without stairs'); }
    if (/\b(child|kid|son|daughter|baby|toddler)\b/.test(t) && !/\b(my (son|daughter) (is|uses)|grand)/.test(t)) { setAge('child', 'a child\u2019s pace'); }
    if (/\b(tired|exhausted|out of breath|breathless|sit down|need (a )?(rest|break)|breaks?|weak|fatigue)\b/.test(t) && !st.needs.restOften) { setRest(200, 'a place to rest about every 200 m'); }
    if (/\b(heat|hot|sun|summer|sweat)/.test(t) && /\b(bad|hate|faint|dizzy|sick|unwell|hard|struggle|a lot|can'?t|headache|burn)/.test(t)) { setSens(2, 'shade counts a lot more'); }
    if (/\b(pregnan|expecting a baby)/.test(t)) { setSens(2, 'shade counts a lot more'); if (!st.needs.restOften) { setRest(300, 'a place to rest about every 300 m'); } }
    if (/(bigger|larger|big) (text|letters|font|writing)|can'?t read|small text|glasses/.test(t)) { setA11y('text', 1, 'bigger text', 'see'); }
    if (/\b(screen ?reader|voiceover|talkback)\b/.test(t)) { setNeed('vision', 2, 'spoken step-by-step directions and the biggest text', 'see'); }
    if (/\b(noise|noisy|too loud|crowd|busy|overwhelm|flashing|anxious|anxiety|panic)/.test(t)) { setNeed('calm', true, 'calmer, simpler routes', 'follow'); setA11y('motion', true, 'nothing moving on the screen'); }
    if (/\b(landmark|simple|confus|get lost|gets lost|lost easily|forget|memory|dyslex|reading is hard|junction)/.test(t)) { setNeed('calm', true, 'simple routes with fewer turns', 'follow'); }
    if (/\b(vibrat|buzz)/.test(t)) { setA11y('alerts', true, 'a vibration at each step', 'follow'); }
    if (/\b(out loud|read (it |them )?(out |to me)|spoken|voice|talk to me|hear (the )?directions|audio)\b/.test(t) && !/\b(no|don'?t|not) (talk|voice|sound)/.test(t)) { setA11y('voice', true, 'directions read out loud', 'follow'); }
    if (/\b(don'?t|no|not) (talk|speak|voice|sound)/.test(t)) { setA11y('voice', false, 'no voice, everything written', 'hear'); }
    if (/\b(contrast|colou?r ?blind|hard to see colou?rs?)\b/.test(t)) { setA11y('contrast', true, 'high contrast', 'see'); }
    var mins = /(\d{1,2})\s*(more |extra )?(min|minute)/.exec(t); if (mins) { st.accept = Math.min(20, +mins[1]); ch.push('up to ' + st.accept + ' extra minutes for a safer route'); }
    var notes = []; UNMET.forEach(function (u) { if (u[0].test(t)) { notes.push(u[1]); } });
    return notes;
  }
  function aiApply(j) {
    var notes = [];
    if (!j) { return notes; }
    var mob = { walk: ['adult', 'a normal walking pace'], slow: ['older', 'a slower walking pace'], aid: ['walker', 'routes without stairs, a slower pace and more rest'], wheelchair: ['wheelchair', 'routes without stairs, for a wheelchair'], child: ['child', 'a child\u2019s pace'] }[j.mobility];
    if (mob) { setAge(mob[0], mob[1]); }
    if (j.heat === 0 || j.heat === 1 || j.heat === 2) { setSens(j.heat, ['heat counts normally', 'shade counts more', 'shade counts a lot more'][j.heat]); }
    if (typeof j.rest_metres === 'number' && j.rest_metres > 0) { var g = Math.max(80, Math.min(600, j.rest_metres)); setRest(g, 'a place to rest about every ' + r0(g) + ' m'); }
    if (j.vision === 1 || j.vision === 2) { setNeed('vision', j.vision, j.vision === 2 ? 'spoken step-by-step directions and the biggest text' : 'large text, high contrast and spoken directions', 'see'); }
    if (j.hearing === true) { setNeed('hearing', true, 'written and vibration alerts, nothing needs sound', 'hear'); }
    if (j.simple_route === true || j.calm === true) { setNeed('calm', true, 'simple routes with fewer turns', 'follow'); }
    if (j.spoken === true) { setA11y('voice', true, 'directions read out loud', 'follow'); }
    if (j.vibration === true) { setA11y('alerts', true, 'a vibration at each step', 'follow'); }
    if (j.bigger_text === true) { setA11y('text', 1, 'bigger text', 'see'); }
    (j.other_needs || []).forEach(function (n) { if (typeof n === 'string' && n.length < 80) { notes.push(n); } });
    return notes;
  }
  function isNo(t) { return /^(no|nope|nothing|none|not really|i'?m (fine|ok|okay)|fine|it'?s fine|no problem|all good|nah)\b/.test(t); }
  function isDone(t) { return /\b(that'?s (all|it)|that is all|nothing else|i'?m done|done|finished|no more)\b/.test(t); }
  function isSmall(t) { return /^(hi|hello|hey|salam|assalam|thanks|thank you|ok|okay|cool|great|yes|yeah|sure)[.! ]*$/.test(t); }
  function botHandle(text) {
    text = (text || '').trim(); if (!text) { return; }
    botYou(text); $('bot-text').value = '';
    var t = text.toLowerCase(), wasMob = !!MOBILE[st.age];
    if (/^(start again|reset|restart)\b/.test(t)) { BOT.covered = {}; BOT.done = false; st.notes = []; renderNotes(); botSay('OK, let us start again. Tell me what makes walking hard for you.'); return; }
    var typing = botSay('Thinking...'); typing.classList.add('typing');
    ch = [];
    var notes = rulesRead(text);
    aiRead(text).then(function (j) {
      ch = ch || [];
      notes = notes.concat(aiApply(j));
      typing.remove();
      if (j) { $('bot-mode').textContent = 'Smart mode: Chrome on-device AI'; }
      var changes = ch.filter(function (x, i) { return ch.indexOf(x) === i; }); ch = null;
      var cur = BOT.topic;
      if (cur && cur !== 'else' && !isSmall(t)) { BOT.covered[cur] = true; }
      if (isDone(t)) { TOPICS.forEach(function (x) { BOT.covered[x[0]] = true; }); }
      var unknown = !changes.length && !notes.length && !isNo(t) && !isDone(t) && !isSmall(t);
      if (unknown) { notes.push(text.length > 140 ? text.slice(0, 137) + '...' : text); }
      notes.forEach(function (n) { if (st.notes.indexOf(n) < 0) { st.notes.push(n); } });
      if (cur === 'else' && !isNo(t)) { /* stay open for more */ } else if (cur === 'else') { BOT.covered.else = true; }
      var h = '';
      if (changes.length) { h += 'Thank you. I have changed Darb for you:<ul>' + changes.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>'; }
      if (notes.length) { h += (changes.length ? '' : 'Thank you for telling me. ') + 'I cannot plan for ' + (unknown ? 'that' : esc(notes.join(' and '))) + ' yet, but I have saved it with your needs so it is not forgotten.'; }
      if (!h) { h = isSmall(t) ? 'Hello! ' : (isDone(t) ? 'Thank you.' : 'OK.'); }
      var nx = nextTopic(); BOT.topic = nx ? nx[0] : null;
      if (nx) { h += '<br><br>' + esc(nx[0] === 'else' && BOT.askedElse ? 'Anything else? Or say "that is all".' : nx[1]); if (nx[0] === 'else') { BOT.askedElse = true; } }
      else if (!BOT.done) { BOT.done = true; h += '<br><br>' + summaryHtml() + 'You can keep telling me things at any time.'; }
      botSay(h);
      if (changes.length) { applyNeedsToDisplay(); applyA11y(); st.ex = -1; changed(wasMob); }
      renderNotes(); saveProfile();
    });
  }
  function summaryHtml() {
    var n = needSummary().replace(/^Planning for: /, '').replace(/\.$/, '');
    return 'Here is what I know: ' + esc(n) + '.' + (st.notes.length ? ' Also saved: ' + esc(st.notes.join('; ')) + '.' : '') + '<br><br>';
  }
  function renderNotes() {
    var box = $('notes-box'); box.hidden = !st.notes.length;
    $('notes-list').innerHTML = st.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
  }
  function bindBot() {
    $('fab').onclick = function () { botOpen(true); };
    $('bot-x').onclick = function () { botOpen(false); };
    $('bot-form').onsubmit = function (e) { e.preventDefault(); botHandle($('bot-text').value); };
    $('bot-text').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); botHandle($('bot-text').value); } else if (e.key === 'Escape') { botOpen(false); } });
    $('bot').addEventListener('keydown', function (e) { if (e.key === 'Escape') { botOpen(false); } });
    $('bot-mic').onclick = function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition, b = $('bot-mic');
      if (!SR) { toast('This browser cannot listen. Please type instead.', { err: true }); $('bot-text').focus(); return; }
      var rec = new SR(); rec.lang = 'en-US'; b.classList.add('listening');
      rec.onresult = function (e) { botHandle(e.results[0][0].transcript); };
      rec.onerror = function () { toast('I did not catch that. Try again, or type it.', { err: true }); };
      rec.onend = function () { b.classList.remove('listening'); };
      try { rec.start(); } catch (x) { rec.onend(); }
    };
    aiSession().then(function (s) { $('bot-mode').textContent = s ? 'Smart mode: Chrome on-device AI' : 'Tell me anything, in your own words'; });
  }

  // ================================================================== start
  // Planner controls. Limits are session-only and applied before ranking.
  var ratings = [], limits = {}, future = false, breathe = false, raised = false, arabic = false;
  function panel(title, body) {
    $('toolTitle').textContent = title;
    $('toolBody').innerHTML = body;
    if (!$('tools').open) $('tools').showModal();
  }
  function limitPanel() {
    panel('Personal limits', '<p>Leave blank for no limit. Estimates use mapped paths and benches. Access and seating are unverified.</p><form id="rules">' +
      [['sun','Total direct sun (minutes)'],['gap','Longest gap between benches (m)'],['length','Total route (m)']].map(function(x){
        return '<label>'+x[1]+'<input type="number" min="0" step="any" name="'+x[0]+'" value="'+(limits[x[0]] == null ? '' : limits[x[0]])+'"></label>';
      }).join('')+'<label><input type="checkbox" name="air" '+(breathe?'checked':'')+'> Breathing · prefer smaller roads</label><button class="pill" type="button" id="preset">Try 3 min / 150 m / 400 m</button> <button class="pill primary">Apply limits</button></form>');
    var f = $('rules');
    $('preset').onclick = function(){['sun','gap','length'].forEach(function(k,i){f.elements.namedItem(k).value=[3,150,400][i];});};
    f.onsubmit = function(e){
      e.preventDefault(); limits = {};
      ['sun','gap','length'].forEach(function(k){var v=f.elements.namedItem(k).value; if(v!=='') limits[k]=Number(v);});
      breathe=f.elements.namedItem('air').checked; $('tools').close(); recompute();
      if(st.res && st.sel!=null) go('route'); else toast('Saved for this session');
    };
  }
  function benchGap(p) {
    var last=0, gap=0;
    p.stops.filter(function(x){return x.type==='bench';}).sort(function(a,b){return a.at-b.at;}).forEach(function(x){gap=Math.max(gap,x.at-last);last=x.at;});
    return Math.max(gap,p.lenM-last);
  }
  function later(R) {
    if(!R.demo && st.data.degraded) return null;
    var who=person();
    for(var h=st.hour+1; h<=19; h++){
      var sun=sunAt(R.demo?W.DIST.lat:st.from.lat,R.demo?W.DIST.lon:st.from.lon,h), env=envAt(h);
      var options=R.routes.map(function(r){
        var p=W.routeProfile(r.pts,R.scene,sun); p.benchGap=benchGap(p);
        return Object.assign({},r,{prof:p});
      });
      var pk=W.pickWalk(options,env,sun,who,st.accept);
      if(!pk.noMatch && (R.pk.noMatch || pk.info[pk.safeIdx].strain.score+1<R.pk.info[st.sel].strain.score)) return h;
    }
    return null;
  }
  function insights(){
    if(!st.res || st.sel==null || st.screen!=='route') return panel('City insights','<p>Plan a walk first. Inspect exposure, benches and crossing data along that route.</p><button class="pill" id="tryCity">Try a July walk</button>');
    var R=st.res, r=R.routes[st.sel], p=r.prof, run=0, end=0, max=0;
    p.samples.forEach(function(q){run=q.s<.5?run+q.len:0;if(run>max){max=run;end=q.at+q.len/2;}});
    var edges=(r.es||[]).map(function(k){return st.data.G.E[k];}).filter(function(e){return e.f&2;});
    panel('City insights','<p>'+(R.demo?'Fictional district':'Selected corridor only')+' · '+esc(st.to.name)+'</p>'+
      (!R.demo && st.data.degraded?'No exposure data available.':'<h3>Shade priority</h3><p>'+(max? r0(max)+' m of continuous exposure starting around '+r0(end-max)+' m from the start. Check this section for shade structures.':'No exposed stretch modelled.')+'</p><h3>Seating</h3><p>Largest estimated bench gap: '+Math.ceil(p.benchGap)+' m.</p>')+
      '<h3>Crossing data</h3><p>'+edges.length+' mapped crossing segments · '+edges.filter(function(e){return e.f&32;}).length+' signal tags · '+edges.filter(function(e){return e.f&16;}).length+' tactile tags. Missing tags mean unknown. This is a field audit shortlist.</p>');
  }
  function share(){
    var gps=NAV && NAV.mode==='gps' && Date.now()-NAV.fixTime<30000 && NAV.fix, r=st.res, info=r.pk.info[st.sel];
    if(info.failures.length || future || r.demo) return;
    var now=new Date(), mins=gps?(NAV.total-NAV.along)/NAV.pace/60:info.time;
    function time(t){return new Date(t).toLocaleTimeString('en-GB',{timeZone:'Asia/Dubai',hour:'2-digit',minute:'2-digit'});}
    var msg=(gps?'GPS snapshot (accuracy about '+Math.ceil(NAV.accuracy)+' m) at ':'Illustrative ETA if leaving at ')+time(now)+' UAE time. Destination: '+st.to.name+'. Estimated arrival '+time(+now+60000*mins)+' UAE time.'+(gps?' https://maps.google.com/?q='+gps.join(','):'');
    if(openD)closeDlg();
    panel('Share an estimate','<p>'+esc(msg)+'</p><p>One-time message only. No live tracking.</p><a class="pill" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text='+encodeURIComponent(msg)+'">Review in WhatsApp</a>');
  }
  function locate(){
    if(!NAV)return;
    var ll=NAV.fix, line='No current GPS fix. Preview positions are simulated.';
    if(ll && NAV.mode==='gps' && Date.now()-NAV.fixTime<30000){
      var near=LANDMARKS.map(function(x){return {name:x.name,d:haversine(ll[0],ll[1],x.lat,x.lon)};}).sort(function(a,b){return a.d-b.d;})[0];
      line='GPS accuracy about '+Math.ceil(NAV.accuracy)+' m. '+(near.d<1000?fmtDist(near.d)+' straight line from '+near.name:'No nearby landmark in the local list. Coordinates '+ll.map(function(x){return x.toFixed(5);}).join(', '));
    }
    $('positionText').textContent=line; if(st.a11y.voice)say(line);
  }
  function report(){
    panel('Flag an issue','<label>What changed?<select id="issue"><option>No ramp</option><option>Broken pavement</option><option>Bench removed</option></select></label><label>Where on this walk?<input id="spot" placeholder="Street or landmark"></label><button class="pill" id="copyIssue">Prepare report</button><p id="draft" role="status"></p>');
    $('copyIssue').onclick=function(){
      var msg=$('issue').value+' near '+$('spot').value+' on the route to '+st.to.name+'. Please verify.';
      $('draft').textContent=msg+' — Draft only. No map changes.';
      if(navigator.share)navigator.share({text:msg}).catch(function(){});
    };
  }
  function renderPlanner(R,i,deg){
    var pk=R.pk, f=pk.info[i], r=R.routes[i], fail=f.failures.length, ar=arabic;
    function t(en,a){return ar?a:en;}
    var ids=[pk.shortIdx,pk.safeIdx];
    function row(label,get){
      return '<tr><th scope="row">'+label+'</th>'+ids.map(function(k){return '<td>'+get(R.routes[k].prof,pk.info[k])+'</td>';}).join('')+'</tr>';
    }
    var msg=pk.noMatch?t('No route found within your limits','لم نجد مساراً ضمن حدودك'):fail?t('Outside your limits','يتجاوز حدودك'):t('Selected walk','المسار المختار');
    $('summary').dir=ar?'rtl':'ltr'; $('summary').lang=ar?'ar':'en';
    $('summary').innerHTML='<div class="strip"><button class="pill" id="scenario" aria-pressed="'+future+'">'+t('2056 scenario','سيناريو ٢٠٥٦')+'</button><button class="pill" id="depth" aria-pressed="'+raised+'">'+t('Raised buildings','مبانٍ مجسّمة')+'</button></div>'+
      (future?'<p class="notice">'+t('What if air temperature rose 2°C? Humidity and streets unchanged. Illustration only.','افتراض زيادة درجتين مع ثبات الرطوبة والشوارع. مثال توضيحي فقط.')+'</p>':'')+
      '<p class="ends">'+(R.demo?'Fictional district · ':'')+esc(st.from.name)+' → '+esc(st.to.name)+'</p><h2>'+msg+'</h2>'+
      (fail?'<p class="notice">'+esc(f.failures.join(' · '))+'. '+t('Try a shorter walk, a closer drop-off or accessible transport.','جرّب نقطة نزول أقرب أو وسيلة نقل مهيأة.')+'</p>':'')+
      '<table><caption>'+t('Route estimates','تقديرات المسار')+'</caption><thead><tr><th></th><th scope="col">'+t('Fastest','الأسرع')+'</th><th scope="col">'+(pk.noMatch?'—':t('Darb','درب'))+'</th></tr></thead><tbody>'+
      row(t('Minutes','الدقائق'),function(p,j){return r1(j.time);})+
      row(t('Distance','المسافة'),function(p){return Math.ceil(p.lenM)+' m';})+
      row(t('Sun · min','الشمس بالدقائق'),function(p,j){return deg?'?':r1(j.strain.sunMin);})+
      row(t('Shade','الظل'),function(p){return deg?'?':r0(100*p.shadeFrac)+'%';})+
      row(t('Rest places','أماكن الراحة'),function(p){return deg?'?':p.stops.length;})+
      row(t('Bench gap','بين المقاعد'),function(p){return deg?'?':Math.ceil(p.benchGap)+' m';})+
      '</tbody></table><p>'+t('Heat','الحرارة')+' · '+r0(R.env.temp)+'°C · '+esc(W.PROMPTS[R.cmp.level][ar?'ar':'en'])+'</p>'+
      '<p class="notice">'+t('Kerbs, crossings and access are unverified. GPS cannot detect obstacles. Keep using your mobility aids.','الأرصفة والمعابر غير مؤكدة. لا يكشف GPS العوائق. استمر باستخدام وسائل المساعدة.')+'</p>'+
      '<button class="pill" id="later">'+t('Check later times','ابحث عن وقت لاحق')+'</button> <button class="pill" id="flag">'+t('Report issue','إبلاغ')+'</button> <button class="pill" id="sendEta">'+t('Share ETA','شارك وقت الوصول')+'</button><p id="airResult" role="status"></p>';
    if(pk.noMatch) $('summary').querySelectorAll('td:last-child').forEach(function(c){c.textContent='—';});
    $('scenario').onclick=function(){future=!future;recompute();$('scenario').focus();};
    $('depth').onclick=function(){raised=!raised;this.setAttribute('aria-pressed',String(raised));drawMap();};
    $('later').onclick=function(){
      var h=later(R);
      if(h==null){toast('No better match found through 7 pm. Try accessible transport.');return;}
      this.textContent='Try '+fmtH(h)+' · recheck route';this.onclick=function(){st.hour=h;recompute();$('later').focus();};
    };
    $('flag').onclick=report; $('sendEta').onclick=share; $('sendEta').hidden=!!fail||future||R.demo;
    if(!deg && !fail){
      var box=document.createElement('details');
      box.innerHTML='<summary>Learn my preferences · '+ratings.length+' ratings</summary><p>Rate this route for this session. After three distinct examples, a nearest-neighbour model gently adjusts ranking within your limits. No medical prediction.</p><button id="like" class="pill">Fits me</button> <button id="avoid" class="pill">Poor fit</button> <button id="clearRatings" class="pill">Reset</button>';
      $('summary').appendChild(box);
      function rate(y){
        ratings=ratings.filter(function(x){return x.x.join()!==f.features.join();});
        if(y==null) ratings=[]; else ratings.push({x:f.features,y:y});
        recompute();$('limitOpen').focus();toast(ratings.length+' examples. '+(ratings.length>=3?'Preference learning active.':'Rate three distinct routes to activate.'));
      }
      $('like').onclick=function(){rate(1);};$('avoid').onclick=function(){rate(0);};$('clearRatings').onclick=function(){rate(null);};
    }
    $('directions').innerHTML=R.legs.map(function(l){return '<li>'+esc(l.title)+' · '+fmtDist(l.start)+' from start</li>';}).join('');
    $('t-start').disabled=!!fail;
    $('t-start').querySelector('strong').textContent=t('Preview route','معاينة المسار');
    $('t-start-sub').textContent=fail?'Choose a matching option':r.steps && r.steps.length?'Step-by-step directions':'Exposure preview only · no turn data';
    $('route-card').hidden=!!fail;
    $('t-say').disabled=!!fail; $('t-time').disabled=!!fail; $('timechart').hidden=!!fail || $('t-time').getAttribute('aria-expanded')!=='true'; document.querySelector('details.more').hidden=!!fail;
    $('others').hidden=false; $('t-others').setAttribute('aria-expanded','true');
    if(breathe && !R.demo){
      var el=$('airResult');el.textContent='Checking regional air quality…';
      fetchJSON('https://air-quality-api.open-meteo.com/v1/air-quality?latitude='+st.from.lat.toFixed(1)+'&longitude='+st.from.lon.toFixed(1)+'&current=us_aqi,dust',{},6000).then(function(x){
        var a=x.current;if(!Number.isFinite(a.us_aqi))throw Error();
        el.textContent='CAMS / Open-Meteo · area now, US AQI '+a.us_aqi+(a.us_aqi>100?' · elevated':'')+' · dust '+(a.dust==null?'unknown':a.dust+' µg/m³')+'. Road type is a traffic proxy.';
      }).catch(function(){el.textContent='Air data unavailable. Road preference still applies to local graph routes.';});
    }
  }
  function init() {
    $('sample').onclick=function(){startExample(4);};
    $('audio').onclick=function(){
      st.a11y.voice=true;delete st.auto.voice;applyA11y();
      $('t-speak').focus();say('Audio enabled. Choose Speak to say a destination or Pick a place to type. Directions cannot detect obstacles or verify crossings.');
    };
    $('city').onclick=function(){insights();if($('tryCity'))$('tryCity').onclick=function(){$('tools').close();startExample(4);};};
    $('arabic').onclick=function(){
      arabic=!arabic;st.lang=arabic?'ar':'en';this.textContent=arabic?'English':'العربية';
      ['Plan a walk','Choose a destination or try a route without sharing your location.','Try a July walk','Audio first','Personal limits','Written directions','City insights'].forEach(function(v,i){
        document.querySelector(['.intro h2','.intro p','#sample','#audio','#limitOpen','#itinerary summary','#city'][i]).textContent=arabic?['خطط لمشوارك','اختر وجهتك أو جرّب مساراً دون مشاركة موقعك','تجربة شهر يوليو','الإرشاد الصوتي','الحدود الشخصية','التعليمات المكتوبة','تحليل المدينة'][i]:v;
      });
      document.querySelector('.intro').dir=arabic?'rtl':'ltr';
      if(st.res && st.sel!=null)renderResults();
      toast(arabic?'ملخص الرحلة بالعربية. إرشادات التنقل بالإنجليزية.':'English summary');
    };
    $('limitOpen').onclick=$('needLimits').onclick=limitPanel;
    $('where').onclick=locate;$('shareNow').onclick=share;
    $('nearby').onclick=function(){closeDlg();$('nv-rest').click();};
    document.querySelector('.skip').onclick=function(e){e.preventDefault();var dest=$('right').offsetWidth?$('right'):$('h1');dest.focus();};
    document.querySelector('.nav').appendChild($('fab'));

    var tr = /^#try-(\d)$/.exec(location.hash);
    if (tr || !location.hash || location.hash === '#') { history.replaceState(null, '', '#home'); }
    initMap(); bindUI(); bindBot(); bindNav();
    var had = loadProfile(); loadA11y(); bindHealth();
    applyNeedsToDisplay();
    syncControls(); renderNotes(); loadWx(); show();
    if ('serviceWorker' in navigator && location.protocol === 'https:') { navigator.serviceWorker.register('sw.js').catch(function () { /* works without it */ }); }
    fetchJSON('data/real-walks.json', {}, 8000).then(function (j) { $('rw-a').textContent = j.sun[0].toFixed(1); $('rw-b').textContent = j.sun[1].toFixed(1) + ' minutes'; $('rw-c').textContent = Math.round(j.time[1] - j.time[0]); }, function () { /* the written numbers stay */ });
    mapIndex(); if(location.hash==='#route' && !st.res) startExample(0,true); if (tr && EXAMPLES[+tr[1]]) { startExample(+tr[1]); }
    window.__darb = { st: st, compute: compute, startExample: startExample, health: applyHealth, setPlace: setPlace };
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
