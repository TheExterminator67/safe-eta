/* DARB, the shade-aware route finder. Pure functions, no DOM: runs in the browser and in Node (tools/build-data.mjs).
   OpenStreetMap streets -> a walking graph -> the shade on every piece of pavement at this hour -> routes that trade distance for shade.
   Built by us: no outside routing service decides where people walk. */
(function (root) {
  'use strict';
  var W = (typeof module !== 'undefined' && module.exports) ? require('./walk.js') : root.SafeWalk;
  var HW = { footway: 0, path: 0, pedestrian: 0, corridor: 0, cycleway: 0, track: 0, steps: 1, living_street: 2, residential: 2, service: 2, unclassified: 2, road: 2, tertiary: 3, tertiary_link: 3, secondary: 3, secondary_link: 3, primary: 3, primary_link: 3 };
  var F_COVER = 1, F_CROSS = 2, F_SIDE = 4, F_AISLE = 8;

  // ------------------------------------------------ reading OpenStreetMap
  function query(bb) {
    var b = '(' + bb.join(',') + ')';
    return '[out:json][timeout:90];(way["highway"~"^(' + Object.keys(HW).join('|') + ')$"]' + b + ';way["building"]' + b + ';way["building:part"]' + b + ';way["covered"="yes"]' + b + ';way["tunnel"="building_passage"]' + b +
      ';node["natural"="tree"]' + b + ';way["natural"="tree_row"]' + b + ';node["amenity"~"^(bench|shelter|cafe|restaurant|fast_food|drinking_water|library|place_of_worship|pharmacy)$"]' + b +
      ';node["shop"~"^(mall|supermarket|convenience)$"]' + b + ';way["shop"="mall"]' + b + ';way["leisure"="park"]' + b + ';);out geom tags body;';
  }
  function num(v) { var m = /^\s*([0-9]+(?:\.[0-9]+)?)/.exec(v || ''); return m ? parseFloat(m[1]) : null; }
  var q5 = function (x) { return Math.round(x * 1e5) / 1e5; };
  function walkable(t) {
    var foot = t.foot || '', ok = /^(yes|designated|permissive|official)$/.test(foot);
    if (/^(no|private|use_sidepath)$/.test(foot)) { return false; }
    if (/^(private|no)$/.test(t.access || '') && !ok) { return false; }
    if (t.highway === 'cycleway' && !ok && t.segregated === undefined) { return false; }
    return HW[t.highway] !== undefined;
  }
  function parse(j) {
    var f = { buildings: [], covered: [], trees: [], refuges: [], ways: [], withHeight: 0 };
    (j.elements || []).forEach(function (el) {
      var t = el.tags || {}, pts = el.geometry ? el.geometry.filter(Boolean).map(function (p) { return [q5(p.lat), q5(p.lon)]; }) : null;
      if (el.type === 'way' && pts && pts.length > 1) {
        if (t.highway && walkable(t)) {
          var fl = ((t.covered && t.covered !== 'no') || t.tunnel === 'building_passage' || t.indoor === 'yes' ? F_COVER : 0) | (t.footway === 'crossing' ? F_CROSS : 0) | (/^(both|left|right|yes|separate)$/.test(t.sidewalk || t['sidewalk:both'] || '') ? F_SIDE : 0) | (t.service === 'parking_aisle' || t.service === 'driveway' ? F_AISLE : 0);
          f.ways.push({ id: el.id, c: HW[t.highway], f: fl, n: t['name:en'] || t.int_name || t.name || '', p: pts });
        }
        if (t.building || t['building:part']) {
          var h = num(t.height); if (h === null && num(t['building:levels'])) { h = num(t['building:levels']) * 3.2; }
          var real = h !== null; if (real) { f.withHeight++; }
          if (pts.length >= 4) { f.buildings.push({ h: Math.round((real ? h : 12) * 10) / 10, r: real ? 1 : 0, p: pts.slice(0, -1) }); }
          if (t.shop === 'mall') { f.refuges.push({ lat: pts[0][0], lon: pts[0][1], type: 'mall' }); }
        } else if ((t.covered === 'yes' && !t.building) || t.tunnel === 'building_passage') { f.covered.push(pts); }
        else if (t.natural === 'tree_row') { pts.forEach(function (p) { f.trees.push(p); }); }
        else if (t.leisure === 'park') { f.refuges.push({ lat: pts[0][0], lon: pts[0][1], type: 'park' }); }
        else if (t.shop === 'mall') { f.refuges.push({ lat: pts[0][0], lon: pts[0][1], type: 'mall' }); }
      } else if (el.type === 'node') {
        var la = q5(el.lat), lo = q5(el.lon);
        if (t.natural === 'tree') { f.trees.push([la, lo]); }
        else { var k = t.amenity || t.shop || 'place'; f.refuges.push({ lat: la, lon: lo, type: k === 'bench' ? 'bench' : (k === 'shelter' ? 'shelter' : (k === 'drinking_water' ? 'water' : (k === 'mall' ? 'mall' : 'cool'))) }); }
      }
    });
    return f;
  }

  // ------------------------------------------------ saved map squares (0.01 degree), so central Abu Dhabi opens at once and works offline
  var RT = ['bench', 'shelter', 'water', 'mall', 'cool', 'park'];
  function tkey(lat, lon) { return Math.floor(lat * 100 + 1e-7) + '_' + Math.floor(lon * 100 + 1e-7); }
  function origin(key) { var a = key.split('_'); return [+a[0] * 1000, +a[1] * 1000]; }
  function enc(p, o) { var out = [], a = 0, b = 0; p.forEach(function (q) { var y = Math.round(q[0] * 1e5) - o[0], x = Math.round(q[1] * 1e5) - o[1]; out.push(y - a, x - b); a = y; b = x; }); return out; }
  function dec(l, from, o) { var out = [], a = 0, b = 0, k; for (k = from; k < l.length; k += 2) { a += l[k]; b += l[k + 1]; out.push([(a + o[0]) / 1e5, (b + o[1]) / 1e5]); } return out; }
  function pack(f) {
    var T = {};
    function tile(k) { return T[k] || (T[k] = { b: [], w: [], c: [], t: [], r: [], n: [], _n: {} }); }
    function nm(t, s) { if (!s) { return -1; } if (t._n[s] === undefined) { t._n[s] = t.n.length; t.n.push(s); } return t._n[s]; }
    f.buildings.forEach(function (b) { var k = tkey(b.p[0][0], b.p[0][1]); tile(k).b.push([Math.round(b.h * 10), b.r].concat(enc(b.p, origin(k)))); });
    f.ways.forEach(function (w) { var seen = {}; w.p.forEach(function (p) { seen[tkey(p[0], p[1])] = 1; }); Object.keys(seen).forEach(function (k) { var t = tile(k); t.w.push([w.id, w.c, w.f, nm(t, w.n)].concat(enc(w.p, origin(k)))); }); });
    f.covered.forEach(function (c) { var k = tkey(c[0][0], c[0][1]); tile(k).c.push(enc(c, origin(k))); });
    f.trees.forEach(function (p) { var k = tkey(p[0], p[1]); tile(k).t.push(enc([p], origin(k))); });
    f.refuges.forEach(function (r) { var k = tkey(r.lat, r.lon); tile(k).r.push([RT.indexOf(r.type) < 0 ? 4 : RT.indexOf(r.type)].concat(enc([[r.lat, r.lon]], origin(k)))); });
    Object.keys(T).forEach(function (k) { delete T[k]._n; });
    return T;
  }
  function unpack(tiles) {   // { key: tile }
    var f = { buildings: [], covered: [], trees: [], refuges: [], ways: [], withHeight: 0 }, seen = {};
    Object.keys(tiles).forEach(function (k) {
      var t = tiles[k], o = origin(k); if (!t) { return; }
      t.b.forEach(function (b) { f.buildings.push({ h: b[0] / 10, r: b[1], p: dec(b, 2, o) }); if (b[1]) { f.withHeight++; } });
      t.w.forEach(function (w) { if (seen[w[0]]) { return; } seen[w[0]] = 1; f.ways.push({ id: w[0], c: w[1], f: w[2], n: w[3] >= 0 ? t.n[w[3]] : '', p: dec(w, 4, o) }); });
      t.c.forEach(function (c) { f.covered.push(dec(c, 0, o)); });
      t.t.forEach(function (p) { f.trees.push(dec(p, 0, o)[0]); });
      t.r.forEach(function (r) { var p = dec(r, 1, o)[0]; f.refuges.push({ lat: p[0], lon: p[1], type: RT[r[0]] }); });
    });
    return f;
  }
  function tilesFor(bb) { var out = [], a, b; for (a = Math.floor(bb[0] * 100); a <= Math.floor(bb[2] * 100); a++) { for (b = Math.floor(bb[1] * 100); b <= Math.floor(bb[3] * 100); b++) { out.push(a + '_' + b); } } return out; }
  function covered(regions, bb) { return (regions || []).some(function (r) { return bb[0] >= r[0] && bb[1] >= r[1] && bb[2] <= r[2] && bb[3] <= r[3]; }); }
  // the map area to load for a walk: the box around both ends, with room for a detour
  function areaFor(a, b) {
    var k = Math.cos(a.lat * Math.PI / 180), d = Math.hypot((b.lat - a.lat) * 110540, (b.lon - a.lon) * 111320 * k), pad = Math.max(260, d * 0.22), py = pad / 110540, px = pad / 111320 / k;
    return [Math.min(a.lat, b.lat) - py, Math.min(a.lon, b.lon) - px, Math.max(a.lat, b.lat) + py, Math.max(a.lon, b.lon) + px].map(function (x) { return +x.toFixed(6); });
  }

  // ------------------------------------------------ the walking graph
  function graph(ways, pj, from, to) {
    var id = {}, xs = [], ys = [], adj = [], E = [], par = [];
    function node(x, y, key) { if (key !== null && id[key] !== undefined) { return id[key]; } var n = xs.length; xs.push(x); ys.push(y); adj.push([]); par.push(n); if (key !== null) { id[key] = n; } return n; }
    function find(a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }
    function edge(a, b, w) { if (a === b) { return -1; } var len = Math.hypot(xs[a] - xs[b], ys[a] - ys[b]); if (len < 0.05) { len = 0.05; } var e = E.length; E.push({ a: a, b: b, len: len, c: w.c, f: w.f, n: w.n, w: w.id }); adj[a].push(e); adj[b].push(e); par[find(a)] = find(b); return e; }
    ways.forEach(function (w) {
      var prev = -1; w.p.forEach(function (p) { var q = pj.fwd(p[0], p[1]), n = node(q[0], q[1], p[0].toFixed(5) + ',' + p[1].toFixed(5)); if (prev >= 0) { edge(prev, n, w); } prev = n; });
    });
    if (!E.length) { return null; }
    var size = {}, best = -1; E.forEach(function (e) { var r = find(e.a); size[r] = (size[r] || 0) + e.len; if (best < 0 || size[r] > size[best]) { best = r; } });
    function attach(pl) {   // join a place to the nearest walkable street in the main network
      var p = pj.fwd(pl.lat, pl.lon), bd = Infinity, be = -1, bt = 0, k, n = E.length;
      for (k = 0; k < n; k++) {
        var e = E[k]; if (e.dead || find(e.a) !== find(best) || e.c === 1) { continue; }
        var ax = xs[e.a], ay = ys[e.a], dx = xs[e.b] - ax, dy = ys[e.b] - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L2)), d = Math.hypot(ax + t * dx - p[0], ay + t * dy - p[1]);
        if (d < bd) { bd = d; be = k; bt = t; }
      }
      if (be < 0) { return { n: -1, d: Infinity }; }
      var g = E[be], x = xs[g.a] + bt * (xs[g.b] - xs[g.a]), y = ys[g.a] + bt * (ys[g.b] - ys[g.a]), nn = node(x, y, null);
      g.dead = true; edge(g.a, nn, { c: g.c, f: g.f, n: g.n, id: g.w }); edge(nn, g.b, { c: g.c, f: g.f, n: g.n, id: g.w });
      return { n: nn, d: bd };
    }
    var A = attach(from), B = attach(to);
    return { xs: xs, ys: ys, adj: adj, E: E, a: A.n, b: B.n, offA: A.d, offB: B.d, shade: null, sunKey: '' };
  }
  function edgeShade(G, k, scene, sun) {
    var s = G.shade[k]; if (s >= 0) { return s; }
    var e = G.E[k];
    if (e.f & F_COVER) { s = 1; } else {
      var ax = G.xs[e.a], ay = G.ys[e.a], dx = G.xs[e.b] - ax, dy = G.ys[e.b] - ay, n = Math.max(1, Math.round(e.len / 15)), nx = -dy / e.len * 6, ny = dx / e.len * 6, i, sum = 0;
      for (i = 0; i < n; i++) { var f = (i + 0.5) / n, x = ax + dx * f, y = ay + dy * f, v = W.shadeAt(x + nx, y + ny, scene, sun); if (v < 1) { v = Math.max(v, W.shadeAt(x - nx, y - ny, scene, sun)); } sum += v; }
      s = sum / n;
    }
    G.shade[k] = s; return s;
  }
  var FAC = [1, 1.6, 1.08, 1.22];
  function pathFor(G, lam, avoidSteps, scene, sun, used) {
    var n = G.xs.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), heap = [], hk = [];
    function push(v, d) { var i = heap.length; heap.push(v); hk.push(d); while (i > 0) { var p = (i - 1) >> 1; if (hk[p] <= hk[i]) { break; } sw(i, p); i = p; } }
    function sw(i, j) { var t = heap[i]; heap[i] = heap[j]; heap[j] = t; t = hk[i]; hk[i] = hk[j]; hk[j] = t; }
    function pop() { var v = heap[0], d = hk[0], lv = heap.pop(), ld = hk.pop(); if (heap.length) { heap[0] = lv; hk[0] = ld; var i = 0; while (true) { var l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && hk[l] < hk[m]) { m = l; } if (r < heap.length && hk[r] < hk[m]) { m = r; } if (m === i) { break; } sw(i, m); i = m; } } return [v, d]; }
    dist[G.a] = 0; push(G.a, 0);
    while (heap.length) {
      var top = pop(), u = top[0]; if (top[1] > dist[u]) { continue; } if (u === G.b) { break; }
      var l = G.adj[u], k;
      for (k = 0; k < l.length; k++) {
        var e = G.E[l[k]]; if (e.dead || (avoidSteps && e.c === 1)) { continue; }
        var v = e.a === u ? e.b : e.a, fac = FAC[e.c]; if (e.c === 3 && (e.f & F_SIDE)) { fac = 1.06; } if (e.f & F_AISLE) { fac = 1.3; } if (lam < 0) { fac = 1; }
        var w = e.len * fac; if (lam > 0) { w *= 1 + lam * (1 - edgeShade(G, l[k], scene, sun)); } if (used && used[l[k]]) { w *= 1.35; }
        if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = l[k]; push(v, dist[v]); }
      }
    }
    if (dist[G.b] === Infinity) { return null; }
    var es = [], cur = G.b; while (cur !== G.a) { var pe = prev[cur]; es.push(pe); cur = G.E[pe].a === cur ? G.E[pe].b : G.E[pe].a; } es.reverse(); return es;
  }
  // Turn a list of edges into the line and the written directions.
  function describe(G, es) {
    var pts = [[G.xs[G.a], G.ys[G.a]]], cur = G.a, seg = [], stairs = 0, cross = 0;
    es.forEach(function (k) { var e = G.E[k], nx = e.a === cur ? e.b : e.a; pts.push([G.xs[nx], G.ys[nx]]); seg.push({ n: e.n, c: e.c, f: e.f, len: e.len }); if (e.c === 1) { stairs++; } if (e.f & F_CROSS) { cross++; } cur = nx; });
    var cum = [0]; seg.forEach(function (s, k) { cum.push(cum[k] + s.len); });
    function at(d) { d = Math.max(0, Math.min(cum[cum.length - 1], d)); var k = 1; while (k < cum.length - 1 && cum[k] < d) { k++; } var f = (d - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1); return [pts[k - 1][0] + f * (pts[k][0] - pts[k - 1][0]), pts[k - 1][1] + f * (pts[k][1] - pts[k - 1][1])]; }
    function brg(d0, d1) { var p = at(d0), q = at(d1); return Math.atan2(q[0] - p[0], q[1] - p[1]) * 180 / Math.PI; }
    function what(s) { return s.n || (s.c === 1 ? 'the stairs' : (s.f & F_CROSS ? 'the crossing' : (s.c === 0 ? 'the footpath' : ''))); }
    // where the walk really bends: compare the direction 14 m before and after
    var marks = [], k, last = -99;
    for (k = 1; k < seg.length; k++) {
      var d = cum[k], t = ((brg(d, d + 14) - brg(d - 14, d)) + 540) % 360 - 180, m = Math.abs(t);
      if (m > 38 && d - last > 16) { marks.push({ d: d, t: t, k: k }); last = d; }
      else if (seg[k].n && seg[k].n !== seg[k - 1].n && d - last > 25 && seg[k].len + (seg[k + 1] ? seg[k + 1].len : 0) > 12) { var before = ''; for (var q = k - 1; q >= 0 && !before; q--) { before = seg[q].n; } if (before !== seg[k].n) { marks.push({ d: d, t: 0, k: k }); last = d; } }
    }
    // two quick bends close together are one turn, or none if they cancel out; a gentle bend on the same path is not worth saying
    for (k = 0; k + 1 < marks.length; k++) {
      if (marks[k].t && marks[k + 1].t && marks[k + 1].d - marks[k].d < 24) { var sum = marks[k].t + marks[k + 1].t; if (Math.abs(sum) < 38) { marks.splice(k, 2); } else { marks.splice(k, 2, { d: marks[k].d, t: Math.max(-170, Math.min(170, sum)), k: marks[k + 1].k }); } k = Math.max(-1, k - 2); }
    }
    marks = marks.filter(function (x) { if (!x.t || Math.abs(x.t) >= 60) { return true; } var b = what(seg[x.k - 1]), c = what(seg[Math.min(seg.length - 1, x.k)]); return b !== c; });
    var steps = [], total = cum[cum.length - 1];
    function mod(t) { var m = Math.abs(t), s = t > 0 ? 'right' : 'left'; return m < 38 ? 'straight' : (m < 60 ? 'slight ' + s : (m > 135 ? 'sharp ' + s : s)); }
    function nameFrom(k0, d1) { var best = '', bl = -1, m = {}, j; for (j = k0; j < seg.length && cum[j] < d1; j++) { var w = what(seg[j]); if (!w) { continue; } m[w] = (m[w] || 0) + seg[j].len; if (m[w] > bl) { bl = m[w]; best = w; } } return best; }
    var end0 = marks.length ? marks[0].d : total;
    steps.push({ type: 'depart', mod: '', name: nameFrom(0, end0), dist: end0 });
    marks.forEach(function (x, i) { var e = i + 1 < marks.length ? marks[i + 1].d : total; steps.push({ type: x.t ? 'turn' : 'new name', mod: mod(x.t), name: nameFrom(x.k, e), dist: e - x.d }); });
    steps.push({ type: 'arrive', mod: '', name: '', dist: 0 });
    return { pts: pts, steps: steps, stairs: stairs, crossings: cross, turns: marks.filter(function (x) { return x.t; }).length };
  }
  // Candidate walks, from the shortest to the most shaded. opt: { avoidSteps }
  var LAMS = [-1, 0, 0.3, 0.7, 1.4, 2.6, 5];
  function routes(G, scene, sun, opt) {
    if (!G || G.a < 0 || G.b < 0) { return []; }
    var key = sun.el.toFixed(2) + '/' + sun.az.toFixed(2); if (G.sunKey !== key) { G.sunKey = key; G.shade = new Float32Array(G.E.length).fill(-1); }
    var out = [], seen = {}, base = 0;
    LAMS.forEach(function (lam) {
      if (lam > 0 && sun.el < 5) { return; }
      var es = pathFor(G, lam, opt && opt.avoidSteps, scene, sun, null); if (!es) { return; }
      add(es);
    });
    if (out.length === 1) { var used = {}; out[0].es.forEach(function (e) { used[e] = 1; }); var alt = pathFor(G, 0.3, opt && opt.avoidSteps, scene, sun, used); if (alt) { add(alt, 1.35); } }
    function add(es, lim) {
      var k = es.join(','); if (seen[k]) { return; } seen[k] = 1;
      var len = es.reduce(function (s, e) { return s + G.E[e].len; }, 0); if (!base) { base = len; } if (len > base * (lim || 1.7)) { return; }
      var d = describe(G, es); d.es = es; d.lenM = len; out.push(d);
    }
    return out;
  }
  // ---- additive, used by the limits planner: a walk that passes a chosen point (for example a bench)
  function nodeNear(G, x, y) {
    var best = -1, bd = Infinity;
    G.E.forEach(function (e) { if (e.dead || e.c === 1) { return; } [e.a, e.b].forEach(function (n) { var d = Math.hypot(G.xs[n] - x, G.ys[n] - y); if (d < bd) { bd = d; best = n; } }); });
    return { n: best, d: bd };
  }
  function routeVia(G, scene, sun, node, lam, avoidSteps) {
    if (!G || G.a < 0 || G.b < 0 || node < 0) { return null; }
    var key = sun.el.toFixed(2) + '/' + sun.az.toFixed(2); if (G.sunKey !== key) { G.sunKey = key; G.shade = new Float32Array(G.E.length).fill(-1); }
    var A = Object.create(G), B = Object.create(G); A.b = node; B.a = node;
    var p = pathFor(A, lam, avoidSteps, scene, sun, null), q = pathFor(B, lam, avoidSteps, scene, sun, null); if (!p || !q) { return null; }
    var es = p.concat(q); if (!es.length) { return null; }
    var d = describe(G, es); d.es = es; d.lenM = es.reduce(function (s, e) { return s + G.E[e].len; }, 0); return d;
  }
  var api = { nodeNear: nodeNear, routeVia: routeVia, query: query, parse: parse, pack: pack, unpack: unpack, tilesFor: tilesFor, covered: covered, areaFor: areaFor, graph: graph, routes: routes, tkey: tkey };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.DarbStreets = api; }
})(typeof self !== 'undefined' ? self : this);
