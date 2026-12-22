/* Safe ETA, Walkers tab. Uses SafeWalk (model) and SafeUI (shared helpers from app.js). */
(function () {
  'use strict';
  var S = window.SafeETA, W = window.SafeWalk, U = window.SafeUI;
  var $ = function (id) { return document.getElementById(id); };
  var esc = U.esc, r0 = U.r0, r1 = U.r1, svgEl = U.svgEl;
  var MONTH_IDX = { Jan: 0, Mar: 2, May: 4, Jul: 6, Oct: 9, Dec: 11 };
  var PRESETS = [
    { age: 'older', sens: 1, month: 'Jul', hour: 14, accept: 8, from: '0,0', to: '6,4', live: ['marina', 'corniche'] },
    { age: 'older', sens: 1, month: 'Dec', hour: 14, accept: 8, from: '0,0', to: '6,4', live: ['marina', 'corniche'] },
    { age: 'mobility', sens: 1, month: 'Oct', hour: 16, accept: 8, from: '0,1', to: '6,3', live: ['marina', 'corniche'] },
    { age: 'child', sens: 0, month: 'May', hour: 13, accept: 6, from: '1,4', to: '5,0', live: ['marina', 'corniche'] }
  ];
  var LIVE = { marina: { name: 'Marina Mall', lat: 24.4760, lon: 54.3226 }, corniche: { name: 'Corniche, Abu Dhabi', lat: 24.4756, lon: 54.3320 } };
  var w = { from: 0, to: 0, fromLL: null, toLL: null, hour: 14, month: 'Jul', age: 'older', sens: 1, accept: 8, wx: 'month', lang: 'en', res: null, token: 0, nextPick: 'from', cache: {}, sel: 0, view: 'one', layers: { shadow: true, rest: true, steps: true, cover: true, trees: true }, prev: 0, focus: null, vb: null, base: null, tripKey: '', needFit: true, dragged: false, all: null, A: null };
  var map = null, layers = [], mkP, mkD, built = false, svg = null;

  function init() {
    var d = W.district(), i, o;
    ['w-from', 'w-to'].forEach(function (id) { d.nodes.forEach(function (n, k) { o = document.createElement('option'); o.value = k; o.textContent = n.name; $(id).appendChild(o); }); });
    Object.keys(MONTH_IDX).forEach(function (m) { o = document.createElement('option'); o.value = m; o.textContent = S.MONTH_NAMES[m]; $('w-month').appendChild(o); });
    $('w-from').onchange = function () { w.from = +this.value; update(); };
    $('w-to').onchange = function () { w.to = +this.value; update(); };
    $('w-age').onchange = function () { w.age = this.value; update(); };
    $('w-sens').onchange = function () { w.sens = +this.value; update(); };
    $('w-month').onchange = function () { w.month = this.value; update(); };
    $('w-hour').oninput = function () { w.hour = +this.value; update(); };
    $('w-accept').oninput = function () { w.accept = +this.value; update(); };
    $('ww-live').onclick = function () { w.wx = 'live'; update(); };
    $('ww-month').onclick = function () { w.wx = 'month'; update(); };
    Array.prototype.forEach.call(document.querySelectorAll('[data-wpreset]'), function (b) { b.onclick = function () { preset(+b.getAttribute('data-wpreset')); }; });
    U.bindSearch('wi-from', 'wl-from', 'from', function (which, it) { setLive(which, it.lat, it.lon, it.name); });
    U.bindSearch('wi-to', 'wl-to', 'to', function (which, it) { setLive(which, it.lat, it.lon, it.name); });
    $('btn-wbench').onclick = bench;
    var notes = $('iv-notes');
    try { notes.value = localStorage.getItem('safeeta-interview') || ''; } catch (e) { /* storage unavailable */ }
    notes.oninput = function () { try { localStorage.setItem('safeeta-interview', notes.value); } catch (e) { /* storage unavailable */ } };
    $('btn-ivcopy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(notes.value) : Promise.reject()).then(function () { $('iv-msg').textContent = 'Copied.'; }, function () { $('iv-msg').textContent = 'Copy blocked here.'; }); };
    U.onMode(function (m) { if (m === 'live') { w.wx = 'month'; w.fromLL = LIVE.marina; w.toLL = LIVE.corniche; $('wi-from').value = LIVE.marina.name; $('wi-to').value = LIVE.corniche.name; U.loadLeaflet().then(function () { initLive(); update(); }); } else { update(); } });
    preset(0, true);
    drawBase();
    bindExplore();
    update();
  }

  function preset(i, silent) {
    var p = PRESETS[i], a = p.from.split(','), b = p.to.split(','), d = W.district();
    w.age = p.age; w.sens = p.sens; w.month = p.month; w.hour = p.hour; w.accept = p.accept; w.from = d.id[p.from]; w.to = d.id[p.to];
    if (U.mode() === 'live') { w.fromLL = LIVE[p.live[0]]; w.toLL = LIVE[p.live[1]]; $('wi-from').value = w.fromLL.name; $('wi-to').value = w.toLL.name; w.wx = 'month'; }
    Array.prototype.forEach.call(document.querySelectorAll('[data-wpreset]'), function (bt, k) { bt.classList.toggle('on', k === i); });
    if (!silent) { update(); }
  }
  function unmarkPresets() { Array.prototype.forEach.call(document.querySelectorAll('[data-wpreset]'), function (b) { b.classList.remove('on'); }); }
  function labels() {
    $('w-age').value = w.age; $('w-sens').value = w.sens; $('w-month').value = w.month; $('w-hour').value = w.hour; $('w-accept').value = w.accept;
    $('w-from').value = w.from; $('w-to').value = w.to;
    $('w-hour-out').textContent = S.fmtTime(w.hour); $('w-accept-out').textContent = w.accept + ' min';
    $('ww-live').setAttribute('aria-pressed', w.wx === 'live'); $('ww-month').setAttribute('aria-pressed', w.wx === 'month');
    $('wf-month').style.display = (U.mode() === 'live' && w.wx === 'live') ? 'none' : '';
  }
  function person() { return { age: w.age, sens: w.sens }; }

  function sunFor(lat, lon) {
    var now = new Date(Date.now() + 4 * 3600000);
    if (U.mode() === 'live' && w.wx === 'live') { return W.sunFor(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), w.hour, lat, lon); }
    return W.sunFor(2026, MONTH_IDX[w.month], 15, w.hour, lat, lon);
  }
  function compass(az) { return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(az / 45) % 8]; }

  // ---------------------------------------------------------------- compute
  function update() {
    labels();
    if (U.mode() === 'live') { return updateLive(); }
    var d = W.district(), sun = sunFor(W.DIST.lat, W.DIST.lon), env = S.climate(w.hour, w.month);
    if (w.from === w.to) { $('w-card-short').innerHTML = $('w-card-safe').innerHTML = ''; $('w-delta').innerHTML = '<p class="note">Choose two different places.</p>'; $('w-reasons').innerHTML = ''; return; }
    var routes = W.districtRoutes(w.from, w.to, sun, person(), env);
    var cmp = W.compareWalk(env, sun, person(), routes, w.accept);
    cmp.routes = routes;
    w.res = cmp;
    render(cmp, 'Typical ' + S.MONTH_NAMES[w.month] + ' profile; invented district, real sun position');
    afterCompute(cmp);
    $('w-quality').textContent = 'Simulation: the district, its buildings, trees and rest places are invented. Only the sun position and heat index are real.';
  }

  function busy(on) { $('w-busy').hidden = !on; }
  function updateLive() {
    if (!w.fromLL || !w.toLL) { return; }
    var tok = ++w.token, key = w.fromLL.lat.toFixed(4) + ',' + w.fromLL.lon.toFixed(4) + '>' + w.toLL.lat.toFixed(4) + ',' + w.toLL.lon.toFixed(4);
    busy(true);
    var dp = w.cache[key] ? Promise.resolve(w.cache[key]) : U.getJSON('/api/walk?from=' + w.fromLL.lat + ',' + w.fromLL.lon + '&to=' + w.toLL.lat + ',' + w.toLL.lon).then(function (j) { w.cache[key] = j; return j; });
    var wp = w.wx === 'live' ? U.getJSON('/api/weather?lat=' + w.toLL.lat + '&lon=' + w.toLL.lon + '&hour=' + w.hour).then(function (x) { return { env: S.envFrom(x.temp, x.rh, 'live'), label: 'Open-Meteo forecast for today at ' + S.fmtTime(w.hour) }; })
      .catch(function () { return { env: S.climate(w.hour, w.month), label: 'Weather unavailable: typical ' + S.MONTH_NAMES[w.month], fell: true }; })
      : Promise.resolve({ env: S.climate(w.hour, w.month), label: 'Typical ' + S.MONTH_NAMES[w.month] + ' profile' });
    Promise.all([dp, wp]).then(function (res) {
      if (tok !== w.token) { return; }
      var data = res[0], we = res[1], pj = W.projector(w.fromLL.lat, w.fromLL.lon), scene = W.sceneFromServer(data.features, pj), sun = sunFor(w.fromLL.lat, w.fromLL.lon);
      var routes = data.routes.map(function (r) {
        var pts = r.coords.map(function (c) { return pj.fwd(c[0], c[1]); });
        return { pts: pts, coords: r.coords, prof: W.routeProfile(pts, scene, sun) };
      });
      var cmp = W.compareWalk(we.env, sun, person(), routes, w.accept);
      cmp.routes = routes; cmp.pj = pj; cmp.scene = scene; cmp.data = data;
      w.res = cmp;
      render(cmp, we.label + (data.stale ? '; saved copy of walking data' : ''));
      afterCompute(cmp);
      var q = data.quality, pct = q.buildings ? Math.round(100 * q.with_height / q.buildings) : 0;
      $('w-quality').textContent = 'Map data near this walk: ' + q.buildings + ' buildings (' + pct + '% have a height in OpenStreetMap; the rest are assumed 12 m), ' + q.trees + ' trees, ' + q.rest_places + ' places to rest or cool down. Missing map data means missing shade or rest places, so treat results as an estimate.';
      U.banner(data.degraded ? data.degraded : (we.fell ? 'Live weather could not be reached, so a typical monthly profile is used.' : (data.stale ? 'No connection: showing saved walking data.' : '')));
      busy(false);
    }).catch(function (e) { if (tok !== w.token) { return; } busy(false); U.banner('Could not plan this walk (' + e.message + ').'); });
  }

  // ---------------------------------------------------------------- results
  function card(title, r, cls, idx) {
    var p = r.prof, s = r.strain;
    return '<h3>' + title + '</h3><div class="big">' + r0(r.time) + '<small>min walk</small></div><p class="sub">' + r1(p.lenM / 1000) + ' km at this person\'s pace</p>' +
      '<dl class="kv"><dt>In shade</dt><dd class="' + (p.shadeFrac > 0.6 ? 'good' : (p.shadeFrac < 0.3 ? 'bad' : '')) + '">' + r0(100 * p.shadeFrac) + '%</dd>' +
      '<dt>Longest stretch in sun</dt><dd class="' + (p.longestSunM > 250 ? 'bad' : '') + '">' + r0(p.longestSunM) + ' m</dd>' +
      '<dt>Places to rest on the way</dt><dd>' + p.stops.length + '</dd><dt>Longest gap between them</dt><dd>' + r0(p.maxGapM) + ' m</dd></dl>' +
      U.gauge(s.score, s.label, 'Heat strain');
  }
  function render(c, src) {
    var e = c.env, s = c.sun;
    $('w-env').innerHTML =
      '<div class="env-item"><small>Temperature</small><b>' + r0(e.temp) + '&deg;C</b></div><div class="env-item"><small>Humidity</small><b>' + r0(e.rh) + '%</b></div>' +
      '<div class="env-item"><small>Heat index (shade)</small><b>' + r0(e.hi) + '&deg;C</b></div>' +
      '<div class="env-item"><small>Band</small><span class="band ' + U.bandClass(e.band) + '">' + e.band + '</span></div>' +
      '<div class="env-item"><small>Sun</small><b>' + (s.el < 0 ? 'Down' : r0(s.el) + '&deg; high') + '</b></div>' +
      '<div class="env-item"><small>Sun comes from</small><b style="font-size:16px">' + (s.el < 0 ? '-' : compass(s.az)) + '</b></div>' +
      '<div class="src">' + esc(src) + '. Heat index is a shade value; open sun adds to it.</div>';
    $('w-card-short').innerHTML = card('Shortest walk', c.short, 'fast');
    $('w-card-safe').innerHTML = card(c.same ? 'Shade-first walk (same route)' : 'Shade-first walk', c.safe, 'safe');
    $('w-delta').innerHTML = '<div class="dstats"><div class="dstat"><small>Extra walking</small><b class="up">' + (c.extraMin > 0.4 ? '+' + r0(c.extraMin) : '0') + ' min</b></div>' +
      '<div class="dstat"><small>Heat strain</small><b class="down">' + (c.cut > 0 ? '&minus;' + c.cut : '0') + '%</b></div></div><div class="rider ' + c.level + '" id="w-rider"></div>';
    rider();
    $('w-reasons').innerHTML = c.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
  }
  function rider() {
    var el = $('w-rider'); if (!el || !w.res) { return; }
    var l = w.lang, rtl = l === 'ar' || l === 'ur', names = { en: 'EN', ar: '\u0639\u0631\u0628\u064a', ur: '\u0627\u0631\u062f\u0648', hi: '\u0939\u093f\u0928\u094d\u0926\u0940' };
    el.innerHTML = '<div class="rh"><small>Advice for the walker</small><div class="langs" role="group" aria-label="Language">' +
      Object.keys(names).map(function (k) { return '<button type="button" data-l="' + k + '" aria-pressed="' + (k === l) + '">' + names[k] + '</button>'; }).join('') + '</div></div>' +
      '<p lang="' + l + '" dir="' + (rtl ? 'rtl' : 'ltr') + '">' + esc(W.PROMPTS[w.res.level][l]) + '</p>' + (l !== 'en' ? '<div class="draft">Machine draft. Have a native speaker check it before real use.</div>' : '');
    Array.prototype.forEach.call(el.querySelectorAll('[data-l]'), function (b) { b.onclick = function () { w.lang = b.getAttribute('data-l'); rider(); }; });
  }

  // ---------------------------------------------------------------- route explorer (shared by both maps)
  var PEOPLE = [
    { key: 'adult', name: 'Adult', color: '#5b6b76', sens: 0, wt: 16 },
    { key: 'older', name: 'Older adult', color: '#0b7a75', sens: 1, wt: 12 },
    { key: 'mobility', name: 'Reduced mobility', color: '#7c4dbd', sens: 1, wt: 8 },
    { key: 'child', name: 'Child', color: '#d9730d', sens: 0, wt: 4 }
  ];
  var REFNAME = { bench: 'Bench', shelter: 'Shelter', mall: 'Mall, cool inside', cafe: 'Cafe, cool inside', park: 'Park', cool: 'Cool place', water: 'Water point' };
  function ord(n) { return n + (n === 1 ? 'st' : (n === 2 ? 'nd' : (n === 3 ? 'rd' : 'th'))); }
  function clampN(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  function allPeople(c) {
    var live = U.mode() === 'live';
    return PEOPLE.map(function (p) {
      var per = { age: p.key, sens: p.key === w.age ? w.sens : p.sens };
      var routes = live ? c.routes : W.districtRoutes(w.from, w.to, c.sun, per, c.env);
      var pk = W.pickWalk(routes, c.env, c.sun, per, w.accept);
      return { key: p.key, name: p.name, color: p.color, wt: p.wt, person: per, routes: routes, idx: pk.safeIdx, info: pk.info[pk.safeIdx], shortInfo: pk.info[pk.shortIdx] };
    });
  }
  var edgeSteps = null;
  function stepsOn(r) {
    if (!r.path || U.mode() === 'live') { return null; }
    var d = W.district(), n = 0, i;
    if (!edgeSteps) { edgeSteps = {}; d.edges.forEach(function (e) { edgeSteps[Math.min(e.a, e.b) + '-' + Math.max(e.a, e.b)] = e.steps; }); }
    for (i = 0; i < r.path.length - 1; i++) { if (edgeSteps[Math.min(r.path[i], r.path[i + 1]) + '-' + Math.max(r.path[i], r.path[i + 1])]) { n++; } }
    return n;
  }
  function shadeIn(r, a, b) {
    var num = 0, den = 0;
    r.prof.samples.forEach(function (q) { var lo = Math.max(a, q.at - q.len / 2), hi = Math.min(b, q.at + q.len / 2); if (hi > lo) { num += q.s * (hi - lo); den += hi - lo; } });
    return den > 0 ? num / den : 1;
  }
  function legsFor(r) {
    var legs = [], i, cum = 0;
    if (r.path && U.mode() !== 'live') {
      var d = W.district(), lastKey = null, hx = 0, hy = 0;
      for (i = 0; i < r.path.length - 1; i++) {
        var a = d.nodes[r.path[i]], b = d.nodes[r.path[i + 1]], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), horiz = Math.abs(dx) > Math.abs(dy);
        var dir = horiz ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'north' : 'south'), street = horiz ? W.DIST.avenues[a.j] : ord(a.i + 1) + ' St', key = dir + '|' + street;
        var st = !!edgeStep(r.path[i], r.path[i + 1]);
        if (key === lastKey) { var L0 = legs[legs.length - 1]; L0.endM += len; L0.steps += st ? 1 : 0; }
        else {
          var turn = '';
          if (legs.length) { var cr = hx * dy - hy * dx; turn = cr > 0 ? 'Turn left' : 'Turn right'; }
          legs.push({ text: (legs.length ? turn + ' onto ' : 'Head ' + dir + ' on ') + street + (legs.length ? ', heading ' + dir : ''), startM: cum, endM: cum + len, steps: st ? 1 : 0 });
          lastKey = key;
        }
        hx = dx; hy = dy; cum += len;
      }
    } else {
      var runs = [], cur = null;
      r.prof.samples.forEach(function (q) {
        var sh = q.s >= 0.5, s0 = q.at - q.len / 2, s1 = q.at + q.len / 2;
        if (!cur || cur.sh !== sh) { cur = { sh: sh, startM: s0, endM: s1 }; runs.push(cur); } else { cur.endM = s1; }
      });
      var merged = [];
      runs.forEach(function (x) {
        var last = merged[merged.length - 1];
        if (last && (x.endM - x.startM < 30 || last.sh === x.sh)) { last.endM = x.endM; if (x.endM - x.startM >= 30) { last.sh = x.sh; } }
        else { merged.push({ sh: x.sh, startM: x.startM, endM: x.endM }); }
      });
      merged.forEach(function (x) { legs.push({ text: x.sh ? 'Keep going, mostly in shade' : 'Cross a sunny stretch', startM: x.startM, endM: x.endM, steps: 0 }); });
    }
    legs.forEach(function (g) {
      g.shade = shadeIn(r, g.startM, g.endM);
      g.rests = r.prof.stops.filter(function (s) { return s.at >= g.startM - 0.5 && s.at < g.endM; });
    });
    return legs;
  }
  function edgeStep(a, b) { stepsOn({ path: [a, b] }); return edgeSteps && edgeSteps[Math.min(a, b) + '-' + Math.max(a, b)]; }

  function posAt(r, m) {
    var pts = r.pts, cum = 0, i, dd;
    for (i = 0; i < pts.length - 1; i++) {
      dd = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      if (cum + dd >= m || i === pts.length - 2) { var f = dd > 0 ? clampN((m - cum) / dd, 0, 1) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; }
      cum += dd;
    }
    return pts[0];
  }
  function sliceXY(r, a, b) {
    var out = [posAt(r, a)], cum = 0, i;
    for (i = 0; i < r.pts.length - 1; i++) { cum += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]); if (cum > a && cum < b) { out.push(r.pts[i + 1]); } }
    out.push(posAt(r, b)); return out;
  }

  function afterCompute(c) {
    var key = U.mode() === 'live' ? (w.fromLL.lat + ',' + w.fromLL.lon + '>' + w.toLL.lat + ',' + w.toLL.lon) : (w.from + '>' + w.to);
    if (key !== w.tripKey) { w.tripKey = key; w.vb = null; w.needFit = true; }
    w.sel = c.safeIdx; w.focus = null; w.prev = 0; $('w-prev').value = 0;
    w.all = allPeople(c);
    renderExplore(); redraw();
  }
  function redraw() {
    var c = w.res; if (!c) { return; }
    if (U.mode() === 'live') { if (map) { drawLive(c, c.sun); } } else { drawSim(c, c.sun, W.district()); }
    updatePreview();
  }
  function selectRoute(i) { if (w.dragged) { return; } w.sel = i; w.focus = null; w.prev = 0; $('w-prev').value = 0; renderExplore(); redraw(); }
  function pickPerson(key) { if (w.dragged) { return; } w.age = key; w.view = 'one'; unmarkPresets(); update(); }

  function paintRoutes(c, A) {
    var xy = function (r) { return r.pts.map(function (q) { return A.proj(q[0], q[1]); }); };
    if (w.view === 'all' && w.all) {
      w.all.slice().sort(function (a, b) { return b.wt - a.wt; }).forEach(function (p) { A.line(xy(p.routes[p.idx]), { color: '#fff', weight: p.wt + 4, opacity: 0.8 }); A.line(xy(p.routes[p.idx]), { color: p.color, weight: p.wt, opacity: 0.95 }, function () { pickPerson(p.key); }); });
      A.makeDot(); return;
    }
    c.routes.forEach(function (r, i) {
      if (i === w.sel) { return; }
      A.line(xy(r), i === c.shortIdx ? { color: '#0e1e2a', weight: 3, dash: '7 6' } : { color: '#8a99a3', weight: 3, opacity: 0.75, dash: '2 6' }, function () { selectRoute(i); });
    });
    var R = c.routes[w.sel];
    A.line(xy(R), { color: '#fff', weight: 12, opacity: 0.9 });
    segs(R.prof.samples, function (q) { return A.proj(q.x, q.y); }, function (pts, shaded) { A.line(pts, { color: shaded ? '#0b7a75' : '#d99a00', weight: 7 }); });
    if (w.focus) { A.line(sliceXY(R, w.focus.a, w.focus.b).map(function (q) { return A.proj(q[0], q[1]); }), { color: '#2563eb', weight: 11, opacity: 0.85 }); }
    A.makeDot();
  }

  // ----- the panel under the map
  function renderExplore() {
    var c = w.res, el = $('w-explore'); if (!c || !el) { return; }
    var h = '<div class="ex-head"><h2>Explore the routes</h2><p class="note">' + (w.view === 'all' ? 'Each person\'s best route for this trip, drawn on the map. Click a row, or a line on the map, to open that person\'s routes.' : 'Every candidate route for this person. Click one, here or on the map, to see it step by step.') + '</p></div>';
    if (w.view === 'all') {
      h += '<div class="ppl">' + w.all.map(function (p) {
        var r = p.routes[p.idx], st = stepsOn(r), s = p.info.strain;
        return '<button type="button" class="pp" data-p="' + p.key + '"><i class="sw" style="background:' + p.color + '"></i><span class="pp-n"><b>' + p.name + '</b><small>' + (p.key === 'mobility' ? 'avoids steps, needs more rests' : (p.key === 'older' ? 'slower pace, heat counts more' : (p.key === 'child' ? 'shorter, shadier walks' : 'typical pace'))) + '</small></span>' +
          '<span class="pp-v"><b>' + r0(p.info.time) + ' min</b><small>' + r0(100 * r.prof.shadeFrac) + '% shade</small></span><span class="pp-v"><b>' + r0(r.prof.maxGapM) + ' m</b><small>longest gap to rest</small></span>' +
          '<span class="pp-v">' + (st === null ? '<b>n/a</b><small>step data not in map</small>' : '<b>' + (st === 0 ? 'Step-free' : st + ' step' + (st > 1 ? 's' : '')) + '</b><small>on route</small>') + '</span>' +
          '<span class="pp-g ' + s.label.toLowerCase() + '"><b>' + r0(s.score) + '</b><small>' + s.label + '</small></span></button>';
      }).join('') + '</div>';
      var same = w.all.every(function (p) { return p.idx === w.all[0].idx && p.routes[p.idx].path && w.all[0].routes[w.all[0].idx].path && p.routes[p.idx].path.join() === w.all[0].routes[w.all[0].idx].path.join(); });
      if (same) { h += '<p class="note">Everyone gets the same route here. The sun and the buildings leave no better choice for this trip at this time. Try a longer trip or a hotter hour.</p>'; }
      el.innerHTML = h; bindRows(el); return;
    }
    var info = W.pickWalk(c.routes, c.env, c.sun, { age: w.age, sens: w.sens }, w.accept).info, order = c.routes.map(function (r, i) { return i; });
    var mostShade = 0, mostRest = 0; c.routes.forEach(function (r, i) { if (r.prof.shadeFrac > c.routes[mostShade].prof.shadeFrac) { mostShade = i; } if (r.prof.stops.length > c.routes[mostRest].prof.stops.length) { mostRest = i; } });
    order.sort(function (a, b) { return (a === c.safeIdx ? -1 : 0) - (b === c.safeIdx ? -1 : 0) || info[a].time - info[b].time; });
    h += '<div class="rts">' + order.map(function (i) {
      var r = c.routes[i], s = info[i].strain, st = stepsOn(r), tags = [];
      if (i === c.safeIdx) { tags.push('<em class="tg rec">Recommended</em>'); }
      if (i === c.shortIdx) { tags.push('<em class="tg">Shortest</em>'); }
      if (i === mostShade && c.routes.length > 1) { tags.push('<em class="tg">Most shade</em>'); }
      if (i === mostRest && r.prof.stops.length && c.routes.length > 1) { tags.push('<em class="tg">Most rest places</em>'); }
      if (st === 0) { tags.push('<em class="tg ok">Step-free</em>'); } else if (st > 0) { tags.push('<em class="tg bad">' + st + ' step' + (st > 1 ? 's' : '') + '</em>'); }
      return '<button type="button" class="rt" data-r="' + i + '" aria-pressed="' + (i === w.sel) + '"><span class="rt-top"><b>' + r0(info[i].time) + ' min <small>' + r1(r.prof.lenM / 1000) + ' km</small></b><span class="tags">' + tags.join('') + '</span></span>' +
        '<span class="rt-m"><span>' + r0(100 * r.prof.shadeFrac) + '% in shade</span><span>longest sun ' + r0(r.prof.longestSunM) + ' m</span><span>' + r.prof.stops.length + ' rest place' + (r.prof.stops.length === 1 ? '' : 's') + '</span><span>longest gap ' + r0(r.prof.maxGapM) + ' m</span></span>' +
        '<span class="rt-bar ' + s.label.toLowerCase() + '" title="Heat strain ' + r0(s.score) + ' (' + s.label + ')"><i style="width:' + clampN(s.score, 3, 100) + '%"></i><b>Strain ' + r0(s.score) + ' &middot; ' + s.label + '</b></span></button>';
    }).join('') + '</div>';
    if (U.mode() === 'live') { h += '<p class="note">Steps and kerbs are not in the map data used here, so a step-free route is not guaranteed. Check with the person before relying on it.</p>'; }
    var R = c.routes[w.sel], legs = legsFor(R);
    h += '<h3 class="ex-sub">Directions for the selected route</h3><ol class="legs"><li class="lg lg-end"><span class="lg-i">P</span><span class="lg-t"><b>Start</b>' + esc(U.mode() === 'live' ? w.fromLL.name : W.district().nodes[w.from].name) + '</span></li>';
    legs.forEach(function (g, k) {
      h += '<li class="lg"><button type="button" data-g="' + k + '"><span class="lg-i ' + (g.shade >= 0.5 ? 'sh' : 'su') + '"></span><span class="lg-t"><b>' + esc(g.text) + '</b><small>' + r0(g.endM - g.startM) + ' m &middot; ' + r0(100 * g.shade) + '% in shade' + (g.steps ? ' &middot; <span class="bad">' + g.steps + ' stepped crossing' + (g.steps > 1 ? 's' : '') + '</span>' : '') + '</small>' +
        g.rests.map(function (s) { return '<small class="rest">Rest: ' + (REFNAME[s.type] || 'Place to rest') + ', ' + r0(s.at) + ' m from the start</small>'; }).join('') + '</span></button></li>';
    });
    h += '<li class="lg lg-end"><span class="lg-i">D</span><span class="lg-t"><b>Arrive</b>' + esc(U.mode() === 'live' ? w.toLL.name : W.district().nodes[w.to].name) + '</span></li></ol>';
    h += '<div class="prev"><label for="w-prev2">Preview the walk</label><input id="w-prev2" type="range" min="0" max="100" step="1" value="' + w.prev + '"><output id="w-prev-out" aria-live="off"></output></div>';
    el.innerHTML = h; bindRows(el);
    $('w-prev2').oninput = function () { w.prev = +this.value; $('w-prev').value = w.prev; updatePreview(); };
  }
  function bindRows(el) {
    Array.prototype.forEach.call(el.querySelectorAll('[data-r]'), function (b) { b.onclick = function () { selectRoute(+b.getAttribute('data-r')); }; });
    Array.prototype.forEach.call(el.querySelectorAll('[data-p]'), function (b) { b.onclick = function () { pickPerson(b.getAttribute('data-p')); }; });
    Array.prototype.forEach.call(el.querySelectorAll('[data-g]'), function (b) { b.onclick = function () { focusLeg(+b.getAttribute('data-g')); }; });
  }
  function focusLeg(k) {
    var R = w.res.routes[w.sel], g = legsFor(R)[k]; if (!g) { return; }
    w.focus = { a: g.startM, b: g.endM };
    Array.prototype.forEach.call(document.querySelectorAll('.legs [data-g]'), function (b) { b.classList.toggle('on', +b.getAttribute('data-g') === k); });
    redraw(); fitTo(sliceXY(R, g.startM, g.endM));
  }
  function updatePreview() {
    var c = w.res; if (!c || w.view === 'all' || !c.routes[w.sel]) { return; }
    var R = c.routes[w.sel], m = R.prof.lenM * w.prev / 100, out = $('w-prev-out'), A = w.A;
    if (A && A.moveDot) { A.moveDot(w.prev > 0 ? posAt(R, m) : null); }
    if (!out) { return; }
    if (w.prev === 0) { out.textContent = 'Drag to walk the route and see what is ahead.'; return; }
    var cur = null, i, nextRest = null, change = null;
    for (i = 0; i < R.prof.samples.length; i++) { var q = R.prof.samples[i]; if (q.at + q.len / 2 >= m) { cur = q; break; } }
    cur = cur || R.prof.samples[R.prof.samples.length - 1];
    R.prof.stops.forEach(function (s) { if (s.at > m && (!nextRest || s.at < nextRest.at)) { nextRest = s; } });
    for (i = 0; i < R.prof.samples.length; i++) { var q2 = R.prof.samples[i]; if (q2.at > m && (q2.s >= 0.5) !== (cur.s >= 0.5)) { change = q2.at - m; break; } }
    out.textContent = r0(m) + ' m in, ' + r0(R.prof.lenM - m) + ' m to go. ' + (cur.s >= 0.5 ? 'You are in shade' : 'You are in direct sun') + (change !== null ? ', ' + (cur.s >= 0.5 ? 'sun' : 'shade') + ' in ' + r0(change) + ' m' : ', and it stays that way to the end') + '. ' + (nextRest ? 'Next rest: ' + (REFNAME[nextRest.type] || 'place to rest').toLowerCase() + ' in ' + r0(nextRest.at - m) + ' m.' : 'No more places to rest ahead.');
  }

  // ----- pan, zoom and layer controls
  function setVB() { if (!w.base) { return; } var v = w.vb || w.base; svg.setAttribute('viewBox', [v.x, v.y, v.w, v.h].join(' ')); }
  function svgPt(ev) { var p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; var m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : { x: 0, y: 0 }; }
  function zoomBy(f, cx, cy) {
    var b = w.base, v = w.vb || b; if (!b) { return; }
    var nw = clampN(v.w * f, b.w / 10, b.w), nh = nw * b.h / b.w;
    if (cx === undefined) { cx = v.x + v.w / 2; cy = v.y + v.h / 2; }
    var nx = clampN(cx - (cx - v.x) * nw / v.w, b.x, b.x + b.w - nw), ny = clampN(cy - (cy - v.y) * nh / v.h, b.y, b.y + b.h - nh);
    w.vb = nw >= b.w - 0.5 ? null : { x: nx, y: ny, w: nw, h: nh }; setVB();
  }
  function fitTo(xy) {
    if (U.mode() === 'live') { if (map && w.A) { map.fitBounds(L.latLngBounds(xy.map(function (q) { return w.A.proj(q[0], q[1]); })).pad(0.6), { maxZoom: 19 }); } return; }
    var b = w.base, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    xy.forEach(function (q) { var p = w.A.proj(q[0], q[1]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, nw = clampN(Math.max(x1 - x0 + 120, (y1 - y0 + 120) * b.w / b.h, 220), 220, b.w), nh = nw * b.h / b.w;
    w.vb = nw >= b.w - 0.5 ? null : { x: clampN(cx - nw / 2, b.x, b.x + b.w - nw), y: clampN(cy - nh / 2, b.y, b.y + b.h - nh), w: nw, h: nh }; setVB();
  }
  function fitRoute() {
    var c = w.res; if (!c) { return; }
    var pts = []; if (w.view === 'all') { w.all.forEach(function (p) { pts = pts.concat(p.routes[p.idx].pts); }); } else { pts = c.routes[w.sel].pts; }
    if (U.mode() === 'live') { fitTo(pts); } else { w.vb = null; fitTo(pts); }
  }
  function bindExplore() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-wlayer]'), function (b) { b.onclick = function () { var k = b.getAttribute('data-wlayer'); w.layers[k] = !w.layers[k]; b.setAttribute('aria-pressed', w.layers[k]); redraw(); }; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-wview]'), function (b) { b.onclick = function () { w.view = b.getAttribute('data-wview'); Array.prototype.forEach.call(document.querySelectorAll('[data-wview]'), function (x) { x.setAttribute('aria-pressed', x === b); }); w.focus = null; renderExplore(); redraw(); }; });
    $('w-zin').onclick = function () { zoomBy(0.6); }; $('w-zout').onclick = function () { zoomBy(1 / 0.6); }; $('w-zfit').onclick = fitRoute;
    svg = $('wsvg');
    svg.addEventListener('wheel', function (ev) { ev.preventDefault(); var p = svgPt(ev); zoomBy(ev.deltaY < 0 ? 0.8 : 1.25, p.x, p.y); }, { passive: false });
    var drag = null;
    svg.addEventListener('pointerdown', function (ev) { if (ev.button !== 0) { return; } var v = w.vb || w.base; drag = { sx: ev.clientX, sy: ev.clientY, v: { x: v.x, y: v.y, w: v.w, h: v.h }, moved: false }; });
    window.addEventListener('pointermove', function (ev) {
      if (!drag) { return; }
      var dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy; if (!drag.moved && Math.hypot(dx, dy) < 5) { return; }
      drag.moved = true; w.dragged = true; if (!w.vb && !w.base) { return; }
      var r = svg.getBoundingClientRect(), sc = Math.min(r.width / drag.v.w, r.height / drag.v.h), b = w.base;
      if (drag.v.w >= b.w - 0.5) { return; }
      w.vb = { x: clampN(drag.v.x - dx / sc, b.x, b.x + b.w - drag.v.w), y: clampN(drag.v.y - dy / sc, b.y, b.y + b.h - drag.v.h), w: drag.v.w, h: drag.v.h }; setVB();
    });
    window.addEventListener('pointerup', function () { if (drag && drag.moved) { setTimeout(function () { w.dragged = false; }, 0); } drag = null; });
    $('w-prev').oninput = function () { w.prev = +this.value; if ($('w-prev2')) { $('w-prev2').value = w.prev; } updatePreview(); };
  }

  // ---------------------------------------------------------------- simulation map (SVG)
  function drawBase() { svg = $('wsvg'); }
  var REF = { mall: 'C', cafe: 'C', bench: 'B', shelter: 'B', park: 'T', cool: 'C', water: 'B' };
  function drawSim(c, sun, d) {
    svg.innerHTML = '';
    var pad = 50, Wd = d.w + pad * 2, Ht = d.h + pad * 2 + 20, L = w.layers;
    w.base = { x: 0, y: 0, w: Wd, h: Ht }; setVB();
    function X(x) { return x + pad; } function Y(y) { return Ht - pad - y; }
    svgEl('rect', { width: Wd, height: Ht, fill: 'var(--bg)' }, svg);
    svgEl('rect', { x: 0, y: Y(-10), width: Wd, height: Ht - Y(-10), fill: 'var(--sea)' }, svg);
    var t = svgEl('text', { x: X(d.w / 2), y: Ht - 14, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }, svg); t.textContent = 'Sea';
    d.edges.forEach(function (e) { var a = d.nodes[e.a], b = d.nodes[e.b]; svgEl('line', { x1: X(a.x), y1: Y(a.y), x2: X(b.x), y2: Y(b.y), stroke: (e.steps && L.steps) ? '#c9b49a' : '#cfd8dc', 'stroke-width': 18, 'stroke-linecap': 'butt' }, svg); });
    if (L.steps) { d.edges.forEach(function (e) { if (e.steps) { var a = d.nodes[e.a], b = d.nodes[e.b]; svgEl('line', { x1: X(a.x), y1: Y(a.y), x2: X(b.x), y2: Y(b.y), stroke: 'var(--warn)', 'stroke-width': 3, 'stroke-dasharray': '2 4' }, svg); var mx = X((a.x + b.x) / 2), my = Y((a.y + b.y) / 2); svgEl('circle', { cx: mx, cy: my, r: 8, fill: 'var(--warn)', stroke: '#fff', 'stroke-width': 1.5 }, svg); var st = svgEl('text', { x: mx, y: my + 3.5, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: '#fff' }, svg); st.textContent = 'S'; } }); }
    if (L.shadow && sun.el >= 5) { var shadows = svgEl('g', { opacity: 0.3 }, svg); d.buildings.forEach(function (b) { svgEl('polygon', { points: W.shadowPoly(b, sun).map(function (q) { return X(q[0]) + ',' + Y(q[1]); }).join(' '), fill: '#0b2a3a' }, shadows); }); }
    d.buildings.forEach(function (b) { svgEl('polygon', { points: b.p.map(function (q) { return X(q[0]) + ',' + Y(q[1]); }).join(' '), fill: 'var(--surface)', stroke: 'var(--muted)', 'stroke-width': 1, opacity: 1 }, svg).appendChild(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'title'), { textContent: 'Building, ' + b.h + ' m tall' })); });
    if (L.trees) { d.trees.forEach(function (q) { svgEl('circle', { cx: X(q[0]), cy: Y(q[1]), r: 3, fill: '#3b9a55', opacity: 0.85 }, svg); }); }
    if (L.cover) { d.covered.forEach(function (l) { svgEl('line', { x1: X(l[0][0]), y1: Y(l[0][1]), x2: X(l[1][0]), y2: Y(l[1][1]), stroke: 'var(--safe)', 'stroke-width': 4, opacity: 0.5 }, svg); }); }
    var A = {
      proj: function (x, y) { return [X(x), Y(y)]; },
      line: function (pts, st, click) {
        var s = pts.map(function (p) { return p.join(','); }).join(' ');
        svgEl('polyline', { points: s, fill: 'none', stroke: st.color, 'stroke-width': st.weight, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: st.opacity === undefined ? 1 : st.opacity, 'stroke-dasharray': st.dash || 'none', 'pointer-events': 'none' }, svg);
        if (click) { var h = svgEl('polyline', { points: s, fill: 'none', stroke: 'transparent', 'stroke-width': Math.max(st.weight + 10, 16), 'stroke-linecap': 'round', style: 'cursor:pointer' }, svg); h.onclick = click; }
      },
      makeDot: function () { w.dotEl = svgEl('circle', { r: 9, fill: '#2563eb', stroke: '#fff', 'stroke-width': 3, 'pointer-events': 'none', style: 'display:none' }, svg); },
      moveDot: function (pt) { if (!w.dotEl) { return; } if (!pt) { w.dotEl.style.display = 'none'; return; } var p = A.proj(pt[0], pt[1]); w.dotEl.setAttribute('cx', p[0]); w.dotEl.setAttribute('cy', p[1]); w.dotEl.style.display = ''; }
    };
    w.A = A;
    paintRoutes(c, A);
    if (L.rest) { d.refuges.forEach(function (r) { var g = svgEl('g', {}, svg); svgEl('circle', { cx: X(r.x), cy: Y(r.y), r: 9, fill: 'var(--surface)', stroke: 'var(--ink)', 'stroke-width': 1.5 }, g); var tx = svgEl('text', { x: X(r.x), y: Y(r.y) + 3.5, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: 'var(--ink)' }, g); tx.textContent = REF[r.type] || 'B'; var tt = document.createElementNS('http://www.w3.org/2000/svg', 'title'); tt.textContent = REFNAME[r.type] || 'Place to rest'; g.appendChild(tt); }); }
    d.nodes.forEach(function (n, k) {
      var g = svgEl('g', { tabindex: 0, role: 'button', 'aria-label': 'Set ' + n.name, style: 'cursor:pointer' }, svg);
      svgEl('circle', { cx: X(n.x), cy: Y(n.y), r: 6, fill: 'var(--surface)', stroke: 'var(--ink)', 'stroke-width': 1.5, opacity: 0.9 }, g);
      var tt = document.createElementNS('http://www.w3.org/2000/svg', 'title'); tt.textContent = n.name; g.appendChild(tt);
      var pick = function () { if (w.dragged) { return; } if (w.nextPick === 'from') { w.from = k; w.nextPick = 'to'; } else { w.to = k; w.nextPick = 'from'; } unmarkPresets(); update(); };
      g.onclick = pick; g.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { pick(); ev.preventDefault(); } };
    });
    [[d.nodes[w.from], 'P', 'var(--warn)'], [d.nodes[w.to], 'D', 'var(--safe)']].forEach(function (m) {
      svgEl('circle', { cx: X(m[0].x), cy: Y(m[0].y), r: 14, fill: m[2], stroke: '#fff', 'stroke-width': 3, 'pointer-events': 'none' }, svg);
      var tx = svgEl('text', { x: X(m[0].x), y: Y(m[0].y) + 5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#fff', 'pointer-events': 'none' }, svg); tx.textContent = m[1];
    });
    W.DIST.avenues.forEach(function (nm, j) { var tx = svgEl('text', { x: 4, y: Y(j * W.DIST.DY) - 12, 'font-size': 10, fill: 'var(--muted)', 'pointer-events': 'none' }, svg); tx.textContent = nm; });
    if (w.dotEl) { updatePreview(); }
  }
  // call fn for each run of samples that are all shaded or all in sun
  function segs(samples, proj, fn) {
    var cur = [], state = null;
    samples.forEach(function (q, i) {
      var sh = q.s >= 0.5;
      if (state !== null && sh !== state) { cur.push(proj(q)); fn(cur, state); cur = []; }
      state = sh; cur.push(proj(q));
    });
    if (cur.length) { fn(cur, state); }
  }

  // ---------------------------------------------------------------- live map (Leaflet)
  function initLive() {
    if (map) { return; }
    map = L.map('wlivemap').setView([24.4756, 54.328], 16);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    function icon(c, t) { return L.divIcon({ className: '', html: '<div class="pin ' + c + '"><b>' + t + '</b></div>', iconSize: [30, 30], iconAnchor: [15, 30] }); }
    mkP = L.marker([w.fromLL.lat, w.fromLL.lon], { draggable: true, icon: icon('p', 'P') }).addTo(map);
    mkD = L.marker([w.toLL.lat, w.toLL.lon], { draggable: true, icon: icon('d', 'D') }).addTo(map);
    mkP.on('dragend', function () { setLive('from', mkP.getLatLng().lat, mkP.getLatLng().lng); });
    mkD.on('dragend', function () { setLive('to', mkD.getLatLng().lat, mkD.getLatLng().lng); });
    map.on('click', function (ev) { setLive(w.nextPick, ev.latlng.lat, ev.latlng.lng); w.nextPick = w.nextPick === 'from' ? 'to' : 'from'; });
  }
  function setLive(which, lat, lon, name) {
    var p = { name: name || ('Pin ' + lat.toFixed(4) + ', ' + lon.toFixed(4)), lat: lat, lon: lon };
    if (which === 'from') { w.fromLL = p; $('wi-from').value = p.name; } else { w.toLL = p; $('wi-to').value = p.name; }
    unmarkPresets(); update();
  }
  function drawLive(c, sun) {
    layers.forEach(function (l) { map.removeLayer(l); }); layers = [];
    mkP.setLatLng([w.fromLL.lat, w.fromLL.lon]); mkD.setLatLng([w.toLL.lat, w.toLL.lon]);
    var pj = c.pj, Ls = w.layers, focusR = c.routes[w.view === 'all' ? c.safeIdx : w.sel], picks = w.view === 'all' ? w.all.map(function (p) { return p.routes[p.idx]; }) : [focusR];
    function nearAny(x, y, gap) { return picks.some(function (r) { return r.prof.samples.some(function (s, i) { return i % 2 === 0 && Math.abs(s.x - x) < gap && Math.abs(s.y - y) < gap; }); }); }
    if (Ls.shadow && sun.el >= 5) {
      var near = c.scene.bld.filter(function (b) { var q = b.p[0]; return nearAny(q[0], q[1], 130); }).slice(0, 900);
      near.forEach(function (b) { layers.push(L.polygon(W.shadowPoly(b, sun).map(function (q) { return pj.inv(q[0], q[1]); }), { stroke: false, fillColor: '#0b2a3a', fillOpacity: 0.16, interactive: false }).addTo(map)); });
    }
    var A = {
      proj: function (x, y) { return pj.inv(x, y); },
      line: function (pts, st, click) {
        var l = L.polyline(pts, { color: st.color, weight: st.weight, opacity: st.opacity === undefined ? 1 : st.opacity, dashArray: st.dash, lineCap: 'round', interactive: !!click }).addTo(map);
        if (click) { l.on('click', function (ev) { L.DomEvent.stopPropagation(ev); click(); }); }
        layers.push(l);
      },
      makeDot: function () { w.dotMk = L.circleMarker([w.fromLL.lat, w.fromLL.lon], { radius: 9, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1, opacity: 0, interactive: false }).addTo(map); w.dotMk.setStyle({ opacity: 0, fillOpacity: 0 }); layers.push(w.dotMk); },
      moveDot: function (pt) { if (!w.dotMk) { return; } if (!pt) { w.dotMk.setStyle({ opacity: 0, fillOpacity: 0 }); return; } w.dotMk.setLatLng(pj.inv(pt[0], pt[1])); w.dotMk.setStyle({ opacity: 1, fillOpacity: 1 }); }
    };
    w.A = A;
    paintRoutes(c, A);
    if (Ls.rest) {
      (c.data.features.refuges || []).forEach(function (r) {
        var q = pj.fwd(r.lat, r.lon);
        if (nearAny(q[0], q[1], 60)) {
          layers.push(L.marker([r.lat, r.lon], { icon: L.divIcon({ className: '', html: '<div class="rpin">' + (REF[r.type] || 'B') + '</div>', iconSize: [20, 20], iconAnchor: [10, 10] }), title: REFNAME[r.type] || r.type }).addTo(map));
        }
      });
    }
    if (w.needFit) { w.needFit = false; map.fitBounds(L.polyline(focusR.coords).getBounds().pad(0.2)); }
  }
  function resize() { if (map) { map.invalidateSize(); } }

  // ---------------------------------------------------------------- walking bench
  function bench() {
    var b = $('btn-wbench'); b.disabled = true; b.textContent = 'Running\u2026';
    setTimeout(function () {
      var t = W.walkBench(w.accept), U2 = U;
      $('wbench-body').innerHTML = '<div class="tiles">' + U2.tile('Scenarios', t.n.toLocaleString()) + U2.tile('Mean strain, shortest', r0(t.shortMean)) + U2.tile('Mean strain, shade-first', r0(t.safeMean)) +
        U2.tile('Average extra walk', r1(t.meanExtra) + ' min') + U2.tile('More shade', '+' + r0(100 * t.shadeGain) + ' pts') + U2.tile('Different route chosen', r0(100 * t.differShare) + '%') + '</div>' +
        '<p class="note">At high sun with a heat index of danger or worse (' + t.hotN + ' scenarios) the mean strain falls from ' + r0(t.hotShort) + ' to ' + r0(t.hotSafe) + '. Minutes in direct sun per walk: ' + r1(t.sunMinShort) + ' to ' + r1(t.sunMinSafe) + '. This is an invented district with placeholder weights, so it shows how the method behaves, not real outcomes.</p>';
      b.disabled = false; b.textContent = 'Run again';
    }, 30);
  }

  window.SafeWalkUI = { resize: resize };
  init();
})();
