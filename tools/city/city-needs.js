// Where shade and seats are missing. The same 200 simulated trips as real-walks.js, walked at 2 pm on 15 July by someone who walks slowly,
// each on the best walk DARB can find. A stretch counts as unshaded only if it is sunny even on the shadier side of the street.
// These are random trips between real places, not counts of real people. node tools/city/city-needs.js web/data > web/city-data.js
(function (root) {
  'use strict';
  function run(ST, W, P, T, built) {
    var T2 = {}, k; for (k in T) { var ab = k.split('_').map(Number); if (ab[0] >= 2444 && ab[0] <= 2450 && ab[1] >= 5431 && ab[1] <= 5440) { T2[k] = T[k]; } }
    var all = ST.unpack(T2), box = [24.465, 54.335, 24.505, 54.395];
    var places = all.refuges.filter(function (r) { return r.lat > box[0] && r.lat < box[2] && r.lon > box[1] && r.lon < box[3] && r.type !== 'bench'; }).sort(function (a, b) { return a.lat - b.lat || a.lon - b.lon || (a.type < b.type ? -1 : 1); });
    var s = 2056, rnd = function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    var pairs = []; while (pairs.length < 200) { var a = places[Math.floor(rnd() * places.length)], b = places[Math.floor(rnd() * places.length)], d = Math.hypot((a.lat - b.lat) * 110540, (a.lon - b.lon) * 101300); if (d >= 400 && d <= 1000) { pairs.push([a, b]); } }
    var o = { year: 2026, month: 6, day: 15, minute: 840, person: { age: 'older', sens: 1, turnW: 0.25 }, limits: {}, rest: { bench: 1, shelter: 1 } };
    var cells = {}, trips = [], M = 0.0005;   // about 50 m
    pairs.forEach(function (p, n) {
      var t = {}; ST.tilesFor(ST.areaFor(p[0], p[1])).forEach(function (q) { if (T[q]) { t[q] = T[q]; } });
      var ctx = P.context(ST.unpack(t), p[0], p[1]), r = P.plan(ctx, o), m = r.darb; if (!m) { return; }
      var pass = {}; m.samples.forEach(function (q) {
        var g = ctx.pj.inv(q.x, q.y), key = Math.round(g[0] / M) + ',' + Math.round(g[1] / M), c = cells[key] = cells[key] || { la: 0, lo: 0, n: 0, sun: 0, len: 0, trips: {} };
        c.la += g[0]; c.lo += g[1]; c.n++; if (pass[key] === undefined) { pass[key] = q.at; }
        if (q.lo < 0.5) { c.sun += q.len * m.perM; c.len += q.len; c.trips[n] = 1; }
      });
      trips.push({ len: m.len, min: m.min, sun: m.sunLo, marks: [0].concat(m.stops.map(function (x) { return x.at; }), [m.len]).sort(function (x, y) { return x - y; }), pass: pass });
    });
    var named = all.ways.filter(function (w) { return w.n; });
    function street(la, lo) { var best = 60, nme = ''; named.forEach(function (w) { for (var i = 1; i < w.p.length; i++) { var ax = (w.p[i - 1][1] - lo) * 101300, ay = (w.p[i - 1][0] - la) * 110540, bx = (w.p[i][1] - lo) * 101300, by = (w.p[i][0] - la) * 110540, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, f = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, d = Math.hypot(ax + dx * f, ay + dy * f); if (d < best) { best = d; nme = w.n; } } }); return nme; }
    var list = Object.keys(cells).map(function (q) { var c = cells[q]; return { k: q, la: c.la / c.n, lo: c.lo / c.n, sun: c.sun, trips: Object.keys(c.trips).length }; });
    var total = list.reduce(function (x, c) { return x + c.sun; }, 0), hot = list.filter(function (c) { return c.sun > 0; }).sort(function (x, y) { return y.sun - x.sun; });
    var acc = 0, curve = {}; hot.forEach(function (c, i) { acc += c.sun; if ([10, 20, 40, 100].indexOf(i + 1) >= 0) { curve[i + 1] = Math.round(100 * acc / total); } });
    // seats: put a bench where it cuts the most over-150 m walking without a seat, again and again
    function over(mk) { var v = 0; for (var i = 1; i < mk.length; i++) { v += Math.max(0, mk[i] - mk[i - 1] - 150); } return v; }
    function gap(mk) { var v = 0; for (var i = 1; i < mk.length; i++) { v = Math.max(v, mk[i] - mk[i - 1]); } return v; }
    function stat() { var g = trips.map(function (t) { return gap(t.marks); }).sort(function (x, y) { return x - y; }); return { median: Math.round(g[g.length >> 1]), ok300: Math.round(100 * g.filter(function (x) { return x <= 300; }).length / g.length) }; }
    var before = stat(), seats = [], at = {};
    for (var n = 0; n < 40; n++) {
      var win = null, gain = 0; list.forEach(function (c) { if (at[c.k]) { return; } var v = 0, hit = 0; trips.forEach(function (t) { var q = t.pass[c.k]; if (q === undefined) { return; } var mk = t.marks.concat([q]).sort(function (x, y) { return x - y; }), g = over(t.marks) - over(mk); if (g > 0) { v += g; hit++; } }); if (v > gain) { gain = v; win = c; win.hit = hit; } });
      if (!win) { break; } at[win.k] = 1; seats.push({ la: win.la, lo: win.lo, trips: win.hit }); trips.forEach(function (t) { var q = t.pass[win.k]; if (q !== undefined) { t.marks = t.marks.concat([q]).sort(function (x, y) { return x - y; }); } });
      if (n === 19) { var mid = stat(); }
    }
    var pt = function (c) { return [+c.la.toFixed(5), +c.lo.toFixed(5), c.trips]; };
    var by = {}; hot.slice(0, 40).forEach(function (c) { c.st = street(c.la, c.lo); var g = by[c.st] = by[c.st] || { n: 0, sun: 0 }; g.n++; g.sun += c.sun; });
    var mean = function (f) { return +(trips.reduce(function (x, t) { return x + f(t); }, 0) / trips.length).toFixed(1); };
    return { built: built, trips: trips.length, min: mean(function (t) { return t.min; }), sun: mean(function (t) { return t.sun; }), curve: curve, shade: hot.slice(0, 40).map(function (c) { return pt(c).concat([c.st]); }), streets: Object.keys(by).map(function (q) { return [q, by[q].n, Math.round(100 * by[q].sun / total)]; }).sort(function (x, y) { return y[2] - x[2] || y[1] - x[1]; }), seats: seats.map(function (c, i) { return pt(c).concat([i < 20 ? street(c.la, c.lo) : '']); }), before: before, with20: mid, with40: stat() };
  }
  if (typeof module !== 'undefined') {
    var fs = require('fs'), path = require('path'), D = process.argv[2] || path.join(__dirname, '..', '..', 'web', 'data'), ix = JSON.parse(fs.readFileSync(path.join(D, 'index.json'))), T = {};
    ix.tiles.forEach(function (k) { T[k] = JSON.parse(fs.readFileSync(path.join(D, k + '.json'))); });
    process.stdout.write('window.DARB_CITY=' + JSON.stringify(run(require('../../web/streets.js'), require('../../web/walk.js'), require('../../web/plan.js'), T, ix.built)) + ';\n');
  } else { root.cityNeeds = run; }
})(this);
