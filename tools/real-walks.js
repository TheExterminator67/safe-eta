// Darb's own dataset: 200 real trips in central Abu Dhabi, walked by the computer at 10 am, 2 pm and 4 pm in July (600 walks).
// Start and end points are real places on OpenStreetMap, picked at random with a fixed seed, 400 to 1000 m apart in a straight line.
// It compares the shortest walk with the walk Darb picks for someone who walks slowly and is sensitive to heat. Simulated, not measured on people.
const fs = require('fs'), path = require('path'), W = require('../web/walk.js'), ST = require('../web/streets.js'), S = require('../web/logic.js');
const D = process.argv[2] || path.join(__dirname, '..', 'web', 'data'), ix = JSON.parse(fs.readFileSync(path.join(D, 'index.json')));
// The published dataset is kept, so the numbers we quote do not move when the map is saved again. REDO=1 works it out from scratch.
if (!process.env.REDO) { try { const get = f => require('child_process').execFileSync('curl', ['-sf', '-m', '60', 'https://theexterminator67.github.io/safe-eta/data/' + f]), j = get('real-walks.json'), c = get('real-walks.csv'); if (JSON.parse(j).walks === 600 && c.length > 20000) { fs.writeFileSync(path.join(D, 'real-walks.json'), j); fs.writeFileSync(path.join(D, 'real-walks.csv'), c); console.log('Kept the published 600 walks'); process.exit(0); } } catch (e) { console.log('No published dataset to keep: ' + e.message); } }
const T = {}; for (const k of ix.tiles) { const [a, b] = k.split('_').map(Number); if (a >= 2444 && a <= 2450 && b >= 5431 && b <= 5440) { T[k] = JSON.parse(fs.readFileSync(path.join(D, k + '.json'))); } }
const box = [24.465, 54.335, 24.505, 54.395], places = ST.unpack(T).refuges.filter(r => r.lat > box[0] && r.lat < box[2] && r.lon > box[1] && r.lon < box[3] && r.type !== 'bench').sort((a, b) => a.lat - b.lat || a.lon - b.lon || (a.type < b.type ? -1 : 1));
let s = 2056; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pairs = []; while (pairs.length < 200) { const a = places[Math.floor(rnd() * places.length)], b = places[Math.floor(rnd() * places.length)], d = Math.hypot((a.lat - b.lat) * 110540, (a.lon - b.lon) * 101300); if (d >= 400 && d <= 1000) { pairs.push([a, b]); } }
const rows = [];
pairs.forEach(([A, B], n) => {
  const t = {}; for (const k of ST.tilesFor(ST.areaFor(A, B))) { if (T[k]) { t[k] = T[k]; } }
  const f = ST.unpack(t), pj = W.projector(A.lat, A.lon), sc = W.sceneFromServer(f, pj), G = ST.graph(f.ways, pj, A, B);
  for (const h of [10, 14, 16]) {
    const sun = W.sunFor(2026, 6, 15, h, 24.48, 54.36), R = ST.routes(G, sc, sun, {}); if (!R.length) { continue; }
    R.forEach(r => { r.prof = W.routeProfile(r.pts, sc, sun); r.prof.turns = r.turns; });
    const k = W.pickWalk(R, S.climate(h, 'Jul'), sun, { age: 'older', sens: 1, turnW: 0.25 }, 6), a = k.info[k.shortIdx], g = k.info[k.safeIdx], x = R[k.shortIdx], y = R[k.safeIdx];
    rows.push([n + 1, A.lat, A.lon, B.lat, B.lon, h, Math.round(x.lenM), Math.round(y.lenM), a.time.toFixed(1), g.time.toFixed(1), a.strain.sunMin.toFixed(1), g.strain.sunMin.toFixed(1), Math.round(100 * x.prof.shadeFrac), Math.round(100 * y.prof.shadeFrac)]);
  }
});
if (places.length < 1000) { console.error('Too few places: ' + places.length); process.exit(1); }
const m = i => rows.reduce((q, r) => q + Number(r[i]), 0) / rows.length;
fs.writeFileSync(path.join(D, 'real-walks.csv'), 'trip,start_lat,start_lon,end_lat,end_lon,hour_july,shortest_m,darb_m,shortest_min,darb_min,shortest_min_in_sun,darb_min_in_sun,shortest_shade_pct,darb_shade_pct\n' + rows.map(r => r.join(',')).join('\n') + '\n');
const sum = { trips: pairs.length, walks: rows.length, places: places.length, time: [m(8), m(9)], sun: [m(10), m(11)], shade: [m(12), m(13)], different: rows.filter(r => r[6] !== r[7]).length / rows.length, built: ix.built };
fs.writeFileSync(path.join(D, 'real-walks.json'), JSON.stringify(sum)); console.log(JSON.stringify(sum));
