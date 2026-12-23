// node ml/understand/score_places.js : from the locked test sentences to a place on the map, end to end. Needs test_output.json from train.py.
const fs = require('fs'), path = require('path'), W = path.join(__dirname, '..', '..', 'web'); global.window = global;
['places', 'listen-model'].forEach(f => require(path.join(W, f + '.js'))); const F = require(path.join(W, 'find.js')), L = require(path.join(W, 'understand.js')), P = F.unpack(global.DARB_PLACES), near = { lat: 24.483, lon: 54.354 }; F.build(P);
const id = {}; P.forEach(p => [...p.n, ...p.alt].forEach(n => { (id[F.norm(n)] = id[F.norm(n)] || []).push(p); }));
const same = (l, want) => { const w = id[F.norm(want)] || []; return l.some(x => x.all.some(p => w.includes(p)) || w.some(p => F.dist(p, x.p) < 150)); };
const X = require('./test_output.json').filter(x => x.intent === 'route'), n = { all: 0, first: 0 };
X.forEach(x => { const r = L.run(x.words.join(' ')); if (['to', 'from'].every(k => !x.want[k.toUpperCase()] || same(F.fit(r, k, { near }).slice(0, 1), x.want[k.toUpperCase()]))) n.first++; n.all++; });
console.log(`right place or places: ${n.first} of ${n.all} sentences (${Math.round(100 * n.first / n.all)}%)`); fs.writeFileSync(path.join(__dirname, 'results_places.json'), JSON.stringify(n) + '\n');
