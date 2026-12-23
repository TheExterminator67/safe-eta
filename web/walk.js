/* Safe ETA, walking model. Pure functions, no DOM.
   Sun position -> building shadows -> shade along a walking route -> heat strain for a person.
   Coordinates here are local metres: x east, y north. */
(function (root) {
  'use strict';
  var D2R = Math.PI / 180;
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  // ---------- sun position (NOAA solar calculator). ms = UTC milliseconds. az is degrees clockwise from north. ----------
  function sunPosition(ms, lat, lon) {
    var jd = ms / 86400000 + 2440587.5, T = (jd - 2451545.0) / 36525;
    var L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(M * D2R) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * D2R) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * D2R) * 0.000289;
    var om = 125.04 - 1934.136 * T, lam = L0 + C - 0.00569 - 0.00478 * Math.sin(om * D2R);
    var eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om * D2R);
    var decl = Math.asin(Math.sin(eps * D2R) * Math.sin(lam * D2R));
    var y = Math.tan(eps * D2R / 2); y = y * y;
    var eq = 4 / D2R * (y * Math.sin(2 * L0 * D2R) - 2 * e * Math.sin(M * D2R) + 4 * e * y * Math.sin(M * D2R) * Math.cos(2 * L0 * D2R) - 0.5 * y * y * Math.sin(4 * L0 * D2R) - 1.25 * e * e * Math.sin(2 * M * D2R));
    var minUTC = (ms % 86400000) / 60000, tst = ((minUTC + eq + 4 * lon) % 1440 + 1440) % 1440, ha = tst / 4 - 180;
    var la = lat * D2R, cosZ = clamp(Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha * D2R), -1, 1), zen = Math.acos(cosZ);
    var den = Math.cos(la) * Math.sin(zen), azr = den < 1e-9 ? 0 : Math.acos(clamp((Math.sin(la) * cosZ - Math.sin(decl)) / den, -1, 1)) / D2R;
    return { el: 90 - zen / D2R, az: ha > 0 ? (azr + 180) % 360 : (540 - azr) % 360 };
  }
  // Local clock (UTC+4, Abu Dhabi) to UTC milliseconds.
  function localMs(year, month0, day, hour) { return Date.UTC(year, month0, day, hour - 4, 0, 0); }

  // ---------- geometry ----------
  function pointInPoly(px, py, p) {
    var inside = false, i, j = p.length - 1;
    for (i = 0; i < p.length; i++) {
      if ((p[i][1] > py) !== (p[j][1] > py) && px < (p[j][0] - p[i][0]) * (py - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) { inside = !inside; }
      j = i;
    }
    return inside;
  }
  // Distance along a ray (unit direction dx,dy) to a polygon; 0 if the point is inside; Infinity if it misses within L.
  function rayHit(px, py, dx, dy, L, p) {
    if (pointInPoly(px, py, p)) { return 0; }
    var best = Infinity, i, a, b;
    for (i = 0; i < p.length; i++) {
      a = p[i]; b = p[(i + 1) % p.length];
      var ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) { continue; }
      var t = ((a[0] - px) * ey - (a[1] - py) * ex) / den, u = ((a[0] - px) * dy - (a[1] - py) * dx) / den;
      if (t >= 0 && t <= L && u >= 0 && u <= 1 && t < best) { best = t; }
    }
    return best;
  }
  function hull(pts) {
    var p = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    if (p.length < 3) { return p; }
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i;
    for (i = 0; i < p.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) { lo.pop(); } lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p[i]) <= 0) { up.pop(); } up.push(p[i]); }
    lo.pop(); up.pop(); return lo.concat(up);
  }
  var MAX_SHADOW = 150;
  function shadowLen(h, el) { return Math.min(MAX_SHADOW, h / Math.tan(Math.max(el, 1) * D2R)); }
  // Area on the ground that a building shades (convex hull of footprint and the footprint moved along the shadow).
  function shadowPoly(b, sun) {
    var L = shadowLen(b.h, sun.el), sx = -Math.sin(sun.az * D2R) * L, sy = -Math.cos(sun.az * D2R) * L, pts = b.p.slice(), i;
    for (i = 0; i < b.p.length; i++) { pts.push([b.p[i][0] + sx, b.p[i][1] + sy]); }
    return hull(pts);
  }

  // ---------- scene: buildings, covered walkways, trees, places to rest ----------
  var CELL = 40;
  function PointGrid() { this.m = {}; }
  PointGrid.prototype.add = function (x, y, tag) { var k = Math.floor(x / 10) + ',' + Math.floor(y / 10); (this.m[k] = this.m[k] || []).push({ x: x, y: y, tag: tag }); };
  PointGrid.prototype.near = function (x, y, r) {
    var cx = Math.floor(x / 10), cy = Math.floor(y / 10), n = Math.ceil(r / 10), i, j, k, l, q;
    for (i = -n; i <= n; i++) { for (j = -n; j <= n; j++) {
      l = this.m[(cx + i) + ',' + (cy + j)]; if (!l) { continue; }
      for (k = 0; k < l.length; k++) { q = l[k]; if (Math.hypot(q.x - x, q.y - y) <= r) { return q; } }
    } }
    return null;
  };
  function densify(line, step, fn) {
    var i, d, n, k;
    for (i = 0; i < line.length - 1; i++) {
      d = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]); n = Math.max(1, Math.ceil(d / step));
      for (k = 0; k < n; k++) { fn(line[i][0] + (line[i + 1][0] - line[i][0]) * k / n, line[i][1] + (line[i + 1][1] - line[i][1]) * k / n); }
    }
    if (line.length) { fn(line[line.length - 1][0], line[line.length - 1][1]); }
  }
  // s: { buildings:[{p:[[x,y]..],h}], covered:[[[x,y]..]], trees:[[x,y]], refuges:[{x,y,type}] }
  function makeScene(s) {
    var scene = { bld: s.buildings || [], cov: new PointGrid(), tree: new PointGrid(), ref: new PointGrid(), refList: s.refuges || [], idx: {} }, i, b, x0, x1, y0, y1, cx, cy, j;
    (s.covered || []).forEach(function (l) { densify(l, 4, function (x, y) { scene.cov.add(x, y); }); });
    (s.trees || []).forEach(function (t) { scene.tree.add(t[0], t[1]); });
    scene.refList.forEach(function (r) { scene.ref.add(r.x, r.y, r.type); });
    for (i = 0; i < scene.bld.length; i++) {
      b = scene.bld[i]; x0 = y0 = Infinity; x1 = y1 = -Infinity;
      b.p.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
      for (cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) { for (cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
        j = cx + ',' + cy; (scene.idx[j] = scene.idx[j] || []).push(i);
      } }
    }
    return scene;
  }
  // Shade at a point: 0 = full direct sun, 1 = fully shaded. Sun lower than 5 degrees counts as no direct sun.
  function shadeAt(x, y, scene, sun) {
    if (sun.el < 5) { return 1; }
    if (scene.cov.near(x, y, 5)) { return 1; }
    var sx = Math.sin(sun.az * D2R), sy = Math.cos(sun.az * D2R), tn = Math.tan(sun.el * D2R), seen = {}, best = 0;
    var maxL = MAX_SHADOW, ex = x + sx * maxL, ey = y + sy * maxL;
    var cx0 = Math.floor(Math.min(x, ex) / CELL), cx1 = Math.floor(Math.max(x, ex) / CELL), cy0 = Math.floor(Math.min(y, ey) / CELL), cy1 = Math.floor(Math.max(y, ey) / CELL), cx, cy, l, k, id, b, d;
    for (cx = cx0; cx <= cx1; cx++) { for (cy = cy0; cy <= cy1; cy++) {
      l = scene.idx[cx + ',' + cy]; if (!l) { continue; }
      for (k = 0; k < l.length; k++) {
        id = l[k]; if (seen[id]) { continue; } seen[id] = 1; b = scene.bld[id];
        d = rayHit(x, y, sx, sy, Math.min(MAX_SHADOW, b.h / tn), b.p);
        if (d !== Infinity) { return 1; }
      }
    } }
    if (scene.tree.near(x, y, 5)) { best = 0.6; }
    return best;
  }

  // ---------- a route through the scene ----------
  // pts: [[x,y]..]. Returns length, samples with shade, shade share, longest sunny stretch, rest places along the way.
  function routeProfile(pts, scene, sun, opt) {
    opt = opt || {}; var step = opt.step || 15, side = opt.side === undefined ? 6 : opt.side, samples = [], pos = 0, total = 0, i;
    for (i = 0; i < pts.length - 1; i++) {
      var dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], d = Math.hypot(dx, dy);
      if (d < 0.01) { continue; }
      var n = Math.max(1, Math.round(d / step)), nx = -dy / d, ny = dx / d, k;
      for (k = 0; k < n; k++) {
        var f = (k + 0.5) / n, x = pts[i][0] + dx * f, y = pts[i][1] + dy * f;
        var s = side > 0 ? Math.max(shadeAt(x + nx * side, y + ny * side, scene, sun), shadeAt(x - nx * side, y - ny * side, scene, sun)) : shadeAt(x, y, scene, sun);
        samples.push({ x: x, y: y, s: s, at: total + d * f, len: d / n });
      }
      total += d;
    }
    var shadeLen = 0, sunRun = 0, longest = 0;
    samples.forEach(function (q) { shadeLen += q.s * q.len; if (q.s < 0.5) { sunRun += q.len; longest = Math.max(longest, sunRun); } else { sunRun = 0; } });
    // places to rest or cool down within 40 m of the route
    var stops = [], seenR = {};
    samples.forEach(function (q) {
      var r = scene.ref.near(q.x, q.y, 40);
      if (r) { var key = r.x.toFixed(0) + ',' + r.y.toFixed(0); if (!seenR[key]) { seenR[key] = 1; stops.push({ x: r.x, y: r.y, type: r.tag, at: q.at }); } }
    });
    var marks = [0].concat(stops.map(function (s) { return s.at; }), [total]).sort(function (a, b) { return a - b; }), gap = 0;
    for (i = 1; i < marks.length; i++) { gap = Math.max(gap, marks[i] - marks[i - 1]); }
    return { lenM: total, samples: samples, shadeFrac: total > 0 ? shadeLen / total : 1, longestSunM: longest, stops: stops, maxGapM: gap };
  }

  // ---------- the person ----------
  var PACE = { child: 1.1, adult: 1.4, older: 1.0, mobility: 0.7, walker: 0.65, wheelchair: 0.9 };
  var MOBILE = { mobility: 1, walker: 1, wheelchair: 1 };                  // m/s at comfortable temperature
  var SENS = [1, 1.25, 1.5];                                           // typical, sensitive, very sensitive
  var WEIGHTS = { heat: 0.35, sun: 0.35, gap: 0.15, dur: 0.15 };      // placeholders
  var SUN_HEAT_C = 8;                                                  // placeholder: full direct sun at high elevation adds this much to the shade heat index
  function walkMin(lenM, env, person) {
    var heatH = clamp((env.hi - 27) / 27, 0, 1);
    return lenM / ((person.pace || PACE[person.age] || 1.4) * (1 - 0.2 * heatH) * (1 - 0.05 * person.sens)) / 60;
  }
  function label(r) { return r >= 75 ? 'Severe' : (r >= 50 ? 'High' : (r >= 25 ? 'Moderate' : 'Low')); }
  function strain(env, prof, sun, person) {
    var timeMin = walkMin(prof.lenM, env, person), elevF = clamp(sun.el / 55, 0, 1), sunFrac = 1 - prof.shadeFrac, heatH = clamp((env.hi - 27) / 27, 0, 1);
    var mult = SENS[person.sens] * ({ older: 1.15, child: 1.1, mobility: 1.3, walker: 1.3, wheelchair: 1.3 }[person.age] || 1);
    var effHI = env.hi + SUN_HEAT_C * sunFrac * elevF, sunMin = timeMin * sunFrac;
    var heat = clamp(mult * (effHI - 27) / 27, 0, 1), sunL = clamp(mult * sunMin * elevF / 20, 0, 1);
    var mob = MOBILE[person.age] || person.restGap, gap = clamp(prof.maxGapM / (person.restGap || (MOBILE[person.age] ? 300 : 800)), 0, 1) * (mob ? Math.max(heatH, 0.4) : heatH), dur = clamp(timeMin / 30, 0, 1) * heatH;
    var score = 100 * (WEIGHTS.heat * heat + WEIGHTS.sun * sunL + WEIGHTS.gap * gap + WEIGHTS.dur * dur);
    // For ranking only: the same sum without the 0-100 ceiling, so routes can still be told apart on the hottest days.
    var rank = 100 * (WEIGHTS.heat * Math.max(0, mult * (effHI - 27) / 27) + WEIGHTS.sun * mult * sunMin * elevF / 20 + WEIGHTS.gap * gap + WEIGHTS.dur * timeMin / 30 * heatH);
    return { score: score, rank: rank, label: label(score), effHI: effHI, sunMin: sunMin, timeMin: timeMin };
  }
  // routes: [{ prof, ... }]. accept: extra minutes the person will walk. Returns indices and the comparison.
  // Optional k-nearest-neighbour preference model. No clinical labels.
  function preference(samples, point) {
    if (!samples || samples.length < 3) return null;
    var nearest = samples.map(function(s){
      return { d: Math.hypot.apply(null, point.map(function(x,i){return x-s.x[i];})), y:s.y };
    }).sort(function(a,b){return a.d-b.d;}).slice(0,3);
    var den=0, sum=0;
    nearest.forEach(function(n){var w=1/(0.05+n.d);den+=w;sum+=w*n.y;});
    return sum/den;
  }
  function pickWalk(routes, env, sun, person, accept) {
    // cost = heat strain, plus a small penalty per turn for people who want simple routes
    var info = routes.map(function (r) { var s = strain(env, r.prof, sun, person); return { strain: s, time: s.timeMin, cost: s.rank + (person.turnW || 0) * Math.min(r.prof.turns || 0, 20) }; });
    var ok = routes.map(function (r) { return !(person.avoidSteps && r.stepFree === false); });
    if (!ok.some(Boolean)) { ok = routes.map(function () { return true; }); }
    var short = -1, i;
    for (i = 0; i < routes.length; i++) { if (ok[i] && (short < 0 || info[i].time < info[short].time)) { short = i; } }
    var eligible = [];
    for (i = 0; i < routes.length; i++) {
      var p = routes[i].prof, lim = person.limits || {}, failures = [];
      if (person.avoidSteps && routes[i].stepFree === false) failures.push('stairs');
      if (lim.sun != null && (person.unknown || !(info[i].strain.sunMin <= lim.sun))) failures.push('sun');
      if (lim.gap != null && (person.unknown || !(p.benchGap <= lim.gap))) failures.push('rest gap');
      if (lim.length != null && !(p.lenM <= lim.length)) failures.push('distance');
      info[i].failures = failures;
      info[i].features = [info[i].time/30, info[i].strain.sunMin/15, p.maxGapM/500, env.hi/50];
      info[i].preference = preference(person.ratings, info[i].features);
      if (info[i].preference != null) info[i].cost += 3*(1-info[i].preference);
      info[i].cost += (routes[i].barrier || 0) / 10;
      if (!failures.length && ok[i]) eligible.push(i);
    }
    var best = eligible.length ? eligible.reduce(function(a,b){return info[a].time <= info[b].time ? a : b;}) : short;
    var ceiling = info[best].time + accept;
    var noMatch = !eligible.length;
    for (i = 0; i < routes.length; i++) {
      if (ok[i] && !info[i].failures.length && info[i].time <= ceiling + 1e-9 && (info[i].cost < info[best].cost - 1e-9)) { best = i; }
    }
    return { noMatch: noMatch, shortIdx: short, safeIdx: best, info: info };
  }

  function levelFor(env, sunFrac, person) {
    var sens = person.sens + (person.age === 'older' || MOBILE[person.age] ? 1 : 0);
    if (env.hi >= 51) { return 'severe'; }
    if (env.hi >= 39 || (env.hi >= 32 && sens >= 2 && sunFrac > 0.4)) { return 'high'; }
    return 'low';
  }
  var PROMPTS = {
    low: { en: 'Heat estimate only. Check conditions before leaving.', ar: 'تقدير للحرارة فقط. تحقق من الظروف قبل الانطلاق.', ur: 'یہ پیدل سفر ٹھیک ہے۔ پانی ساتھ رکھیں۔', hi: 'यह पैदल रास्ता ठीक है। पानी साथ रखें।' },
    high: { en: 'Hot walk. Take the shaded route, rest at the marked stops and drink water.', ar: 'مشوار حار. اتبع الطريق المظلل واسترح في المحطات المحددة واشرب الماء.', ur: 'گرم راستہ ہے۔ سایہ دار راستہ لیں، نشان زدہ جگہوں پر آرام کریں اور پانی پئیں۔', hi: 'गर्म रास्ता है। छायादार रास्ता लें, चिह्नित जगहों पर आराम करें और पानी पिएँ।' },
    severe: { en: 'Extreme heat. If you can, wait or go by car. If you must walk, use the shaded route, stop often and drink water.', ar: 'حرارة شديدة جدًا. إن أمكن فانتظر أو استخدم السيارة. وإن اضطررت للمشي فاتبع الطريق المظلل وتوقف كثيرًا واشرب الماء.', ur: 'شدید گرمی ہے۔ ہو سکے تو انتظار کریں یا گاڑی میں جائیں۔ پیدل جانا ضروری ہو تو سایہ دار راستہ لیں، بار بار رکیں اور پانی پئیں۔', hi: 'भीषण गर्मी है। हो सके तो रुकें या गाड़ी से जाएँ। पैदल जाना ज़रूरी हो तो छायादार रास्ता लें, बार-बार रुकें और पानी पिएँ।' }
  };

  function compareWalk(env, sun, person, routes, accept, labelFn) {
    var pk = pickWalk(routes, env, sun, person, accept), a = routes[pk.shortIdx], b = routes[pk.safeIdx], ia = pk.info[pk.shortIdx], ib = pk.info[pk.safeIdx];
    var reasons = [], same = pk.shortIdx === pk.safeIdx, name = labelFn || function (i) { return 'route ' + (i + 1); };
    reasons.push('Sun is ' + Math.round(sun.el) + '\u00B0 above the horizon' + (sun.el < 5 ? ', so there is no direct sun.' : '. Heat index in the shade is ' + Math.round(env.hi) + '\u00B0C (' + env.band.toLowerCase() + '); in the open sun it feels closer to ' + Math.round(env.hi + SUN_HEAT_C * clamp(sun.el / 55, 0, 1)) + '\u00B0C.'));
    if (same) {
      reasons.push('No other route within ' + accept + ' extra minutes is easier on the body, so the shortest walk is also the best one.');
    } else {
      reasons.push('The shade-first walk takes ' + Math.round((ib.time - ia.time) * 10) / 10 + ' min longer but is ' + Math.round(100 * (b.prof.shadeFrac - a.prof.shadeFrac)) + ' points more shaded, and cuts the longest stretch in direct sun from ' + Math.round(a.prof.longestSunM) + ' m to ' + Math.round(b.prof.longestSunM) + ' m.');
    }
    if (b.prof.stops.length) { reasons.push('There ' + (b.prof.stops.length === 1 ? 'is 1 place' : 'are ' + b.prof.stops.length + ' places') + ' to rest or cool down within 40 m of the shade-first route; the longest gap between them is ' + Math.round(b.prof.maxGapM) + ' m.'); }
    else { reasons.push('No benches, shelters or cool indoor places were found near this route, so plan to carry water.'); }
    if (person.age !== 'adult' || person.sens > 0) { reasons.push('Scores are raised for this person (' + ({ older: 'older adult', child: 'child', mobility: 'reduced mobility', walker: 'cane or walker', wheelchair: 'wheelchair user', adult: 'adult' }[person.age]) + (person.sens ? ', heat-sensitive' : '') + ')' + (MOBILE[person.age] ? ', the pace is ' + (person.pace || PACE[person.age]) + ' m/s, and long gaps between places to rest count heavily.' : ' and the walking pace is slower.')); }
    return {
      env: env, sun: sun, person: person, same: same, accept: accept, reasons: reasons, level: levelFor(env, 1 - b.prof.shadeFrac, person),
      short: { prof: a.prof, time: ia.time, strain: ia.strain }, safe: { prof: b.prof, time: ib.time, strain: ib.strain },
      extraMin: ib.time - ia.time, cut: ia.strain.score > 0 ? Math.round((ia.strain.score - ib.strain.score) / ia.strain.score * 100) : 0,
      shortIdx: pk.shortIdx, safeIdx: pk.safeIdx
    };
  }

  // ---------- a made-up district for simulation mode (invented layout, real sun) ----------
  var DIST = { lat: 24.47, lon: 54.37, NX: 7, NY: 5, DX: 110, DY: 90, ROAD: 20,
    avenues: ['Corniche Road', 'Al Salam Street', 'Arcade Avenue', 'Khalifa Street', 'Hamdan Street'] };
  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var _district = null;
  function district() {
    if (_district) { return _district; }
    var rnd = mulberry(11), heights = [10, 14, 22, 36, 55, 80, 120], nodes = [], edges = [], b = [], trees = [], covered = [], refuges = [], i, j, id = {};
    for (j = 0; j < DIST.NY; j++) { for (i = 0; i < DIST.NX; i++) {
      id[i + ',' + j] = nodes.length; nodes.push({ i: i, j: j, x: i * DIST.DX, y: j * DIST.DY, name: DIST.avenues[j] + ' / ' + (i + 1) + (i === 0 ? 'st' : (i === 1 ? 'nd' : (i === 2 ? 'rd' : 'th'))) + ' St' });
    } }
    for (j = 0; j < DIST.NY; j++) { for (i = 0; i < DIST.NX; i++) {
      if (i + 1 < DIST.NX) { edges.push({ a: id[i + ',' + j], b: id[(i + 1) + ',' + j] }); }
      if (j + 1 < DIST.NY) { edges.push({ a: id[i + ',' + j], b: id[i + ',' + (j + 1)] }); }
    } }
    var half = DIST.ROAD / 2;
    for (j = 0; j < DIST.NY - 1; j++) { for (i = 0; i < DIST.NX - 1; i++) {
      var x0 = i * DIST.DX + half, x1 = (i + 1) * DIST.DX - half, y0 = j * DIST.DY + half, y1 = (j + 1) * DIST.DY - half;
      if ((i === 2 && j === 1) || (i === 4 && j === 2)) {   // parks: trees, no buildings
        var tx, ty; for (tx = x0 + 10; tx < x1; tx += 18) { for (ty = y0 + 10; ty < y1; ty += 18) { trees.push([tx, ty]); } }
        continue;
      }
      var low = j === 0 ? 0 : 2;                                  // low-rise by the water, taller inland
      var h = heights[Math.min(heights.length - 1, Math.floor(rnd() * 4) + low + (rnd() > 0.7 ? 1 : 0))];
      b.push({ p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h: h });
    } }
    var x;
    for (x = 0; x <= (DIST.NX - 1) * DIST.DX; x += 12) { trees.push([x, -7]); trees.push([x, 7]); }   // palms along the Corniche
    covered.push([[DIST.DX * 1, 2 * DIST.DY], [DIST.DX * 4, 2 * DIST.DY]]);                          // arcade on Arcade Avenue
    refuges.push({ x: 2 * DIST.DX + 12, y: 2 * DIST.DY + 8, type: 'mall' }, { x: 5 * DIST.DX - 10, y: 3 * DIST.DY - 8, type: 'cafe' },
      { x: 1 * DIST.DX, y: 5, type: 'shelter' }, { x: 3 * DIST.DX, y: 5, type: 'bench' }, { x: 5 * DIST.DX, y: 5, type: 'bench' },
      { x: 3 * DIST.DX, y: 1 * DIST.DY + 8, type: 'cafe' }, { x: 6 * DIST.DX - 8, y: 4 * DIST.DY, type: 'mall' });
    var steps = {}; [[1, 1, 2, 1], [3, 2, 3, 3], [4, 3, 5, 3]].forEach(function (q) { var A = id[q[0] + ',' + q[1]], B = id[q[2] + ',' + q[3]]; steps[Math.min(A, B) + '-' + Math.max(A, B)] = 1; });
    edges.forEach(function (e) { e.steps = !!steps[Math.min(e.a, e.b) + '-' + Math.max(e.a, e.b)]; });
    _district = { nodes: nodes, edges: edges, buildings: b, trees: trees, covered: covered, refuges: refuges, scene: makeScene({ buildings: b, covered: covered, trees: trees, refuges: refuges }), id: id,
      w: (DIST.NX - 1) * DIST.DX, h: (DIST.NY - 1) * DIST.DY };
    return _district;
  }
  function dijkstra(d, from, to, cost) {
    var n = d.nodes.length, dist = [], prev = [], done = [], i, k;
    for (i = 0; i < n; i++) { dist.push(Infinity); prev.push(-1); done.push(false); }
    dist[from] = 0;
    while (true) {
      var u = -1, best = Infinity;
      for (i = 0; i < n; i++) { if (!done[i] && dist[i] < best) { u = i; best = dist[i]; } }
      if (u < 0 || u === to) { break; }
      done[u] = true;
      for (k = 0; k < d.edges.length; k++) {
        var e = d.edges[k], v = e.a === u ? e.b : (e.b === u ? e.a : -1);
        if (v < 0) { continue; }
        var w = dist[u] + cost(k); if (w === Infinity) { continue; }
        if (w < dist[v]) { dist[v] = w; prev[v] = u; }
      }
    }
    if (dist[to] === Infinity) { return null; }
    var path = [to], cur = to; while (cur !== from) { cur = prev[cur]; path.unshift(cur); }
    return path;
  }
  // Candidate routes between two nodes: from the shortest walk to ever more shade-seeking ones.
  function districtRoutes(from, to, sun, person, env) {
    var d = district(), seen = {}, out = [], lams = [0, 0.4, 1, 2, 4, 8, 16];
    var ep = d.edges.map(function (e) {
      var a = d.nodes[e.a], b = d.nodes[e.b], p = routeProfile([[a.x, a.y], [b.x, b.y]], d.scene, sun);
      return { lenM: p.lenM, sunM: p.lenM * (1 - p.shadeFrac) };
    });
    lams.forEach(function (lam) {
      var path = dijkstra(d, from, to, function (k) { if ((person.avoidSteps || MOBILE[person.age]) && d.edges[k].steps) { return Infinity; } return ep[k].lenM / 1.2 / 60 + lam * ep[k].sunM / 1.2 / 60; });
      if (!path) { return; }
      var key = path.join('-'); if (seen[key]) { return; } seen[key] = 1;
      var pts = path.map(function (n) { return [d.nodes[n].x, d.nodes[n].y]; });
      out.push({ path: path, pts: pts, prof: routeProfile(pts, d.scene, sun) });
    });
    return out;
  }

  function sunFor(year, month0, day, hour, lat, lon) { return sunPosition(localMs(year, month0, day, hour), lat, lon); }

  // Test bench over the made-up district.
  function walkBench(accept) {
    var d = district(), env0 = { Jan: [21, 62], Mar: [27, 58], May: [35, 50], Jul: [38, 60], Oct: [32, 58], Dec: [22, 64] }, months = { Jan: 0, Mar: 2, May: 4, Jul: 6, Oct: 9, Dec: 11 };
    var hoursL = [10, 14, 16], people = [{ age: 'adult', sens: 0 }, { age: 'older', sens: 1 }], rnd = mulberry(5), trips = [], t, n = d.nodes.length;
    while (trips.length < 14) { var a = Math.floor(rnd() * n), b = Math.floor(rnd() * n); if (a !== b && Math.hypot(d.nodes[a].x - d.nodes[b].x, d.nodes[a].y - d.nodes[b].y) >= 300) { trips.push([a, b]); } }
    var N = 0, sShort = 0, sSafe = 0, extra = 0, shGain = 0, differ = 0, hotN = 0, hotShort = 0, hotSafe = 0, sunShort = 0, sunSafe = 0, scoresShort = [], scoresSafe = [];
    Object.keys(months).forEach(function (m) { hoursL.forEach(function (h) { people.forEach(function (person) {
      var sun = sunFor(2026, months[m], 15, h, DIST.lat, DIST.lon), e0 = env0[m];
      var hi = heatIdx(e0[0] + (h >= 12 && h <= 16 ? 5 : 0), e0[1]), env = { hi: hi, temp: e0[0], rh: e0[1] };
      trips.forEach(function (tr) {
        var routes = districtRoutes(tr[0], tr[1], sun, person, env), pk = pickWalk(routes, env, sun, person, accept), A = routes[pk.shortIdx], B = routes[pk.safeIdx];
        N++; sShort += pk.info[pk.shortIdx].strain.score; sSafe += pk.info[pk.safeIdx].strain.score; extra += pk.info[pk.safeIdx].time - pk.info[pk.shortIdx].time;
        shGain += B.prof.shadeFrac - A.prof.shadeFrac; sunShort += pk.info[pk.shortIdx].strain.sunMin; sunSafe += pk.info[pk.safeIdx].strain.sunMin;
        scoresShort.push(pk.info[pk.shortIdx].strain.score); scoresSafe.push(pk.info[pk.safeIdx].strain.score);
        if (pk.shortIdx !== pk.safeIdx) { differ++; }
        if (sun.el > 40 && env.hi >= 39) { hotN++; hotShort += pk.info[pk.shortIdx].strain.score; hotSafe += pk.info[pk.safeIdx].strain.score; }
      });
    }); }); });
    return { n: N, shortMean: sShort / N, safeMean: sSafe / N, meanExtra: extra / N, shadeGain: shGain / N, differShare: differ / N, sunMinShort: sunShort / N, sunMinSafe: sunSafe / N,
      hotN: hotN, hotShort: hotN ? hotShort / hotN : 0, hotSafe: hotN ? hotSafe / hotN : 0, short: scoresShort, safe: scoresSafe };
  }
  function heatIdx(tc, rh) {   // same NWS formula as logic.js, kept local so this file stands alone
    var t = tc * 9 / 5 + 32; if (t < 80) { return tc; }
    var hi = -42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh - 0.00683783 * t * t - 0.05481717 * rh * rh + 0.00122874 * t * t * rh + 0.00085282 * t * rh * rh - 0.00000199 * t * t * rh * rh;
    return (hi - 32) * 5 / 9;
  }

  // ---------- live data helper: lat/lon features from the server -> local metres ----------
  function projector(lat0, lon0) {
    var kx = 111320 * Math.cos(lat0 * D2R), ky = 110540;
    return { fwd: function (lat, lon) { return [(lon - lon0) * kx, (lat - lat0) * ky]; }, inv: function (x, y) { return [lat0 + y / ky, lon0 + x / kx]; } };
  }
  function sceneFromServer(f, pj) {
    return makeScene({
      buildings: (f.buildings || []).map(function (b) { return { h: b.h, p: b.p.map(function (q) { return pj.fwd(q[0], q[1]); }) }; }),
      covered: (f.covered || []).map(function (l) { return l.map(function (q) { return pj.fwd(q[0], q[1]); }); }),
      trees: (f.trees || []).map(function (q) { return pj.fwd(q[0], q[1]); }),
      refuges: (f.refuges || []).map(function (r) { var q = pj.fwd(r.lat, r.lon); return { x: q[0], y: q[1], type: r.type }; })
    });
  }

  var api = { sunPosition: sunPosition, sunFor: sunFor, localMs: localMs, makeScene: makeScene, shadeAt: shadeAt, routeProfile: routeProfile, shadowPoly: shadowPoly, hull: hull,
    strain: strain, walkMin: walkMin, pickWalk: pickWalk, compareWalk: compareWalk, PROMPTS: PROMPTS, WEIGHTS: WEIGHTS, SUN_HEAT_C: SUN_HEAT_C, PACE: PACE, district: district, DIST: DIST,
    districtRoutes: districtRoutes, dijkstra: dijkstra, walkBench: walkBench, projector: projector, sceneFromServer: sceneFromServer, label: label, clamp: clamp };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.SafeWalk = api; }
})(typeof self !== 'undefined' ? self : this);
