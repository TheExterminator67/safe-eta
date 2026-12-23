// Saves the walking map of Abu Dhabi island, and parts of Yas, Saadiyat and Masdar City, as small files the website can open at once (and offline).
// Runs in the website's deploy step (.github/workflows/pages.yml). Data: OpenStreetMap contributors, ODbL.
const fs = require('fs'), path = require('path'), ST = require('../web/streets.js');
const OUT = process.argv[2] || path.join(__dirname, '..', 'web', 'data');
const REGIONS = [
  ['Downtown south-west', [24.44, 54.31, 24.475, 54.36]], ['Downtown north-west', [24.475, 54.31, 24.51, 54.36]],
  ['Downtown south-east', [24.44, 54.36, 24.475, 54.41]], ['Downtown north-east', [24.475, 54.36, 24.51, 54.41]],
  ['Breakwater and Qasr Al Watan', [24.44, 54.285, 24.51, 54.31]], ['Al Bateen south and Hudayriyat', [24.395, 54.285, 24.44, 54.36]], ['Al Mushrif', [24.395, 54.36, 24.44, 54.41]], ['Zayed Sports City', [24.395, 54.41, 24.44, 54.46]],
  ['Khalifa Park and Grand Mosque', [24.395, 54.46, 24.44, 54.50]], ['Al Reem south', [24.44, 54.41, 24.475, 54.50]], ['Al Reem north', [24.475, 54.41, 24.51, 54.50]],
  ['Masdar City', [24.41, 54.59, 24.45, 54.63]], ['Yas Island', [24.47, 54.58, 24.51, 54.62]],
  ['Saadiyat', [24.51, 54.39, 24.55, 54.45]]
], COVER = [[24.395, 54.285, 24.51, 54.50]].concat(REGIONS.slice(11).map(r => r[1]));   // what the app may treat as fully saved
const HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(bb) {
  let last; for (let n = 0; n < 14; n++) {
    const h = HOSTS[n % HOSTS.length];
    try {
      const r = await fetch(h, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Darb-student-project/1.0 (github.com/TheExterminator67/safe-eta)' }, body: 'data=' + encodeURIComponent(ST.query(bb)), signal: AbortSignal.timeout(150000) });
      if (!r.ok) { throw new Error('HTTP ' + r.status); } const j = await r.json(); if (!j.elements || !j.elements.length) { throw new Error('empty'); } return j;
    } catch (e) { last = e; console.log('  ' + h + ': ' + e.message); await sleep(5000 + 4000 * n); }
  } throw last;
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const all = { buildings: [], covered: [], trees: [], refuges: [], ways: [], withHeight: 0 };
  for (const [name, bb] of REGIONS) {   // every area is needed: if one cannot be loaded, stop, and the website that is already online stays as it is
    const f = ST.parse(await get(bb)); console.log(name, 'ways', f.ways.length, 'buildings', f.buildings.length, 'with height', f.withHeight, 'trees', f.trees.length, 'places', f.refuges.length);
    for (const k of ['buildings', 'covered', 'trees', 'refuges', 'ways']) { for (const x of f[k]) { all[k].push(x); } }
    await sleep(8000);
  }
  // regions share edges: drop repeats
  const uniq = (l, k) => { const s = new Set(); return l.filter(x => { const q = k(x); if (s.has(q)) { return false; } s.add(q); return true; }); };
  all.ways = uniq(all.ways, w => w.id); all.buildings = uniq(all.buildings, b => b.p[0] + '|' + b.p[1] + '|' + b.h); all.trees = uniq(all.trees, String); all.refuges = uniq(all.refuges, r => r.lat + ',' + r.lon + r.type); all.covered = uniq(all.covered, String);
  const T = ST.pack(all); let bytes = 0;
  for (const k of Object.keys(T)) { const s = JSON.stringify(T[k]); bytes += s.length; fs.writeFileSync(path.join(OUT, k + '.json'), s); }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), regions: COVER, tiles: Object.keys(T), counts: { buildings: all.buildings.length, withHeight: all.buildings.filter(b => b.r).length, streets: all.ways.length, trees: all.trees.length, places: all.refuges.length }, credit: 'OpenStreetMap contributors (ODbL)' }));
  console.log('Saved', Object.keys(T).length, 'map squares,', Math.round(bytes / 1024), 'KB');
})().catch(e => { console.error('The walking map is not complete:', e.message); process.exit(1); });
