/* Darb, front page: the sun and its shadow, sliding sheets, and the live "move the sun" demo on real streets. */
(function () {
  'use strict';
  var W = window.SafeWalk, ST = window.DarbStreets, S = window.SafeETA, root = document.documentElement, still = root.classList.contains('still');
  var $ = function (id) { return document.getElementById(id); }, all = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); };
  var LIVE = 'https://theexterminator67.github.io/safe-eta/data/', get = function (u) { var ok = function (r) { if (!r.ok) { throw new Error(r.status); } return r; }; return fetch('data/' + u).then(ok).catch(function () { return fetch(LIVE + u).then(ok); }); };   // a copy without map files reads the published ones
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, dark = function () { return root.dataset.theme === 'dark'; };

  // ---------- light and dark
  function setTheme(t, keep) {
    var go = function () { root.dataset.theme = t; $('theme').setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); draw(); };
    if (keep) { try { localStorage.setItem('darb-theme', t); } catch (e) { /* none */ } }
    if (keep && document.startViewTransition && !still) { document.startViewTransition(go); } else { go(); }
  }
  $('theme').onclick = function () { setTheme(dark() ? 'light' : 'dark', true); };

  // ---------- hero: the word throws a shadow away from the sun
  var sunX = 0.3, aim = 0.3, touched = false, WX = 1130, FS = 400;
  function place() {   // the word sits beside the headline on a wide screen, above it on a phone
    var s = $('scene').getBoundingClientRect(), k = Math.max(s.width / 1600, s.height / 900), half = s.width / k / 2, slim = innerWidth <= 860;
    WX = slim ? 800 : Math.min(1140, 800 + half - 400); FS = slim ? Math.min(400, half * 2 / 2.05) : 400;
    [$('word'), $('shword')].forEach(function (t) { t.setAttribute('x', WX); t.setAttribute('font-size', FS); }); hero.slim = slim; hero.lo = 800 - half; hero.w = half * 2;
  }
  function hero() {
    var x = sunX, a = (x - 0.5) * 2, h = 1 - a * a;                      // a: -1 left (morning) .. 1 right (evening); h: height of the sun
    $('sun').setAttribute('transform', 'translate(' + (hero.lo + hero.w * (hero.slim ? 0.08 + x * 0.84 : 0.43 + x * 0.54)) + ' ' + (480 - h * 300) + ')');
    var L = 0.4 + (1 - h) * 0.75, sk = -a * 1.2;                          // low sun, long shadow
    $('shw').setAttribute('transform', 'matrix(1 0 ' + (sk * L).toFixed(3) + ' ' + (-L).toFixed(3) + ' 0 604)');
    $('shword').setAttribute('y', '0');
    var reach = FS * 0.42 * L;                                           // the walkers keep to the shade
    $('walkers').setAttribute('transform', 'translate(' + (WX - sk * reach - 20).toFixed(1) + ' ' + (612 + reach).toFixed(1) + ') scale(' + (FS / 330).toFixed(2) + ')');
  }
  function heroLoop() { sunX += (aim - sunX) * 0.07; hero(); if (Math.abs(aim - sunX) > 0.0008) { heroLoop.on = requestAnimationFrame(heroLoop); } else { heroLoop.on = 0; } }
  function sunTo(x) { aim = clamp(x, 0.02, 0.98); if (still) { sunX = aim; hero(); return; } if (!heroLoop.on) { heroLoop.on = requestAnimationFrame(heroLoop); } }
  $('hero').addEventListener('pointermove', function (e) { touched = true; sunTo(e.clientX / innerWidth); });
  place(); hero(); if (!still) { sunX = 0.03; aim = 0.03; hero(); setTimeout(function () { if (!touched) { sunTo(0.74); } }, 500); }

  // ---------- headlines: every word rises out of a slit
  all('h2').forEach(function (h) {
    if (still) { return; } var i = 0;
    h.setAttribute('aria-label', h.textContent);
    (function walk(n) { Array.prototype.slice.call(n.childNodes).forEach(function (c) {
      if (c.nodeType === 1) { walk(c); return; } if (c.nodeType !== 3) { return; }
      var f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(function (w) { if (!w) { return; } if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(' ')); return; } var o = document.createElement('span'), s = document.createElement('span'); o.className = 'w'; o.setAttribute('aria-hidden', 'true'); s.textContent = w; s.style.setProperty('--i', i++); o.appendChild(s); f.appendChild(o); }); n.replaceChild(f, c);
    }); })(h);
  });
  all('.yrs li').forEach(function (l, k) { l.style.setProperty('--n', k); });
  var watch = all('h2,.cards3,.yrs,.race');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); reveal(e.target); } }); }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    watch.forEach(function (x) { io.observe(x); });
  } else { watch.forEach(reveal); }
  function reveal(el) { el.classList.add('on'); if (el.classList.contains('cards3')) { Array.prototype.forEach.call(el.children, function (c, k) { setTimeout(function () { c.classList.add('on'); }, 130 * k); }); } if (el.classList.contains('race')) { race(); } }

  // ---------- results: the bars, from our own data file
  var P = { walks: 600, trips: 200, sun: [11.7, 7.5], time: [22, 24] }, raced = false;
  function race() { raced = true; $('r1').style.width = '100%'; $('r2').style.width = (100 * P.sun[1] / P.sun[0]) + '%'; }
  get('real-walks.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || !j.sun) { return; } P = j;
    var el = $('p-walks'); if (el && String(j.walks) !== el.textContent.trim()) { var t = el.querySelector('.w>span') || el; t.textContent = j.walks; }
    $('p-cut').textContent = Math.round(100 * (1 - j.sun[1] / j.sun[0])) + '%'; $('p1').textContent = j.sun[0].toFixed(1) + ' min in the sun'; $('p2').textContent = j.sun[1].toFixed(1) + ' min in the sun'; $('p-more').textContent = Math.round(j.time[1] - j.time[0]); $('p-trips').textContent = j.trips; if (raced) { race(); }
  }).catch(function () { /* the written numbers stay */ });

  // ---------- sheets: each one waits at its end while the next slides over it
  var sheets = all('.sheet:not(.end)'), side = $('side'), row = $('row'), run = 0, how = $('howbox'), rope = $('ropep');
  function measure() {
    if (!still) { run = Math.max(0, row.scrollWidth - innerWidth); side.style.setProperty('--run', Math.round(run * 1.15) + 'px'); }
    sheets.forEach(function (s) { s.style.setProperty('--pin', Math.min(0, innerHeight - s.offsetHeight) + 'px'); });
  }
  var lastY = 0, tick = 0;
  function frame() {
    tick = 0; var y = scrollY, vh = innerHeight;
    $('top').classList.toggle('up', y > lastY + 4 && y > vh * 0.6 ? true : (y < lastY - 4 || y < vh * 0.6 ? false : $('top').classList.contains('up'))); lastY = y;
    if (!still) {
      var r = side.getBoundingClientRect(), len = side.offsetHeight - vh, t = clamp(-r.top / (len || 1), 0, 1); row.style.transform = 'translate3d(' + (-run * t).toFixed(1) + 'px,0,0)';
      var q = how.getBoundingClientRect(); rope.style.setProperty('--p', clamp((vh * 0.72 - q.top - 200) / (q.height - 330), 0, 1).toFixed(4));
      var hs = clamp(y / vh, 0, 1.2); $('scene').style.transform = 'scale(' + (1 + hs * 0.06) + ')'; document.querySelector('.ht').style.opacity = clamp(1.25 - hs * 1.7, 0, 1);
    }
  }
  addEventListener('scroll', function () { if (!tick) { tick = requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', function () { place(); hero(); measure(); size(); draw(); frame(); });
  // links to a section: the marker in front of each sheet holds its true place
  all('a[href^="#"]').forEach(function (a) { a.addEventListener('click', function (e) { var t = $(a.getAttribute('href').slice(1)); if (!t || !t.classList.contains('at')) { return; } e.preventDefault(); scrollTo({ top: t.offsetTop - 30, behavior: still ? 'auto' : 'smooth' }); history.replaceState(null, '', a.getAttribute('href')); var h = t.nextElementSibling && t.nextElementSibling.querySelector('h2'); if (h) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } }); });

  // ---------- move the sun: real streets, real shadows, our route finder
  var A = { lat: 24.4852, lon: 54.3561 }, B = { lat: 24.4928, lon: 54.3566 }, who = { age: 'older', sens: 1, turnW: 0.25 };
  var cv = $('city'), cx = cv.getContext('2d'), C = null, hour = 14, plan = null, view = null, dpr = 1, planT = 0;
  function size() { var r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); fit(); }
  function fit() { if (!C || !cv.width) { return; } var a = C.box, w = cv.width, h = cv.height, k = Math.min(w / (a[2] - a[0]), h / (a[3] - a[1])); view = { k: k, x: w / 2 - k * (a[0] + a[2]) / 2, y: h / 2 + k * (a[1] + a[3]) / 2 }; }
  function px(p) { return [view.x + p[0] * view.k, view.y - p[1] * view.k]; }
  function poly(l, close) { l.forEach(function (p, i) { var q = px(p); if (i) { cx.lineTo(q[0], q[1]); } else { cx.moveTo(q[0], q[1]); } }); if (close) { cx.closePath(); } }
  function load() {
    return get('index.json').then(function (r) { if (!r.ok) { throw 0; } return r.json(); }).then(function (ix) {
      if (ix.counts) { $('c-st').textContent = ix.counts.streets.toLocaleString('en'); $('c-bl').textContent = ix.counts.buildings.toLocaleString('en'); }
      var ks = ST.tilesFor(ST.areaFor(A, B)).filter(function (k) { return ix.tiles.indexOf(k) >= 0; });
      return Promise.all(ks.map(function (k) { return get(k + '.json').then(function (r) { return r.json(); }); })).then(function (l) { var T = {}; ks.forEach(function (k, i) { T[k] = l[i]; }); return ST.unpack(T); });
    }).then(function (f) { var pj = W.projector(A.lat, A.lon), g = ST.graph(f.ways, pj, A, B); return { scene: W.sceneFromServer(f, pj), G: g, ways: f.ways.map(function (w) { return { c: w.c, p: w.p.map(function (q) { return pj.fwd(q[0], q[1]); }) }; }), a: pj.fwd(A.lat, A.lon), b: pj.fwd(B.lat, B.lon), lat: A.lat, lon: A.lon, real: true }; })
      .catch(function () { var d = W.district(), n = d.nodes; return { scene: d.scene, demo: d, from: d.id['0,0'], to: d.id['5,4'], ways: d.edges.map(function (e) { return { c: 2, p: [[n[e.a].x, n[e.a].y], [n[e.b].x, n[e.b].y]] }; }), a: [n[d.id['0,0']].x, 0], b: [n[d.id['5,4']].x, n[d.id['5,4']].y], lat: W.DIST.lat, lon: W.DIST.lon, real: false }; });
  }
  function sunAt(h) { return W.sunFor(2026, 6, 15, h, C.lat, C.lon); }
  function replan() {
    planT = 0; if (!C) { return; } var sun = sunAt(hour), env = S.climate(hour, 'Jul'), R = C.real ? ST.routes(C.G, C.scene, sun, {}) : W.districtRoutes(C.from, C.to, sun, who, env); if (!R.length) { return; }
    R.forEach(function (r) { var p = W.routeProfile(r.pts, C.scene, sun); p.turns = r.turns; r.prof = p; });
    var k = W.pickWalk(R, env, sun, who, 6), s = k.info[k.shortIdx], g = k.info[k.safeIdx]; plan = { s: R[k.shortIdx], g: R[k.safeIdx], same: k.shortIdx === k.safeIdx };
    var mx = Math.max(s.time, g.time), set = function (n, x) { $('b' + n + 's').style.width = (100 * x.strain.sunMin / mx) + '%'; $('b' + n + 'h').style.width = (100 * (x.time - x.strain.sunMin) / mx) + '%'; $('b' + n + 't').textContent = Math.round(x.time) + ' min walk, ' + Math.round(x.strain.sunMin) + ' in the sun'; };
    set(1, s); set(2, g);
    var cut = Math.round(s.strain.sunMin) - Math.round(g.strain.sunMin), more = Math.round(g.time) - Math.round(s.time);
    $('d-says').textContent = cut > 0 ? cut + ' fewer minute' + (cut === 1 ? '' : 's') + ' in the sun, ' + (more > 0 ? 'for ' + more + ' more minute' + (more === 1 ? '' : 's') + ' of walking.' : 'in about the same time.') : 'At this hour the shortest way is just as shaded.';
    draw();
  }
  function draw() {
    if (!C || !view) { return; } var D = dark(), w = cv.width, h = cv.height, sun = sunAt(hour), low = clamp((sun.el - 5) / 40, 0, 1), k = view.k;
    cx.globalAlpha = 1; cx.fillStyle = D ? '#142c2e' : 'rgb(' + [244, Math.round(214 + low * 16), Math.round(160 + low * 32)].join(',') + ')'; cx.fillRect(0, 0, w, h);
    cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.strokeStyle = D ? '#27474a' : '#fff8e2'; [[3, 11], [2, 6], [0, 2.4]].forEach(function (q) { cx.lineWidth = Math.max(1, q[1] * k); cx.beginPath(); C.ways.forEach(function (y) { if (y.c === q[0]) { poly(y.p); } }); cx.stroke(); });
    var B0 = C.scene.bld, inV = function (b) { var q = px(b.p[0]); return q[0] > -200 * dpr && q[1] > -200 * dpr && q[0] < w + 200 * dpr && q[1] < h + 200 * dpr; }, vis = B0.filter(inV);
    if (sun.el > 3) { cx.fillStyle = D ? '#04100f' : '#3a4a63'; cx.globalAlpha = D ? 0.62 : 0.42; cx.beginPath(); vis.forEach(function (b) { var s = W.shadowPoly(b, sun); if (s.length > 2) { if (area(s) < 0) { s.reverse(); } poly(s, true); } }); cx.fill('nonzero'); cx.globalAlpha = 1; }
    cx.fillStyle = D ? '#31585a' : '#d9b777'; cx.strokeStyle = D ? '#3f6d6e' : '#b9914b'; cx.lineWidth = dpr * 0.8; cx.beginPath(); vis.forEach(function (b) { poly(b.p, true); }); cx.fill('nonzero'); cx.stroke();
    if (plan) {
      line(plan.s.pts, D ? '#0b1d1b' : '#fff', 8, null); line(plan.s.pts, D ? '#FF8E7A' : '#B02A1E', 4.5, [11, 9]);
      line(plan.g.pts, D ? '#0b1d1b' : '#fff', 15, null); var cur = null, seg = []; plan.g.prof.samples.forEach(function (q) { var sh = q.s >= 0.5; if (!cur || cur.sh !== sh) { if (cur) { cur.p.push([q.x, q.y]); } cur = { sh: sh, p: [] }; seg.push(cur); } cur.p.push([q.x, q.y]); });
      seg.forEach(function (g) { line(g.p, g.sh ? (D ? '#2FC4B2' : '#0b7a75') : (D ? '#FFBE3D' : '#F0A500'), 9, null); });
    }
    pin(C.a, '#14332F', 'Clinic'); pin(C.b, '#8E1F1F', 'Lake Park'); dial(sun, w);
  }
  function area(p) { var s = 0, i; for (i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return s; }
  function line(p, col, wd, dash) { cx.strokeStyle = col; cx.lineWidth = wd * dpr; cx.setLineDash(dash ? dash.map(function (x) { return x * dpr; }) : []); cx.beginPath(); poly(p); cx.stroke(); cx.setLineDash([]); }
  function pin(p, col, t) { var q = px(p), f = 16 * dpr; cx.font = '600 ' + f + 'px Alexandria,sans-serif'; if (!C.real) { t = t === 'Clinic' ? 'Start' : 'End'; } var tw = cx.measureText(t).width, x = clamp(q[0], tw / 2 + 24 * dpr, cv.width - tw / 2 - 24 * dpr), y = q[1] - 26 * dpr; cx.fillStyle = col; cx.beginPath(); cx.arc(q[0], q[1], 9 * dpr, 0, 7); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 3 * dpr; cx.stroke(); cx.fillStyle = col; cx.beginPath(); cx.roundRect(x - tw / 2 - 14 * dpr, y - 17 * dpr, tw + 28 * dpr, 34 * dpr, 17 * dpr); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, x, y + 1 * dpr); }
  function dial(sun, w) {   // where the sun is, seen from above
    var r = 40 * dpr, x = w - r - 20 * dpr, y = r + 20 * dpr, a = sun.az * Math.PI / 180, d = r * (1 - clamp(sun.el, 0, 90) / 90) * 0.92; cx.fillStyle = '#14332Fe8'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.fillStyle = '#cfe0d9'; cx.font = '600 ' + 11 * dpr + 'px Alexandria,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('N', x, y - r + 9 * dpr);
    if (sun.el > 0) { cx.fillStyle = '#FFBE3D'; cx.beginPath(); cx.arc(x + Math.sin(a) * d, y - Math.cos(a) * d, 9 * dpr, 0, 7); cx.fill(); }
  }
  function label(h) { var H = Math.floor(h), m = Math.round((h - H) * 60); return ((H + 11) % 12 + 1) + (m ? ':' + (m < 10 ? '0' : '') + m : '') + (H >= 12 ? ' pm' : ' am'); }
  function setHour(h, fromUser) { hour = h; if (fromUser) { auto = false; } $('d-time').textContent = label(h); $('d-hour').setAttribute('aria-valuetext', label(h)); requestAnimationFrame(draw); if (!planT) { planT = setTimeout(replan, 60); } }
  $('d-hour').addEventListener('input', function () { setHour(+this.value, true); });
  var auto = true;
  function sweep() {   // once, when the demo comes into view: the sun moves from morning to 2 pm
    if (still || !auto) { return; } var t0 = performance.now(), from = 8, to = 14;
    (function step(t) { if (!auto) { return; } var f = clamp((t - t0) / 3600, 0, 1), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, h = from + (to - from) * e; $('d-hour').value = h; setHour(Math.round(h * 20) / 20); if (f < 1) { requestAnimationFrame(step); } })(t0);
  }
  var begun = false;
  function begin() {
    if (begun) { return; } begun = true;
    load().then(function (c) { C = c; if (!c.real) { $('d-real').textContent = 'The city map did not load, so this is an invented district with the real sun.'; } var xs = [c.a[0], c.b[0]], ys = [c.a[1], c.b[1]];
      if (c.real) { ST.routes(c.G, c.scene, sunAt(14), {}).concat(ST.routes(c.G, c.scene, sunAt(9), {})).forEach(function (r) { r.pts.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); }); }
      var pad = 70; c.box = [Math.min.apply(null, xs) - pad, Math.min.apply(null, ys) - pad * 2.1, Math.max.apply(null, xs) + pad, Math.max.apply(null, ys) + pad * 1.7]; size(); replan();
      if ('IntersectionObserver' in window) { new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); sweep(); } }, { threshold: 0.45 }).observe(cv); }
    });
  }
  if ('IntersectionObserver' in window) { new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); begin(); } }, { rootMargin: '1200px' }).observe(cv); } else { begin(); }

  setTheme(root.dataset.theme || 'light'); measure(); frame();
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { measure(); draw(); if (/^#\w+$/.test(location.hash)) { var t = $(location.hash.slice(1)); if (t && t.classList.contains('at')) { scrollTo(0, t.offsetTop - 30); } } }); }
  addEventListener('load', measure);
  if ('serviceWorker' in navigator && location.protocol === 'https:') { navigator.serviceWorker.register('sw.js').catch(function () { /* works without it */ }); }
  window.__landing = { state: function () { return { real: C && C.real, plan: !!plan, hour: hour }; } };
})();
