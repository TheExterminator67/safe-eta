/* Safe ETA interface. Works in two modes:
   live        served by server.py: real routes (OSRM), weather (Open-Meteo), restricted roads (OpenStreetMap)
   simulation  no server: schematic Abu Dhabi network and typical monthly weather */
(function () {
  'use strict';
  var S = window.SafeETA;
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function r0(x) { return Math.round(x); }
  function r1(x) { return Math.round(x * 10) / 10; }
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) { e.setAttribute(k, attrs[k]); } }
    if (parent) { parent.appendChild(e); }
    return e;
  }

  var LIVE_PLACES = {
    YAS: { name: 'Yas Mall', lat: 24.4885, lon: 54.6075 }, ADI: { name: 'Corniche, Abu Dhabi', lat: 24.4756, lon: 54.3320 },
    REEM: { name: 'Al Reem Island', lat: 24.4995, lon: 54.4050 }, KHAL: { name: 'Khalifa City', lat: 24.4180, lon: 54.5700 },
    SAAD: { name: 'Saadiyat Island (Louvre Abu Dhabi)', lat: 24.5336, lon: 54.3985 }, MUSS: { name: 'Mussafah', lat: 24.3500, lon: 54.4900 }
  };
  var PRESETS = [
    { from: 'YAS', to: 'ADI', month: 'Jul', hour: 13, hours: 6, ignoreBan: false },
    { from: 'REEM', to: 'KHAL', month: 'Dec', hour: 20, hours: 3, ignoreBan: false },
    { from: 'SAAD', to: 'MUSS', month: 'Oct', hour: 17, hours: 9, ignoreBan: true }
  ];

  var st = { mode: 'sim', from: 'YAS', to: 'ADI', fromLL: null, toLL: null, hour: 13, month: 'Jul', hours: 6, pressure: 88, weight: 60,
    ignoreBan: false, wx: 'live', lang: 'en', result: null, nextPick: 'from', token: 0 };
  var routeCache = {};
  var anim = { raf: 0, start: 0, items: [] };

  // ---------------------------------------------------------------- setup
  function init() {
    var theme = null;
    try { theme = localStorage.getItem('safeeta-theme'); } catch (e) { theme = null; }
    if (theme) { document.documentElement.setAttribute('data-theme', theme); }

    var ids = Object.keys(S.NODES), i, o;
    ['sel-from', 'sel-to'].forEach(function (sid) {
      for (i = 0; i < ids.length; i++) { o = document.createElement('option'); o.value = ids[i]; o.textContent = S.NODES[ids[i]].name; $(sid).appendChild(o); }
    });
    Object.keys(S.MONTHS).forEach(function (m) { o = document.createElement('option'); o.value = m; o.textContent = S.MONTH_NAMES[m]; $('sel-month').appendChild(o); });

    bindControls();
    drawSvgBase();
    renderMethod();
    renderSurvey();
    applyPreset(0, true);

    detectLive().then(function (live) {
      if (live) { setMode('live'); }
      else { setMode('sim'); }
    });
  }

  function detectLive() {
    if (location.protocol === 'file:') { return Promise.resolve(false); }
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) { ctl.abort(); } }, 1500);
    return fetch('/api/health', ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; })
      .then(function (j) { return !!(j && j.ok); }).catch(function () { clearTimeout(t); return false; });
  }

  var modeListeners = [];
  function setMode(m) {
    st.mode = m;
    document.body.className = m;
    $('mode-text').textContent = m === 'live' ? 'Live data' : 'Simulation';
    $('mode-chip').title = m === 'live' ? 'Routes, weather and restricted roads come from live sources through server.py' : 'Modelled routes and typical monthly weather. Run server.py for live data.';
    if (m === 'live') {
      st.fromLL = LIVE_PLACES[st.from]; st.toLL = LIVE_PLACES[st.to];
      $('in-from').value = st.fromLL.name; $('in-to').value = st.toLL.name;
      st.wx = 'month'; syncWx();
      loadLeaflet().then(function () { initLiveMap(); update(); });
      loadHeat();
    } else { update(); }
    updateMonthVisibility();
    modeListeners.forEach(function (fn) { fn(m); });
  }

  function bindControls() {
    $('btn-theme').onclick = function () {
      var cur = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('safeeta-theme', next); } catch (e) { /* storage unavailable */ }
    };
    var tabs = document.querySelectorAll('.tabs button');
    Array.prototype.forEach.call(tabs, function (b) {
      b.onclick = function () { showTab(b.getAttribute('data-tab')); };
      b.onkeydown = function (ev) {
        var arr = Array.prototype.slice.call(tabs), i = arr.indexOf(b);
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
          var n = arr[(i + (ev.key === 'ArrowRight' ? 1 : arr.length - 1)) % arr.length]; n.focus(); showTab(n.getAttribute('data-tab')); ev.preventDefault();
        }
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) { b.onclick = function () { applyPreset(+b.getAttribute('data-preset')); }; });
    $('sel-from').onchange = function () { st.from = this.value; update(); };
    $('sel-to').onchange = function () { st.to = this.value; update(); };
    $('sel-month').onchange = function () { st.month = this.value; update(); };
    $('rng-hour').oninput = function () { st.hour = +this.value; labels(); update(); };
    $('rng-hours').oninput = function () { st.hours = +this.value; labels(); update(); };
    $('rng-pressure').oninput = function () { st.pressure = +this.value; labels(); update(); };
    $('rng-weight').oninput = function () { st.weight = +this.value; labels(); update(); };
    $('chk-ban').onchange = function () { st.ignoreBan = this.checked; update(); };
    $('wx-live').onclick = function () { st.wx = 'live'; syncWx(); update(); };
    $('wx-month').onclick = function () { st.wx = 'month'; syncWx(); update(); };
    $('btn-replay').onclick = function () { startAnim(); };
    $('btn-bench').onclick = runBench;
    $('survey-form').onsubmit = submitSurvey;
    bindSearch('in-from', 'ls-from', 'from');
    bindSearch('in-to', 'ls-to', 'to');
    window.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { closeSugg(); } });
  }

  function showTab(name) {
    ['dispatch', 'walk', 'evidence', 'method'].forEach(function (n) {
      $('v-' + n).hidden = n !== name;
      $('t-' + n).setAttribute('aria-selected', n === name ? 'true' : 'false');
      $('t-' + n).tabIndex = n === name ? 0 : -1;
    });
    if (st.mode === 'live' && window.L) { setTimeout(function () { if (liveMap) { liveMap.invalidateSize(); } if (window.SafeWalkUI) { window.SafeWalkUI.resize(); } }, 60); }
    window.scrollTo(0, 0);
  }

  function labels() {
    $('rng-hour').value = st.hour; $('rng-hours').value = st.hours; $('rng-pressure').value = st.pressure; $('rng-weight').value = st.weight;
    $('out-hour').textContent = S.fmtTime(st.hour);
    $('out-hours').textContent = st.hours + ' h';
    $('out-pressure').textContent = st.pressure + '%';
    $('out-weight').textContent = st.weight;
    $('sel-from').value = st.from; $('sel-to').value = st.to; $('sel-month').value = st.month; $('chk-ban').checked = st.ignoreBan;
  }
  function syncWx() {
    $('wx-live').setAttribute('aria-pressed', st.wx === 'live'); $('wx-month').setAttribute('aria-pressed', st.wx === 'month'); updateMonthVisibility();
  }
  function updateMonthVisibility() { $('f-month').style.display = (st.mode === 'live' && st.wx === 'live') ? 'none' : ''; }

  function applyPreset(i, silent) {
    var p = PRESETS[i];
    st.from = p.from; st.to = p.to; st.month = p.month; st.hour = p.hour; st.hours = p.hours; st.ignoreBan = p.ignoreBan;
    if (st.mode === 'live') { st.fromLL = LIVE_PLACES[p.from]; st.toLL = LIVE_PLACES[p.to]; $('in-from').value = st.fromLL.name; $('in-to').value = st.toLL.name; st.wx = 'month'; syncWx(); }
    Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b, k) { b.classList.toggle('on', k === i); });
    labels();
    if (!silent) { update(); }
  }
  function clearPresetMark() { Array.prototype.forEach.call(document.querySelectorAll('[data-preset]'), function (b) { b.classList.remove('on'); }); }

  // ---------------------------------------------------------------- update
  function inputs() { return { from: st.from, to: st.to, hour: st.hour, month: st.month, hours: st.hours, pressure: st.pressure, weight: st.weight, ignoreBan: st.ignoreBan }; }

  function update() {
    labels();
    if (st.mode === 'live') { return updateLive(); }
    var r = S.evaluate(inputs());
    st.result = r;
    if (!r) { $('card-fast').innerHTML = $('card-safe').innerHTML = ''; $('delta').innerHTML = '<p class="note">Choose two different places.</p>'; $('reasons').innerHTML = ''; return; }
    render(r, 'Typical ' + S.MONTH_NAMES[st.month] + ' profile');
    drawSvgRoutes(r);
    startAnim();
  }

  function busy(on) { $('busy').hidden = !on; }
  function banner(msg) { var b = $('banner'); if (msg) { b.textContent = msg; b.hidden = false; } else { b.hidden = true; } }

  function getJSON(url) {
    return fetch(url).then(function (r) { return r.json().then(function (j) { if (!r.ok) { throw new Error(j.error || ('HTTP ' + r.status)); } return j; }); });
  }

  function updateLive() {
    if (!st.fromLL || !st.toLL) { return; }
    var tok = ++st.token, key = st.fromLL.lat.toFixed(4) + ',' + st.fromLL.lon.toFixed(4) + '>' + st.toLL.lat.toFixed(4) + ',' + st.toLL.lon.toFixed(4);
    busy(true);
    var rp = routeCache[key] ? Promise.resolve(routeCache[key]) :
      getJSON('/api/route?from=' + st.fromLL.lat + ',' + st.fromLL.lon + '&to=' + st.toLL.lat + ',' + st.toLL.lon).then(function (j) { routeCache[key] = j; return j; });
    var wp;
    if (st.wx === 'live') {
      wp = getJSON('/api/weather?lat=' + st.toLL.lat + '&lon=' + st.toLL.lon + '&hour=' + st.hour).then(function (w) {
        return { env: S.envFrom(w.temp, w.rh, 'live'), label: 'Open-Meteo forecast for today at ' + S.fmtTime(st.hour) + (w.stale ? ' (cached)' : '') };
      }).catch(function () { return { env: S.climate(st.hour, st.month), label: 'Weather unavailable: using typical ' + S.MONTH_NAMES[st.month], fell: true }; });
    } else { wp = Promise.resolve({ env: S.climate(st.hour, st.month), label: 'Typical ' + S.MONTH_NAMES[st.month] + ' profile' }); }

    Promise.all([rp, wp]).then(function (res) {
      if (tok !== st.token) { return; }
      var data = res[0], w = res[1], factor = S.trafficFactor(st.hour), inp = inputs();
      var stats = data.routes.map(function (r) { return S.liveStats(r, factor); });
      var legal = [], i;
      for (i = 0; i < stats.length; i++) { if (data.routes[i].restricted_km < 0.2) { legal.push(i); } }
      var all = data.routes.map(function (_, k) { return k; });
      var fastPool = st.ignoreBan ? all : (legal.length ? legal : all), safePool = legal.length ? legal : all;
      var fi = fastPool[0], si = safePool[0], k;
      for (k = 0; k < fastPool.length; k++) { if (stats[fastPool[k]].travelMin < stats[fi].travelMin) { fi = fastPool[k]; } }
      function scost(ix) { return S.liveCost(stats[ix], st.weight) + 3 * stats[ix].hwKm; }
      for (k = 0; k < safePool.length; k++) { if (scost(safePool[k]) < scost(si)) { si = safePool[k]; } }
      var r = S.compare(w.env, factor, stats[fi], stats[si], inp);
      r.fast.route = data.routes[fi]; r.safe.route = data.routes[si];
      st.result = r;
      var src = w.label + '. Routes: ' + (data.stale ? 'saved copy. ' : 'OSRM. ') + 'Restricted roads: ' + (data.routes[fi].restricted_source || 'unknown');
      render(r, src);
      drawLiveRoutes(r);
      startAnim();
      banner(w.fell ? 'Live weather could not be reached, so a typical monthly profile is used for the heat numbers.' : (data.stale ? 'No connection: showing a saved copy of this route.' : ''));
      busy(false);
    }).catch(function (e) {
      if (tok !== st.token) { return; }
      busy(false);
      if (window.console) { console.error(e); }
      banner('Could not get a route for this trip (' + e.message + '). Try the example scenarios, or run check_live.py --warm while online.');
    });
  }

  // ---------------------------------------------------------------- render results
  function bandClass(b) { return { 'Comfortable': '', 'Caution': 'caution', 'Extreme caution': 'xcaution', 'Danger': 'danger', 'Extreme danger': 'xdanger' }[b] || ''; }
  function gauge(v, label, title) {
    return '<div class="gauge"><div class="top"><span>' + (title || 'Risk score') + '</span><span><b>' + r0(v) + '</b> / 100 &middot; ' + label + '</span></div>' +
      '<div class="track" role="img" aria-label="Risk ' + r0(v) + ' of 100, ' + label + '"><i style="left:' + S.clamp(v, 1, 99) + '%"></i></div>' +
      '<div class="ticks"><span>Low</span><span>Moderate</span><span>High</span><span>Severe</span></div></div>';
  }

  function render(r, srcLabel) {
    var e = r.env;
    $('envbar').innerHTML =
      '<div class="env-item"><small>Temperature</small><b>' + r0(e.temp) + '&deg;C</b></div>' +
      '<div class="env-item"><small>Humidity</small><b>' + r0(e.rh) + '%</b></div>' +
      '<div class="env-item"><small>Heat index (shade)</small><b>' + r0(e.hi) + '&deg;C</b></div>' +
      '<div class="env-item"><small>Band</small><span class="band ' + bandClass(e.band) + '">' + e.band + '</span></div>' +
      '<div class="env-item"><small>Traffic</small><b>' + (r.factor < 0.9 ? 'Heavy' : (r.factor < 1 ? 'Normal' : 'Light')) + '</b></div>' +
      '<div class="src">' + esc(srcLabel.replace(/\.$/, '')) + '. Heat index is a shade value; direct sun on a rider adds to it.</div>';

    var f = r.fast, s = r.safe;
    $('card-fast').innerHTML =
      '<h3>Speed-first dispatch</h3><div class="big">' + f.target + '<small>min promised</small></div>' +
      '<p class="sub">Fastest route, ' + st.pressure + '% of the achievable time</p>' +
      '<dl class="kv"><dt>Route length</dt><dd>' + r1(f.km) + ' km</dd><dt>Speed needed</dt><dd class="' + (f.pressure > 0.3 ? 'bad' : '') + '">' + r0(f.requiredSpeed) + ' km/h average</dd>' +
      '<dt>On 120 km/h roads</dt><dd class="' + (f.hwKm > 0.1 ? 'bad' : '') + '">' + r1(f.hwKm) + ' km' + (f.hwKm > 0.1 ? ' (barred)' : '') + '</dd></dl>' + gauge(f.risk, f.riskLabel);
    $('card-safe').innerHTML =
      '<h3>Safe ETA</h3><div class="big">' + s.eta + '<small>min promised</small></div>' +
      '<p class="sub">Lower-exposure route, heat and fatigue priced in</p>' +
      '<dl class="kv"><dt>Route length</dt><dd>' + r1(s.km) + ' km</dd><dt>Speed needed</dt><dd class="good">Normal pace</dd>' +
      '<dt>On 120 km/h roads</dt><dd class="' + (s.hwKm > 0.1 ? 'bad' : 'good') + '">' + r1(s.hwKm) + ' km</dd></dl>' + gauge(s.risk, s.riskLabel);

    var dl = r.extraWait;
    $('delta').innerHTML =
      '<div class="dstats"><div class="dstat"><small>Customer waits</small><b class="up">' + (dl > 0 ? '+' + dl : '0') + ' min</b></div>' +
      '<div class="dstat"><small>Rider risk</small><b class="down">' + (r.riskCut > 0 ? '&minus;' + r.riskCut : '0') + '%</b></div></div>' +
      '<div class="rider ' + r.restLevel + '" id="rider"></div>';
    renderRider();
    $('reasons').innerHTML = r.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
  }

  function renderRider() {
    var el = $('rider'); if (!el || !st.result) { return; }
    var msgs = S.PROMPTS[st.result.restLevel], l = st.lang, rtl = l === 'ar' || l === 'ur';
    var names = { en: 'EN', ar: '\u0639\u0631\u0628\u064a', ur: '\u0627\u0631\u062f\u0648', hi: '\u0939\u093f\u0928\u094d\u0926\u0940' };
    var btns = Object.keys(names).map(function (k) { return '<button type="button" data-l="' + k + '" aria-pressed="' + (k === l) + '">' + names[k] + '</button>'; }).join('');
    el.innerHTML = '<div class="rh"><small>Message to the rider</small><div class="langs" role="group" aria-label="Language">' + btns + '</div></div>' +
      '<p lang="' + l + '" dir="' + (rtl ? 'rtl' : 'ltr') + '">' + esc(msgs[l]) + '</p>' +
      (l !== 'en' ? '<div class="draft">Machine draft. Have a native speaker check it before real use.</div>' : '');
    Array.prototype.forEach.call(el.querySelectorAll('[data-l]'), function (b) { b.onclick = function () { st.lang = b.getAttribute('data-l'); renderRider(); }; });
  }

  // ---------------------------------------------------------------- animation
  function startAnim() {
    cancelAnimationFrame(anim.raf);
    if (reduced || !st.result || !anim.items.length) { anim.items.forEach(function (it) { it.place(1); }); return; }
    var fm = st.result.fast.travelMin || 1, sm = st.result.safe.travelMin || 1, mx = Math.max(fm, sm);
    anim.items[0].dur = 4200 * fm / mx; anim.items[1] && (anim.items[1].dur = 4200 * sm / mx);
    anim.start = performance.now();
    function tick(now) {
      var t = now - anim.start, done = true;
      anim.items.forEach(function (it) { var p = Math.min(1, t / it.dur); it.place(p); if (p < 1) { done = false; } });
      if (!done) { anim.raf = requestAnimationFrame(tick); }
    }
    anim.raf = requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------- simulation map (SVG)
  var svg, gRoutes, gDots;
  function drawSvgBase() {
    svg = $('svgmap'); svg.innerHTML = '';
    svgEl('rect', { width: 900, height: 470, fill: 'var(--sea)' }, svg);
    svgEl('path', { d: 'M0 0H900V40Q760 70 640 38Q520 8 420 40Q300 70 200 36Q100 6 0 42Z', fill: 'var(--bg)', opacity: .55 }, svg);
    var st0 = { H: ['var(--red)', 4, '7 6'], A: ['#8b9aa5', 3, ''], L: ['#b9c4cb', 2, ''] };
    S.EDGES.forEach(function (e) { var c = st0[e.cls]; svgEl('path', { d: S.edgePath(e), fill: 'none', stroke: c[0], 'stroke-width': c[1], 'stroke-dasharray': c[2], 'stroke-linecap': 'round', opacity: e.cls === 'H' ? .7 : 1 }, svg); });
    gRoutes = svgEl('g', {}, svg); gDots = svgEl('g', {}, svg);
    Object.keys(S.NODES).forEach(function (id) {
      var n = S.NODES[id], g = svgEl('g', { tabindex: 0, role: 'button', 'aria-label': 'Set ' + n.name + ' as pickup or drop-off', style: 'cursor:pointer' }, svg);
      svgEl('circle', { cx: n.x, cy: n.y, r: 10, fill: 'var(--surface)', stroke: 'var(--ink)', 'stroke-width': 2, 'data-n': id }, g);
      var t = svgEl('text', { x: n.x + n.lx, y: n.y + n.ly, 'text-anchor': n.a, 'font-size': 13, 'font-weight': 600, fill: 'var(--ink)', style: 'paint-order:stroke;stroke:var(--sea);stroke-width:4px' }, g);
      t.textContent = n.short;
      var pick = function () {
        if (st.nextPick === 'from') { st.from = id; st.nextPick = 'to'; } else { st.to = id; st.nextPick = 'from'; }
        clearPresetMark(); update();
      };
      g.onclick = pick; g.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { pick(); ev.preventDefault(); } };
    });
  }
  function drawSvgRoutes(r) {
    gRoutes.innerHTML = ''; gDots.innerHTML = ''; anim.items = [];
    var pf = S.routePath(r.fast.route), ps = S.routePath(r.safe.route);
    var same = pf === ps;
    var fe = svgEl('path', { d: pf, fill: 'none', stroke: 'var(--warn)', 'stroke-width': 7, 'stroke-linecap': 'round', opacity: .9 }, gRoutes);
    var se = svgEl('path', { d: ps, fill: 'none', stroke: 'var(--safe)', 'stroke-width': same ? 3 : 7, 'stroke-linecap': 'round', opacity: .95, 'stroke-dasharray': same ? '1 9' : '' }, gRoutes);
    [[fe, 'var(--warn)'], [se, 'var(--safe)']].forEach(function (pair) {
      var d = svgEl('circle', { r: 7, fill: pair[1], stroke: '#fff', 'stroke-width': 2.5 }, gDots), len = pair[0].getTotalLength();
      anim.items.push({ dur: 4200, place: function (p) { var pt = pair[0].getPointAtLength(len * p); d.setAttribute('cx', pt.x); d.setAttribute('cy', pt.y); } });
    });
    var a = S.NODES[st.from], b = S.NODES[st.to];
    [[a, 'P', 'var(--warn)'], [b, 'D', 'var(--safe)']].forEach(function (x) {
      svgEl('circle', { cx: x[0].x, cy: x[0].y, r: 15, fill: x[2], stroke: '#fff', 'stroke-width': 3 }, gRoutes);
      var t = svgEl('text', { x: x[0].x, y: x[0].y + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#fff' }, gRoutes); t.textContent = x[1];
    });
    // keep the node circles clickable on top
    svg.appendChild(gRoutes); svg.appendChild(gDots);
    Array.prototype.forEach.call(svg.querySelectorAll('g[role=button]'), function (g) { svg.appendChild(g); });
    gRoutes.setAttribute('pointer-events', 'none'); gDots.setAttribute('pointer-events', 'none');
  }

  // ---------------------------------------------------------------- live map (Leaflet)
  var liveMap = null, mkP, mkD, layers = [], dotF, dotS;
  var leafletPromise = null;
  function loadLeaflet() {
    if (window.L) { return Promise.resolve(); }
    if (leafletPromise) { return leafletPromise; }   // one copy only: two copies of Leaflet break each other
    leafletPromise = new Promise(function (res, rej) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/leaflet.css'; document.head.appendChild(l);
      var s = document.createElement('script'); s.src = 'vendor/leaflet.js'; s.onload = res; s.onerror = function () { leafletPromise = null; rej(new Error('map library did not load')); }; document.head.appendChild(s);
    });
    return leafletPromise;
  }
  function pinIcon(c, t) { return L.divIcon({ className: '', html: '<div class="pin ' + c + '"><b>' + t + '</b></div>', iconSize: [30, 30], iconAnchor: [15, 30] }); }
  function initLiveMap() {
    if (liveMap) { return; }
    liveMap = L.map('livemap', { zoomControl: true }).setView([24.46, 54.45], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(liveMap);
    mkP = L.marker([st.fromLL.lat, st.fromLL.lon], { draggable: true, icon: pinIcon('p', 'P'), title: 'Pickup' }).addTo(liveMap);
    mkD = L.marker([st.toLL.lat, st.toLL.lon], { draggable: true, icon: pinIcon('d', 'D'), title: 'Drop-off' }).addTo(liveMap);
    mkP.on('dragend', function () { setPoint('from', mkP.getLatLng().lat, mkP.getLatLng().lng); });
    mkD.on('dragend', function () { setPoint('to', mkD.getLatLng().lat, mkD.getLatLng().lng); });
    liveMap.on('click', function (ev) { setPoint(st.nextPick, ev.latlng.lat, ev.latlng.lng); st.nextPick = st.nextPick === 'from' ? 'to' : 'from'; });
  }
  function setPoint(which, lat, lon, name) {
    var p = { name: name || ('Pin ' + lat.toFixed(4) + ', ' + lon.toFixed(4)), lat: lat, lon: lon };
    if (which === 'from') { st.fromLL = p; $('in-from').value = p.name; mkP && mkP.setLatLng([lat, lon]); } else { st.toLL = p; $('in-to').value = p.name; mkD && mkD.setLatLng([lat, lon]); }
    clearPresetMark(); update();
  }
  function drawLiveRoutes(r) {
    layers.forEach(function (l) { liveMap.removeLayer(l); }); layers = [];
    if (dotF) { liveMap.removeLayer(dotF); liveMap.removeLayer(dotS); }
    mkP.setLatLng([st.fromLL.lat, st.fromLL.lon]); mkD.setLatLng([st.toLL.lat, st.toLL.lon]);
    var same = r.fast.route === r.safe.route;
    var fl = L.polyline(r.fast.route.coords, { color: '#c2410c', weight: 7, opacity: .85 }).addTo(liveMap);
    var sl = L.polyline(r.safe.route.coords, same ? { color: '#0b7a75', weight: 3, opacity: 1, dashArray: '2 9', lineCap: 'round' } : { color: '#0b7a75', weight: 7, opacity: .9 }).addTo(liveMap);
    layers.push(fl); if (sl) { layers.push(sl); }
    [r.fast.route, r.safe.route].forEach(function (rt) {
      (rt.restricted_spans || []).forEach(function (sp) { layers.push(L.polyline(sp, { color: '#b42318', weight: 4, dashArray: '6 6', opacity: 1 }).addTo(liveMap)); });
    });
    var all = L.featureGroup(layers); liveMap.fitBounds(all.getBounds().pad(0.12));
    function mk(route, color) {
      var c = route.coords, cum = [0], i, tot = 0;
      for (i = 1; i < c.length; i++) { tot += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]); cum.push(tot); }
      var dot = L.circleMarker(c[0], { radius: 8, color: '#fff', weight: 3, fillColor: color, fillOpacity: 1 }).addTo(liveMap);
      return { dot: dot, place: function (p) {
        var target = tot * p, j = 1; while (j < cum.length - 1 && cum[j] < target) { j++; }
        var f = cum[j] === cum[j - 1] ? 0 : (target - cum[j - 1]) / (cum[j] - cum[j - 1]);
        dot.setLatLng([c[j - 1][0] + (c[j][0] - c[j - 1][0]) * f, c[j - 1][1] + (c[j][1] - c[j - 1][1]) * f]);
      } };
    }
    var a = mk(r.fast.route, '#c2410c'), b = mk(r.safe.route, '#0b7a75'); dotF = a.dot; dotS = b.dot;
    anim.items = [{ dur: 4200, place: a.place }, { dur: 4200, place: b.place }];
  }

  // ---------------------------------------------------------------- place search
  var searchTimer = 0, suggSel = -1;
  function closeSugg() { Array.prototype.forEach.call(document.querySelectorAll('.sugg'), function (u) { u.hidden = true; }); Array.prototype.forEach.call(document.querySelectorAll('input[aria-expanded]'), function (i) { i.setAttribute('aria-expanded', 'false'); }); }
  function bindSearch(inId, listId, which, onPick) {
    var inp = $(inId), list = $(listId), items = [];
    function show(results) {
      items = results; suggSel = -1; list.innerHTML = '';
      results.forEach(function (it, i) {
        var li = document.createElement('li'); li.setAttribute('role', 'option'); li.textContent = it.name;
        li.onmousedown = function (ev) { ev.preventDefault(); choose(i); }; list.appendChild(li);
      });
      list.hidden = !results.length; inp.setAttribute('aria-expanded', String(!!results.length));
    }
    function choose(i) { var it = items[i]; if (!it) { return; } closeSugg(); if (onPick) { onPick(which, it); } else { setPoint(which, it.lat, it.lon, it.name); if (liveMap) { liveMap.panTo([it.lat, it.lon]); } } }
    function query() { getJSON('/api/geocode?q=' + encodeURIComponent(inp.value.trim())).then(function (j) { show(j.results || []); }).catch(function () { show([]); }); }
    inp.addEventListener('focus', function () { inp.select(); query(); });
    inp.addEventListener('input', function () { clearTimeout(searchTimer); searchTimer = setTimeout(query, 280); });
    inp.addEventListener('blur', function () { setTimeout(closeSugg, 120); });
    inp.addEventListener('keydown', function (ev) {
      var lis = list.querySelectorAll('li');
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        if (!lis.length) { return; }
        suggSel = (suggSel + (ev.key === 'ArrowDown' ? 1 : lis.length - 1)) % lis.length;
        Array.prototype.forEach.call(lis, function (l, i) { l.setAttribute('aria-selected', String(i === suggSel)); }); ev.preventDefault();
      } else if (ev.key === 'Enter') { choose(suggSel >= 0 ? suggSel : 0); ev.preventDefault(); }
    });
  }

  // ---------------------------------------------------------------- evidence: heat 2025
  function loadHeat() {
    $('heat-body').innerHTML = '<p class="note">Loading a year of weather&hellip;</p>';
    getJSON('/api/heat2025').then(function (h) {
      $('heat-src').textContent = 'Open-Meteo, 2025';
      var pct = h.delivery_hours ? (100 * h.danger_plus / h.delivery_hours) : 0;
      var names = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'], W = 560, H = 190, bw = W / 12, html = '', i, m, y;
      for (i = 0; i < 12; i++) {
        m = h.months[i]; var v = m.hours ? 100 * m.danger_plus / m.hours : 0, ex = m.hours ? 100 * m.extreme / m.hours : 0, bh = v * 1.5, eh = ex * 1.5;
        html += '<rect x="' + (i * bw + 8) + '" y="' + (160 - bh) + '" width="' + (bw - 16) + '" height="' + bh + '" rx="3" fill="var(--warn)"><title>' + names[i] + ': ' + r0(v) + '% of delivery hours at danger or worse</title></rect>';
        if (eh > 0) { html += '<rect x="' + (i * bw + 8) + '" y="' + (160 - eh) + '" width="' + (bw - 16) + '" height="' + eh + '" rx="3" fill="var(--red)"/>'; }
        html += '<text x="' + (i * bw + bw / 2) + '" y="178" text-anchor="middle">' + names[i] + '</text>';
        if (v > 8) { html += '<text x="' + (i * bw + bw / 2) + '" y="' + (154 - bh) + '" text-anchor="middle">' + r0(v) + '%</text>'; }
      }
      for (y = 0; y <= 100; y += 50) { html += '<line x1="0" x2="' + W + '" y1="' + (160 - y * 1.5) + '" y2="' + (160 - y * 1.5) + '" stroke="var(--line)" stroke-dasharray="3 4"/>'; }
      $('heat-body').innerHTML = '<div class="bignum">' + r0(pct) + '%</div><p class="note">of delivery hours (11:00 to 21:59) in 2025 had a shade heat index of 39&deg;C or more, the NWS "danger" level. ' + h.danger_plus + ' of ' + h.delivery_hours + ' hours.</p>' +
        '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Share of delivery hours at heat index danger or worse, by month, 2025">' + html + '</svg>' +
        '<p class="note">Orange: danger or worse (39&deg;C+). Dark red: extreme danger (51&deg;C+). Source: ' + esc(h.source) + '. A single city point; real conditions on a road in sun are hotter.</p>';
    }).catch(function (e) {
      $('heat-body').innerHTML = '<div class="empty">The 2025 weather could not be loaded (' + esc(e.message) + '). Run <code>python check_live.py --warm</code> while online to save it.</div>';
    });
  }

  // ---------------------------------------------------------------- evidence: test bench
  function runBench() {
    var b = $('btn-bench'); b.disabled = true; b.textContent = 'Running\u2026';
    setTimeout(function () {
      var t = S.testBench(st.pressure, st.weight), bins = 10, hb = [], hs = [], i;
      for (i = 0; i < bins; i++) { hb.push(0); hs.push(0); }
      t.base.forEach(function (v) { hb[Math.min(bins - 1, Math.floor(v / 10))]++; });
      t.safe.forEach(function (v) { hs[Math.min(bins - 1, Math.floor(v / 10))]++; });
      var mx = Math.max.apply(null, hb.concat(hs)), W = 560, H = 200, bw = W / bins, h = '';
      for (i = 0; i < bins; i++) {
        var a = 150 * hb[i] / mx, c = 150 * hs[i] / mx;
        h += '<rect x="' + (i * bw + 4) + '" y="' + (165 - a) + '" width="' + (bw / 2 - 5) + '" height="' + a + '" rx="2" fill="var(--warn)"><title>Speed-first, risk ' + i * 10 + '-' + (i * 10 + 9) + ': ' + hb[i] + ' scenarios</title></rect>' +
          '<rect x="' + (i * bw + bw / 2) + '" y="' + (165 - c) + '" width="' + (bw / 2 - 5) + '" height="' + c + '" rx="2" fill="var(--safe)"><title>Safe ETA, risk ' + i * 10 + '-' + (i * 10 + 9) + ': ' + hs[i] + ' scenarios</title></rect>' +
          '<text x="' + (i * bw + bw / 2) + '" y="184" text-anchor="middle">' + i * 10 + '</text>';
      }
      $('bench-body').innerHTML = '<div class="tiles">' +
        tile('Scenarios', t.n.toLocaleString()) + tile('Mean risk, speed-first', r0(t.baseMean)) + tile('Mean risk, Safe ETA', r0(t.safeMean)) +
        tile('Average extra wait', r1(t.meanExtra) + ' min') + tile('Average risk cut', r0(t.meanCut) + '%') + tile('Old routing on barred roads', r0(100 * t.oldBarredShare) + '%') + '</div>' +
        '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Distribution of risk scores, speed-first versus Safe ETA">' + h + '<text x="0" y="198">Risk score</text></svg>' +
        '<p class="note"><span class="band danger">Speed-first</span> <span class="band">Safe ETA</span> Number of scenarios by risk score. ' + r0(100 * t.dangerShare) + '% of the scenarios fall at heat index danger or worse. Settings used: pressure ' + st.pressure + '%, safety weight ' + st.weight + '. The model is a simulation on a schematic network with placeholder weights, so it shows how the method behaves, not real accident rates.</p>';
      b.disabled = false; b.textContent = 'Run again';
    }, 30);
  }
  function tile(l, v) { return '<div class="tile"><small>' + l + '</small><b>' + v + '</b></div>'; }

  // ---------------------------------------------------------------- evidence: survey
  var surveyRows = [];
  function loadLocalSurvey() { try { surveyRows = JSON.parse(localStorage.getItem('safeeta-survey') || '[]'); } catch (e) { /* keep in-memory rows */ } }
  function renderSurvey() {
    loadLocalSurvey();
    if (st.mode === 'live') {
      getJSON('/api/survey').then(function (j) { surveyRows = j.rows.map(function (r) { return { frequency: r.frequency, concern: r.concern, wait_minutes: r.wait_minutes }; }); drawSurvey(); }).catch(drawSurvey);
    } else { drawSurvey(); }
  }
  function submitSurvey(ev) {
    ev.preventDefault();
    var f = ev.target, fq = f.elements.frequency.value, cn = f.elements.concern.value, wt = f.elements.wait.value;
    if (!fq || !cn || wt === '') { $('survey-msg').textContent = 'Answer all three questions.'; return; }
    var row = { frequency: fq, concern: cn, wait_minutes: wt };
    f.reset(); $('survey-msg').textContent = 'Added.';
    if (st.mode === 'live') {
      fetch('/api/survey', { method: 'POST', body: JSON.stringify(row) }).then(function (r) { return r.json(); })
        .then(function (j) { surveyRows = j.rows; drawSurvey(); }).catch(function () { surveyRows.push(row); drawSurvey(); });
    } else {
      surveyRows.push(row); try { localStorage.setItem('safeeta-survey', JSON.stringify(surveyRows)); } catch (e) { /* storage unavailable */ } drawSurvey();
    }
  }
  function countBy(key, vals) { return vals.map(function (v) { return surveyRows.filter(function (r) { return String(r[key]) === v[0]; }).length; }); }
  function drawSurvey() {
    var n = surveyRows.length, ok = n >= 10;
    $('survey-n').textContent = n + (n === 1 ? ' answer' : ' answers');
    var wv = [['0', 'No extra'], ['5', '5 min'], ['10', '10 min'], ['15', '15 min']], cv = [['never', 'Never'], ['sometimes', 'Sometimes'], ['often', 'Often']];
    function bars(key, vals) {
      var c = countBy(key, vals), mx = Math.max(1, Math.max.apply(null, c));
      return vals.map(function (v, i) { return '<div class="hbar"><span>' + v[1] + '</span><div><i style="width:' + (100 * c[i] / mx) + '%"></i></div><b>' + c[i] + '</b></div>'; }).join('');
    }
    var mean = n ? surveyRows.reduce(function (a, r) { return a + (+r.wait_minutes || 0); }, 0) / n : 0;
    var accept = n ? surveyRows.filter(function (r) { return +r.wait_minutes >= 5; }).length : 0;
    $('survey-out').innerHTML =
      '<p class="note">' + (ok ? 'Enough answers: the brief asks for at least 10.' : 'The brief asks for at least 10 answers. ' + (10 - n) + ' to go.') + '</p>' +
      '<div class="prog ' + (ok ? 'ok' : '') + '"><i style="width:' + Math.min(100, n * 10) + '%"></i></div>' +
      (n ? '<h2 style="margin-top:16px">Extra wait they would accept</h2>' + bars('wait_minutes', wv) +
        '<p class="note">' + r0(100 * accept / n) + '% would wait at least 5 minutes longer. Mean: ' + r1(mean) + ' min.</p>' +
        '<h2 style="margin-top:16px">Think about rider safety or heat</h2>' + bars('concern', cv) +
        '<div class="row" style="margin-top:14px"><button type="button" class="btn ghost" id="btn-csv">Copy as CSV</button><span class="note" id="csv-msg"></span></div>'
        : '<p class="empty" style="margin-top:10px">No answers yet. Ask people you know who order delivery, and enter each answer here. Only enter real answers.</p>');
    var c = $('btn-csv');
    if (c) { c.onclick = function () {
      var csv = 'frequency,concern,wait_minutes\n' + surveyRows.map(function (r) { return [r.frequency, r.concern, r.wait_minutes].join(','); }).join('\n');
      (navigator.clipboard ? navigator.clipboard.writeText(csv) : Promise.reject()).then(function () { $('csv-msg').textContent = 'Copied.'; }, function () { $('csv-msg').textContent = 'Copy blocked here.'; });
    }; }
  }

  // ---------------------------------------------------------------- method
  function renderMethod() {
    var W = S.WEIGHTS, names = { heat: 'Heat', fatigue: 'Fatigue (hours worked)', road: 'Road exposure', pressure: 'Deadline pressure' };
    $('weights').innerHTML = Object.keys(W).map(function (k) {
      return '<div class="wrow"><span>' + names[k] + '</span><div><i style="width:' + (W[k] / 0.3 * 100) + '%"></i></div><b>' + W[k].toFixed(2) + '</b></div>';
    }).join('');
    var rows = [
      ['Weather', 'Open-Meteo forecast and archive', 'Temperature and humidity, converted to a heat index'],
      ['Routes', 'OSRM (OpenStreetMap roads)', 'Distance, time, junction count'],
      ['Restricted roads', 'OpenStreetMap through Overpass', 'Roads tagged 120 km/h or more, barred to delivery bikes since 15 May 2026'],
      ['Place search', 'Nominatim and a built-in landmark list', 'Pickup and drop-off locations'],
      ['Survey', 'Entered by the team', 'Customers\' extra wait they would accept']
    ];
    $('sources').innerHTML = '<tr><th>Input</th><th>Source</th><th>Used for</th></tr>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('');
  }

  window.SafeUI = { st: st, esc: esc, r0: r0, r1: r1, svgEl: svgEl, getJSON: getJSON, loadLeaflet: loadLeaflet, bindSearch: bindSearch, gauge: gauge, bandClass: bandClass,
    mode: function () { return st.mode; }, onMode: function (fn) { modeListeners.push(fn); }, banner: banner, showTab: showTab, tile: tile };
  init();
})();
