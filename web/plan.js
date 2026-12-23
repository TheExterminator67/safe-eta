/* DARB limits planner. Pure functions, no DOM, no network: runs in the browser and in Node (tests/plan.test.js).
   Rule 1: a personal limit is checked before anything is ranked. Rule 2: a limit is never relaxed silently.
   Rule 3: missing map data is never counted as proof. Every limit ends as "fits", "over" or "unknown". */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var W = node ? require('./walk.js') : root.SafeWalk, ST = node ? require('./streets.js') : root.DarbStreets, S = node ? require('./logic.js') : root.SafeETA;
  var STEP = 8, REACH = 40, SIDE = 6;             // metres: sample spacing, how far off the route a rest place may be, half a street
  var LATEST = 19 * 60;                           // the departure search stops at 7 pm
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function decode(text) {
    var names = [], types = [], D = { ways: [], buildings: [], covered: [], trees: [], refuges: [] };
    function pts(a) { var y = 2448000, x = 5435000; return a.map(function (s) { var q = s.split(','); y += +q[0]; x += +q[1]; return [y / 1e5, x / 1e5]; }); }
    text.trim().split('\n').forEach(function (l, i) {
      var k = l[0], a = l.split(' '), h;
      if (k === 'N') { names = l.slice(2).split('|'); } else if (k === 'R') { types = l.slice(2).split('|'); }
      else if (k === 'W') { h = a[0].slice(1).split(','); D.ways.push({ id: i, c: +h[0], f: +h[1], n: +h[2] < 0 ? '' : names[+h[2]], p: pts(a.slice(1)) }); }
      else if (k === 'B') { h = a[0].slice(1).split(','); D.buildings.push({ h: +h[0], r: +h[1], p: pts(a.slice(1)) }); }
      else if (k === 'T') { D.trees = pts(a.slice(1)); }
      else if (k === 'Q') { D.refuges = pts(a.slice(1)).map(function (p, j) { return { lat: p[0], lon: p[1], type: types[j] }; }); }
    });
    return D;
  }

  // ctx: everything about one pair of places. `known` leaves out buildings whose height is only assumed.
  function context(D, from, to) {
    var pj = W.projector(from.lat, from.lon), seen = {};
    var rests = D.refuges.filter(function (r) { var k = r.type + r.lat + ',' + r.lon; if (seen[k]) { return false; } seen[k] = 1; return true; })
      .map(function (r) { var q = pj.fwd(r.lat, r.lon); return { x: q[0], y: q[1], lat: r.lat, lon: r.lon, type: r.type }; });
    return { pj: pj, scene: W.sceneFromServer(D, pj), known: W.sceneFromServer({ buildings: D.buildings.filter(function (b) { return b.r; }), covered: D.covered, trees: D.trees, refuges: [] }, pj),
      G: ST.graph(D.ways, pj, from, to), rests: rests, sunAt: {}, lat: from.lat, lon: from.lon };
  }
  // o.env(minute): live forecast. Without it, typical weather for the month.
  function envAt(o, minute) { return (o.env && o.env(minute)) || S.climate(minute / 60, MONTHS[o.month]); }
  function sunAt(ctx, o, minute) {
    var m = Math.round(minute), k = (o.year || 2026) + '/' + o.month + '/' + (o.day || 15) + '/' + m;
    return ctx.sunAt[k] || (ctx.sunAt[k] = W.sunFor(o.year || 2026, o.month, o.day || 15, m / 60, ctx.lat, ctx.lon));
  }

  // Walk along the line, minute by minute. Two sun figures: `lo` keeps to the shadier side, `hi` stays on the mapped line and ignores assumed building heights.
  function measure(ctx, r, o) {
    var env = envAt(o, o.minute), min = W.walkMin(r.lenM, env, o.person), perM = min / r.lenM, at = 0, i, k, S1 = [], lo = 0, hi = 0, cov = 0;
    for (i = 0; i < r.pts.length - 1; i++) {
      var a = r.pts[i], b = r.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); if (d < 0.01) { continue; }
      var n = Math.max(1, Math.round(d / STEP)), nx = -dy / d * SIDE, ny = dx / d * SIDE;
      for (k = 0; k < n; k++) {
        var f = (k + 0.5) / n, x = a[0] + dx * f, y = a[1] + dy * f, m = at + d * f, sun = sunAt(ctx, o, o.minute + m * perM), len = d / n;
        var c = ctx.scene.cov.near(x, y, 5) ? 1 : 0;
        var best = Math.max(W.shadeAt(x, y, ctx.scene, sun), W.shadeAt(x + nx, y + ny, ctx.scene, sun), W.shadeAt(x - nx, y - ny, ctx.scene, sun)), sure = Math.min(best, W.shadeAt(x, y, ctx.known, sun));
        lo += (1 - best) * len * perM; hi += (1 - sure) * len * perM; if (c) { cov += len; }
        S1.push({ x: x, y: y, at: m, len: len, lo: best, hi: sure, cover: c });
      }
      at += d;
    }
    // sun / shade stretches: sun = sunny on both figures, maybe = shaded only if you keep to the shadier side
    var segs = [];
    S1.forEach(function (q) { var kd = q.cover ? 'cover' : (q.hi >= 0.5 ? 'shade' : (q.lo >= 0.5 ? 'maybe' : 'sun')), l = segs[segs.length - 1]; if (l && l.kind === kd) { l.to = q.at + q.len / 2; l.pts.push([q.x, q.y]); } else { segs.push({ kind: kd, from: q.at - q.len / 2, to: q.at + q.len / 2, pts: [[q.x, q.y]] }); } });
    var stops = [];
    ctx.rests.forEach(function (p) {
      if (!o.rest[p.type]) { return; } var bd = Infinity, ba = 0; S1.forEach(function (q) { var d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; ba = q.at; } });
      if (bd <= REACH) { stops.push({ at: ba, off: bd, type: p.type, x: p.x, y: p.y, lat: p.lat, lon: p.lon }); }
    });
    stops.sort(function (p, q) { return p.at - q.at; });
    // longest walk between two chances to sit, including the walk to the place and back to the route
    var marks = [{ at: 0, off: 0 }].concat(stops, [{ at: r.lenM, off: 0 }]), gap = 0, gapFrom = 0;
    for (i = 1; i < marks.length; i++) { var g = marks[i].at - marks[i - 1].at + marks[i].off + marks[i - 1].off; if (g > gap) { gap = g; gapFrom = marks[i - 1].at; } }
    var cross = 0, was = false, pos = 0, crossAt = []; (r.es || []).forEach(function (e) { var c1 = !!(ctx.G.E[e].f & 2); if (c1 && !was) { cross++; crossAt.push(pos); } was = c1; pos += ctx.G.E[e].len; });
    // how far the pins are from the street the walk starts and ends on; that part is not on any mapped path
    var door = [ctx.G.offA || 0, ctx.G.offB || 0].map(function (v) { return v > 5 ? v : 0; });
    return { r: r, door: door, len: Math.round(r.lenM * 10) / 10, min: min, sunLo: Math.min(lo, hi), sunHi: hi, shadeLo: 1 - hi / min, shadeHi: 1 - Math.min(lo, hi) / min, cover: cov, segs: segs, stops: stops, gap: Math.round(gap * 10) / 10, gapFrom: gapFrom,
      stairs: r.stairs || 0, crossings: cross, crossAt: crossAt, turns: r.turns || 0, perM: perM, samples: S1, env: env };
  }

  function num(v) { return v === null || v === undefined || v === '' ? null : Number(v); }
  // limits: { sun: minutes, gap: metres, len: metres }. Blank = no limit. Zero is a real limit.
  function judge(m, o) {
    var L = o.limits || {}, out = [], E = 1e-9, s = num(L.sun), g = num(L.gap), l = num(L.len);
    if (s !== null) { out.push({ k: 'sun', limit: s, lo: m.sunLo, hi: m.sunHi, status: m.sunHi <= s + E ? 'fits' : (m.sunLo > s + E ? 'over' : 'unknown') }); }
    if (g !== null) { out.push({ k: 'gap', limit: g, value: m.gap, stops: m.stops.length, status: m.gap <= g + E ? 'fits' : 'over' }); }
    if (l !== null) { var d = m.door ? m.door[0] + m.door[1] : 0; out.push({ k: 'len', limit: l, value: m.len, door: d, status: m.len > l + E ? 'over' : (m.len + d <= l + E ? 'fits' : 'unknown') }); }
    if (o.noStairs || o.wheels) { out.push({ k: 'stairs', value: m.stairs, status: m.stairs ? 'over' : 'fits' }); }
    if (o.wheels) { out.push({ k: 'kerbs', status: 'unknown' }); }   // kerbs, ramps, widths and slopes are not in the saved map
    var st = out.some(function (x) { return x.status === 'over'; }) ? 'over' : (out.some(function (x) { return x.status === 'unknown'; }) ? 'unknown' : 'fits');
    return { status: st, items: out };
  }

  function candidates(ctx, o) {
    var G = ctx.G; if (!G || G.a < 0 || G.b < 0) { return []; }
    var guess = 6, sun = sunAt(ctx, o, o.minute + guess), avoid = !!(o.noStairs || o.wheels), seen = {}, out = [];
    function add(r) { if (!r) { return; } var k = r.es.join(','); if (!seen[k]) { seen[k] = 1; out.push(r); } }
    ST.routes(G, ctx.scene, sun, { avoidSteps: false }).forEach(add);            // may contain stairs: kept for comparison only
    if (avoid) { ST.routes(G, ctx.scene, sun, { avoidSteps: true }).forEach(add); }
    if (num((o.limits || {}).gap) !== null && out.length) {                       // paths by way of rest places
      var base = Math.min.apply(null, out.map(function (r) { return r.lenM; })), cap = num(o.limits.len) !== null ? o.limits.len : base * 2, ax = G.xs[G.a], ay = G.ys[G.a], bx = G.xs[G.b], by = G.ys[G.b], vias = {};
      ctx.rests.forEach(function (p) { if (!o.rest[p.type] || Math.hypot(p.x - ax, p.y - ay) + Math.hypot(p.x - bx, p.y - by) > cap * 1.05) { return; } var n = ST.nodeNear(G, p.x, p.y); if (n.d <= REACH) { vias[n.n] = 1; } });
      Object.keys(vias).forEach(function (n) { [0, 1.4].forEach(function (lam) { var r = ST.routeVia(G, ctx.scene, sun, +n, lam, avoid); if (r && r.lenM <= base * 2.2) { add(r); } }); });
    }
    return out;
  }

  // o: { month 0-11, minute, person:{age,sens,turnW}, limits, rest:{bench,shelter,mall,cool,park}, noStairs, wheels, accept }
  function plan(ctx, o) {
    var all = candidates(ctx, o).map(function (r) { var m = measure(ctx, r, o); m.verdict = judge(m, o); return m; }); if (!all.length) { return { none: true, all: [] }; }
    var sun = sunAt(ctx, o, o.minute), fast = all.reduce(function (a, b) { return b.min < a.min - 1e-9 ? b : a; });
    all.forEach(function (m) { m.cost = W.strain(m.env, { lenM: m.r.lenM, shadeFrac: (m.shadeLo + m.shadeHi) / 2, maxGapM: m.gap }, sun, o.person).rank + (o.person.turnW || 0) * Math.min(m.turns, 20); });
    function best(l) { if (!l.length) { return null; } var q = l.reduce(function (a, b) { return b.min < a.min ? b : a; }).min + (o.accept === undefined ? 6 : o.accept); return l.filter(function (m) { return m.min <= q + 1e-9; }).reduce(function (a, b) { return b.cost < a.cost - 1e-9 ? b : a; }); }
    var fits = all.filter(function (m) { return m.verdict.status === 'fits'; }), maybe = all.filter(function (m) { return m.verdict.status === 'unknown'; });
    var pick = best(fits) || best(maybe), near = pick;
    if (!near) { near = all.slice().sort(function (a, b) { return miss(a) - miss(b) || a.cost - b.cost; })[0]; }
    return { all: all, fastest: fast, darb: pick, nearest: near, status: pick ? pick.verdict.status : 'none', same: !!pick && pick === fast };
  }
  // fewest broken limits first, then how far over
  function miss(m) { return m.verdict.items.reduce(function (s, x) { if (x.status !== 'over') { return s; } var v = x.k === 'sun' ? x.lo : x.value; return s + 10 + (x.k === 'stairs' ? 5 : (v - x.limit) / Math.max(x.limit, x.k === 'sun' ? 1 : 50)); }, 0); }

  function copy(o, more) { var n = {}, k; for (k in o) { n[k] = o[k]; } for (k in more) { n[k] = more[k]; } return n; }
  // Is a later departure able to help? Only the sun changes with the clock.
  function sunOnly(p) { return p.all.some(function (m) { return m.verdict.items.every(function (x) { return x.k === 'sun' || x.status !== 'over'; }); }) && p.all.some(function (m) { return m.verdict.items.some(function (x) { return x.k === 'sun' && x.status !== 'fits'; }); }); }
  // First departure, in 5-minute steps, at which a freshly calculated route meets every limit. Null if there is none before 7 pm.
  function later(ctx, o) { for (var t = o.minute + 5; t <= LATEST; t += 5) { var p = plan(ctx, copy(o, { minute: t })); if (p.status === 'fits') { return { minute: t, plan: p }; } } return null; }
  // The same search without freezing the page: quarter hours first, then the two 5-minute steps before the first hit. cb(null) if nothing fits before 7 pm.
  function laterAsync(ctx, o, cb) {
    var t = Math.ceil((o.minute + 1) / 15) * 15, dead = false;
    (function step() { if (dead) { return; } if (t > LATEST) { return cb(null); } var p = plan(ctx, copy(o, { minute: t })); if (p.status !== 'fits') { t += 15; return setTimeout(step, 0); }
      var hit = { minute: t, plan: p }; [10, 5].some(function (b) { if (t - b <= o.minute) { return false; } var q = plan(ctx, copy(o, { minute: t - b })); if (q.status === 'fits') { hit = { minute: t - b, plan: q }; return true; } return false; }); cb(hit); })();
    return function () { dead = true; };
  }
  // Smallest rest gap the map can offer while every other limit holds.
  function bestGap(ctx, o) { var p = plan(ctx, o), v = p.all.filter(function (m) { return m.verdict.items.every(function (x) { return x.k === 'gap' || x.status !== 'over'; }); }); return v.length ? v.reduce(function (a, b) { return b.gap < a.gap ? b : a; }) : null; }

  // One useful next step when nothing matches. Each is calculated, never guessed.
  // skipLater: the caller looks for a later time itself, without blocking.
  function advice(ctx, o, p, skipLater) {
    var L = o.limits || {}, out = [], g = num(L.gap);
    if (sunOnly(p) && skipLater) { return [{ k: 'search' }]; }
    if (sunOnly(p)) { var t = later(ctx, o); if (t) { out.push({ k: 'later', minute: t.minute, m: t.plan.darb }); } }
    if (g !== null && !out.length) {
      if (!o.rest.cool) { var o2 = copy(o, { rest: copy(o.rest, { cool: 1 }) }), b2 = bestGap(ctx, o2), b1 = bestGap(ctx, o); if (b2 && (!b1 || b2.gap < b1.gap - 1)) { out.push({ k: 'cool', gap: b2.gap }); } }
      if (!out.length) { var b = bestGap(ctx, o); if (b && b.gap > g) { out.push({ k: 'gap', gap: Math.ceil(b.gap), stops: b.stops.length }); } }
    }
    out.push({ k: 'transport' }); return out;
  }

  var api = { decode: decode, context: context, measure: measure, judge: judge, candidates: candidates, plan: plan, later: later, laterAsync: laterAsync, sunOnly: sunOnly, bestGap: bestGap, advice: advice, copy: copy, sunAt: sunAt, REACH: REACH, LATEST: LATEST };
  if (node) { module.exports = api; } else { root.DarbPlan = api; }
})(typeof self !== 'undefined' ? self : this);
