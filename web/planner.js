/* DARB planner: the screens. Routes, shade and limits come from plan.js; the needs reader from needs.js; every word from words.js. */
{
const $ = i => document.getElementById(i), P = DarbPlan, ST = DarbStreets, W = SafeWalk, root = document.documentElement, body = document.body;
const LAND = [   // the first three point at the pavement outside; the rest are map pins
  ['Ansari Medical Centre', 'مركز الأنصاري الطبي', 24.48510, 54.35619, 24.4852, 54.3561], ['World Trade Center Mall', 'مول مركز التجارة العالمي', 24.48701, 54.35675, 24.4874, 54.3573], ['Qasr Al Hosn', 'قصر الحصن', 24.48333, 54.35449, 24.4826, 54.3547],
  ['Lake Park, Corniche', 'حديقة البحيرة، الكورنيش', 24.4928, 54.3566], ['NMC Specialty Hospital', 'مستشفى إن إم سي التخصصي', 24.4838, 54.3611], ['Al Wahda Mall', 'الوحدة مول', 24.4708, 54.3723], ['Mosque near Al Wahda Mall', 'مسجد قرب الوحدة مول', 24.4666, 54.3772], ['Main Bus Terminal', 'محطة الحافلات الرئيسية', 24.4706, 54.3767], ['Khalidiyah Mall', 'الخالدية مول', 24.4699, 54.3518], ['Abu Dhabi Mall', 'أبوظبي مول', 24.4961, 54.3832], ['Corniche Hospital', 'مستشفى الكورنيش', 24.5014, 54.3697],
  ['Marina Mall', 'مارينا مول', 24.4756, 54.3223], ['Corniche, west end', 'الكورنيش، الطرف الغربي', 24.4756, 54.3320], ['Al Maryah Island (The Galleria)', 'جزيرة المارية (الغاليريا)', 24.5017, 54.3883], ['Louvre Abu Dhabi', 'اللوفر أبوظبي', 24.5336, 54.3985], ['NYU Abu Dhabi', 'جامعة نيويورك أبوظبي', 24.5232, 54.4350], ['Sheikh Zayed Grand Mosque', 'جامع الشيخ زايد الكبير', 24.4128, 54.4749], ['Yas Mall', 'ياس مول', 24.4885, 54.6075], ['Masdar City', 'مدينة مصدر', 24.4297, 54.6159], ['MBZUAI, Masdar City', 'جامعة محمد بن زايد للذكاء الاصطناعي', 24.4331, 54.6143],
  ['Al Bateen', 'البطين', 24.4540, 54.3350], ['Al Reem Island', 'جزيرة الريم', 24.4995, 54.4050], ['Zayed Sports City', 'مدينة زايد الرياضية', 24.4170, 54.4530], ['Khalifa City', 'مدينة خليفة', 24.4180, 54.5700], ['Al Raha Mall', 'الراحة مول', 24.4528, 54.5917]
].map((a, i) => ({ n: [a[0], a[1]], lat: a[2], lon: a[3], pin: a[4] ? [a[4], a[5]] : [a[2], a[3]], street: i < 3 }));
const BOX = [24.4824, 54.3526, 24.4880, 54.3582], LIVE = 'https://theexterminator67.github.io/safe-eta/data/';
const FRESH = () => ({ pace: 'adult', sens: 0, sun: '', gap: '', len: '', soft: 0, noStairs: false, bench: true, mall: true, cool: false, nomap: false, voice: false, big: false, hc: false, still: false, vib: false, cb: false, flash: false, one: false, count: false, stride: 60, turnW: .25, look: '', tel: '' });
/* What each choice really changes. Several can be on together: the stronger value wins. Every one can be undone. */
const HELP = {
  wheel: { pace: 'wheelchair', noStairs: true, soft: 300 }, cane: { pace: 'walker', noStairs: true, soft: 200 }, blind: { nomap: true, voice: true, count: true, turnW: 1.2 }, low: { big: true, hc: true, voice: true, turnW: .6 },
  colour: { cb: true }, deaf: { flash: true, vib: true }, simple: { one: true, still: true, turnW: 1.5 }, tired: { pace: 'older', sens: 2, soft: 200 }, slow: { pace: 'older' }, rest: { soft: 150 }
};
const CHIPS = ['wheel', 'cane', 'blind', 'low', 'colour', 'deaf', 'simple', 'tired'], RANK = { adult: 0, child: 0, older: 1, wheelchair: 2, walker: 3 };
const HI = {
  wheel: '<circle cx="10" cy="4" r="1.800"/><path d="M10 7.500v6h5l2.500 5.500M10 10h4.500"/><path d="M7.700 11a5 5 0 106.300 6.500"/>', cane: '<circle cx="10" cy="4" r="1.800"/><path d="M10 7v7l-2.500 7M10 14l3 7M10 9l5 2.500M17 21v-9a1.800 1.800 0 00-2-1"/>', blind: '<path d="M3 3l18 18M10 6a9.500 9.500 0 0111 6 13 13 0 01-2.500 3.700M6 7.600A13 13 0 003 12c2 4 5.500 6 9 6 1.300 0 2.500-.2 3.700-.7M9.900 9.900a3 3 0 004.200 4.200"/>', low: '<path d="M3 12c2-4 5.500-6 9-6s7 2 9 6c-2 4-5.500 6-9 6s-7-2-9-6z"/><circle cx="12" cy="12" r="3"/><path d="M12 1.500v2M5 3.500l1 1.700M19 3.500l-1 1.700"/>',
  colour: '<circle cx="9" cy="9.500" r="5.500"/><circle cx="15" cy="9.500" r="5.500"/><circle cx="12" cy="15" r="5.500"/>', deaf: '<path d="M7 9a5 5 0 0110 0c0 4-4 4.500-4 8a2.800 2.800 0 01-5 1.500M10 9.500a2 2 0 014 0M3.500 3.500l17 17"/>', simple: '<path d="M12 3v18M12 5h6l2.500 2.500L18 10h-6M12 12H6l-2.500 2.500L6 17h6"/>', tired: '<circle cx="9" cy="9" r="3.500"/><path d="M9 2v1.500M9 14.500V16M2 9h1.500M4 4l1 1M14 4l-1 1M4 14l1-1M18 11v6.500a2.200 2.200 0 11-2.500 0V11a1.250 1.250 0 012.500 0z"/>',
  slow: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>', rest: '<path d="M4 12h16M4 8h16M6 12v6M18 12v6M4 8V6M20 8V6"/>'
};
const S = { lang: 0, screen: 'home', mode: 'to', from: null, to: null, home: null, live: true, minute: 840, month: 6, help: {}, own: {}, needs: FRESH(), once: {}, pick: 'darb', wx: null, notes: [], fut: false };
let D = null, src = '', ctx = null, res = null, map, L0, nav = null, tapping = false, token = 0, stopLater = null, index, tilesOK = false, CROP = null;
const small = () => index === null;   // the full map cannot be reached: only the bundled neighbourhood

// ---------- words ----------
const t = (k, v) => { let s = (WORDS[k] || [k, k])[S.lang]; if (v) for (const q in v) s = s.replaceAll('{' + q + '}', v[q]); return s; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nm = p => p ? (p.n ? p.n[S.lang] : p.me ? t('me') : p.name || t('pinned')) : '';
const r0 = Math.round, m10 = v => v < 60 ? Math.max(5, r0(v / 5) * 5) : r0(v / 10) * 10, low1 = s => s.replace(/^./, c => c.toLowerCase());
const clock = m => { m = r0(m); const h = Math.floor(m / 60) % 24, q = String(m % 60).padStart(2, '0'), ap = h >= 12; return `${h % 12 || 12}:${q} ${S.lang ? (ap ? 'م' : 'ص') : (ap ? 'pm' : 'am')}`; };
const MN = [['January', 'يناير'], ['February', 'فبراير'], ['March', 'مارس'], ['April', 'أبريل'], ['May', 'مايو'], ['June', 'يونيو'], ['July', 'يوليو'], ['August', 'أغسطس'], ['September', 'سبتمبر'], ['October', 'أكتوبر'], ['November', 'نوفمبر'], ['December', 'ديسمبر']];
const uae = () => new Date(Date.now() + 4 * 3600000), nowMin = () => { const d = uae(); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const sunText = m => { const a = r0(m.sunLo), b = r0(m.sunHi); return m.sunHi < .5 ? t('sunNone') : (a === b ? t('sunOne', { n: b }) : t('sunRange', { a, b })); };
const ICON = { fits: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 13l4.500 4.500L19 7"/></svg>', over: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', unknown: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8.500 9a3.500 3.500 0 116 2.500c-1.500 1.200-2.500 1.800-2.500 3.500M12 19v.1"/></svg>' };
const store = { get(k, s) { try { return JSON.parse((s ? sessionStorage : localStorage).getItem(k) || 'null'); } catch (e) { return null; } }, put(k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } } };

// ---------- voice, vibration, flash, status ----------
const V = { on: false, state: 'idle', then: null, hook: null, last: '', n: 0, ear: null, em: 0, d: {}, ai: null, want: '' };   // voice mode, see below
const VL = { en: 'en-GB', ar: 'ar-AE', ur: 'ur-PK', hi: 'hi-IN' };
function utter(s, lang) { const u = new SpeechSynthesisUtterance(s), w = lang || (S.lang ? 'ar' : 'en'); u.lang = VL[w]; u.rate = S.needs.one ? .85 : .95; const v = speechSynthesis.getVoices().find(x => x.lang.replace('_', '-') === VL[w]) || speechSynthesis.getVoices().find(x => x.lang.startsWith(w)); if (v) u.voice = v; return u; }
function say(s, force, lang) { if (V.on) { if (V.hook) V.hook(s); return true; } if (!force && !S.needs.voice) return true; if (!('speechSynthesis' in window)) return false; try { speechSynthesis.cancel(); speechSynthesis.speak(utter(s, lang)); return true; } catch (e) { return false; } }
function hush() { if (V.on) return; try { speechSynthesis.cancel(); } catch (e) { /* none */ } }
function tell(s) { if (V.on) return say(s); $('live').textContent = ''; setTimeout(() => { $('live').textContent = s; }, 60); say(s); }
const canBuzz = 'vibrate' in navigator && matchMedia('(pointer:coarse)').matches, buzz = side => { try { return navigator.vibrate(side === 'left' ? [160] : side === 'right' ? [70, 60, 70, 60, 70] : [300]); } catch (e) { return false; } };
function alertTurn(mod) { const sd = /left/.test(mod) ? 'left' : /right/.test(mod) ? 'right' : mod === 'arrive' ? 'arrive' : ''; if (!sd) return; if (S.needs.vib) buzz(sd); if (S.needs.flash) { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); clearTimeout(alertTurn.t); alertTurn.t = setTimeout(() => f.classList.remove('on'), 1600); } }
function msg(s, id) { const e = $(id || 'q-msg'); e.hidden = !s; e.textContent = s || ''; if (s) tell(s); }

// ---------- what helps you ----------
function derive() {
  const n = FRESH(), on = Object.keys(S.help).filter(k => S.help[k]); if (matchMedia('(prefers-contrast:more)').matches) n.hc = true;   // the phone already asks for strong contrast
  on.forEach(k => { const h = HELP[k]; for (const f in h) { if (f === 'pace') { if (RANK[h.pace] > RANK[n.pace]) n.pace = h.pace; } else if (f === 'soft') n.soft = n.soft ? Math.min(n.soft, h.soft) : h.soft; else if (typeof h[f] === 'number') n[f] = Math.max(n[f], h[f]); else n[f] = h[f]; } });
  if (S.help.wheel) n.pace = 'wheelchair'; if (S.help.deaf && !S.help.blind && !S.help.low) n.voice = false; return Object.assign(n, S.own);
}
function setHelp(k, v, quiet) {
  S.before = null;
  S.help[k] = v; for (const f in HELP[k]) delete S.own[f];   // the newest choice wins over an older setting
  if (k === 'blind') S.exBlind = false;
  applyNeeds(); const nme = t('h_' + k), s = v ? `${nme}. ${t('e_' + k)}` : t('off_', { x: nme });
  if (!quiet) { const e = $('chip-msg'); e.hidden = false; e.innerHTML = `${v ? '<b>' + esc(nme) + '.</b> ' : ''}${esc(v ? t('e_' + k) : s)}${v && k === 'blind' ? `<span class="askb">${esc(t('srQ'))}</span><button type="button" class="main" data-do="sr">${t('srYes')}</button><button type="button" class="second" data-do="vm">${t('srNo')}</button>` : ''}${v && (k === 'tired' || k === 'cane') ? ` <button type="button" class="link" data-do="needs">${t('setLim')}</button>` : ''}${v && k === 'colour' ? `<span class="samp" aria-hidden="true"><i class="k-shade"></i>${t('kShade')}<i class="k-sun"></i>${t('kSun')}</span><button type="button" class="link" data-do="seeit">${t('seeIt')}</button>` : ''}`; if (v && k === 'blind') { hush(); $('live').textContent = ''; setTimeout(() => { $('live').textContent = s + ' ' + t('srQ'); }, 60); e.scrollIntoView({ block: 'nearest' }); return e.querySelector('[data-do=sr]').focus({ preventScroll: true }); } tell(s); if (v && k === 'deaf') alertTurn('left'); }
}
// the trusted number is kept as plain text, the way the earlier version saved it, so both can read it and neither wipes it
let telSaved = ''; const savedTel = () => { try { let v = localStorage.getItem('darb-contact') || ''; if (v[0] === '"') v = JSON.parse(v); return typeof v === 'string' && /\d/.test(v) ? v : ''; } catch (e) { return ''; } };
function applyNeeds() {
  S.needs = derive(); if (reduce) S.needs.still = true; const n = S.needs; ['big', 'hc', 'cb', 'nomap', 'still', 'one'].forEach(k => root.classList.toggle(k, !!n[k])); if (n.look) root.dataset.look = n.look; else delete root.dataset.look;
  chips(); store.put('darb-needs', { help: S.help, own: Object.assign({}, S.own, { look: undefined, tel: undefined }) }, true); store.put('darb-look', n.look); if (n.tel !== telSaved) { try { localStorage.setItem('darb-contact', n.tel || ''); telSaved = n.tel; } catch (e) { /* private window */ } }
  if (map) { map.invalidateSize(); drawBase(); } if (S.screen === 'route' && ctx) { S.pick = 'darb'; update(); } if (nav) paintNav();
}
function chips() { const h = CHIPS.concat(Object.keys(S.help).filter(k => S.help[k] && !CHIPS.includes(k))).map(k => `<button type="button" class="chip" data-help="${k}" aria-pressed="${!!S.help[k]}"><svg aria-hidden="true" viewBox="0 0 24 24">${HI[k]}</svg><span>${t('h_' + k)}</span></button>`).join(''), a = document.activeElement && document.activeElement.dataset.help, box = a && document.activeElement.closest('.chips').id; $('chips').innerHTML = h; $('chips2').innerHTML = h; if (a) { const b = $(box).querySelector(`[data-help=${a}]`); if (b) b.focus(); } }
const who = () => Object.keys(S.help).filter(k => S.help[k]).map(k => t('h_' + k)).join(t('comma'));

// ---------- map data: saved squares, then live OpenStreetMap, then the bundled neighbourhood ----------
const withTimeout = (u, ms, o) => { const c = new AbortController(), id = setTimeout(() => c.abort(), ms); return fetch(u, { ...(o || {}), signal: c.signal }).then(r => { clearTimeout(id); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }, e => { clearTimeout(id); throw e; }); };
const SQ = {}; let base = 'data/', ready;
async function loadIndex() { const l = location.protocol === 'file:' ? [LIVE] : ['data/', LIVE]; for (const b of l) { try { const j = await withTimeout(b + 'index.json', 9000); if (j && j.tiles) { base = b; index = j; return j; } } catch (e) { /* next */ } } index = null; return null; }
const square = k => SQ[k] || (SQ[k] = withTimeout(base + k + '.json', 20000).catch(e => { delete SQ[k]; throw e; }));
const inBox = p => p.lat > BOX[0] && p.lat < BOX[2] && p.lon > BOX[1] && p.lon < BOX[3];
const OVP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function areaMap(a, b) {
  await ready;  const bb = ST.areaFor(a, b);
  if (index && ST.covered(index.regions, bb)) { try { const ks = ST.tilesFor(bb).filter(k => index.tiles.includes(k)), l = await Promise.all(ks.map(square)), T = {}; ks.forEach((k, i) => { T[k] = l[i]; }); return [ST.unpack(T), 'saved']; } catch (e) { /* try the next source */ } }
  if (inBox(a) && inBox(b) && !index) return [CROP, 'crop'];
  if (index || navigator.onLine !== false && !small()) { const q = 'data=' + encodeURIComponent(ST.query(bb)); try { return [ST.parse(await Promise.any(OVP.map(u => withTimeout(u, 30000, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: q }).then(j => { if (!j.elements || !j.elements.length) throw new Error('empty'); return j; })))), 'live']; } catch (e) { /* below */ } }
  if (inBox(a) && inBox(b)) return [CROP, 'crop']; throw new Error('map');
}
async function weather(p) { const j = await withTimeout(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&hourly=temperature_2m,relative_humidity_2m&timezone=Asia%2FDubai&forecast_days=1`, 9000); S.wx = { day: uae().getUTCDate(), t: j.hourly.temperature_2m, h: j.hourly.relative_humidity_2m }; }
const env = m => { if (!S.live || !S.wx) return null; const i = Math.min(23, Math.floor(m / 60)), f = m / 60 - i, j = Math.min(23, i + 1), mix = a => a[i] + (a[j] - a[i]) * f; return SafeETA.envFrom(mix(S.wx.t), mix(S.wx.h), 'live'); };

// ---------- planning ----------
const lim = () => ({ sun: S.needs.sun, gap: 'gap' in S.once ? S.once.gap : S.needs.gap, len: S.needs.len });
function opts(min) { const n = S.needs, d = uae(); return { year: S.live ? d.getUTCFullYear() : 2026, month: S.live ? d.getUTCMonth() : S.month, day: S.live ? d.getUTCDate() : 15, minute: min === undefined ? S.minute : min, env, person: { age: n.pace, sens: n.sens || (n.pace === 'adult' ? 0 : 1), turnW: n.turnW, restGap: n.soft || undefined }, limits: lim(), rest: { bench: n.bench, shelter: n.bench, mall: n.mall, cool: S.once.cool || n.cool }, noStairs: n.noStairs, wheels: n.pace === 'wheelchair' }; }
const far = (a, b) => Math.hypot((a.lat - b.lat) * 110540, (a.lon - b.lon) * 101300);
async function go() {
  const tk = ++token; res = null; ctx = null; S.pick = 'darb'; S.once = {}; show('route'); $('h-route').textContent = t('toX', { x: nm(S.to) });
  const stop = (k, again) => { $('verdict').innerHTML = `<div class="box no"><h2>${t(k)}</h2></div>`; $('act').innerHTML = `<button type="button" class="main" data-do="${again ? 'retry' : 'back'}">${t(again ? 'retry' : 'change')}</button>`; tell(t(k)); };
  ['cards', 'trade', 'act', 'heat', 'steps'].forEach(k => { $(k).innerHTML = ''; }); if (far(S.from, S.to) > 4000) return stop('tooFar');
  $('verdict').innerHTML = `<p class="wait">${t('loading')}</p>`; tell(t('loading'));
  try { const [d, s] = await areaMap(S.from, S.to); if (S.live && !(S.wx && S.wx.day === uae().getUTCDate())) await weather(S.from).catch(() => { S.wx = null; }); if (tk !== token) return; D = d; src = s; ctx = P.context(D, S.from, S.to); update(); tell(summary()); }
  catch (e) { if (tk === token) stop('loadNo', true); }
}
function update() {
  if (!ctx) return; if (stopLater) stopLater(); const o = opts(); res = P.plan(ctx, o); res.advice = !res.none && res.status !== 'fits' ? P.advice(ctx, o, res, true) : [];
  if (S.pick === 'fast' && res.same) S.pick = 'darb'; drawRoute(); renderRoute();
  if (res.advice[0] && res.advice[0].k === 'search') { const mine = res; stopLater = P.laterAsync(ctx, o, h => { if (res !== mine) return; res.advice = h ? [{ k: 'later', minute: h.minute, m: h.plan.darb }] : [{ k: 'none' }].concat(P.advice(ctx, P.copy(o, { minute: P.LATEST + 60 }), res, false).filter(x => x.k !== 'later')); renderRoute(); if (h) $('live').textContent = t('aLater', { t: clock(h.minute) }); }); }
}
const chosen = () => !res || res.none ? null : (S.pick === 'fast' ? res.fastest : (res.darb || res.nearest));
const hasLimits = () => { const l = lim(); return [l.sun, l.gap, l.len].some(v => v !== '' && v !== undefined) || S.needs.noStairs || S.needs.pace === 'wheelchair'; };
function limitText() { const l = lim(), a = []; if (l.sun !== '') a.push(t('liSun', { n: l.sun })); if (l.gap !== '') a.push(t('gap' in S.once ? 'liOnce' : 'liGap', { n: l.gap })); if (l.len !== '') a.push(t('liLen', { n: l.len })); if (S.needs.noStairs) a.push(t('liSt')); return a.join(t('comma')); }
function reasons(m, st) {
  return m.verdict.items.filter(x => x.status === st).map(x => x.k === 'sun' ? t(st === 'over' ? 'whySun' : 'unkSun', { x: low1(sunText(m)), n: x.limit }) : x.k === 'gap' ? t(x.stops ? 'whyGap' : 'whyGap0', { m: Math.ceil(x.value), n: x.limit }) : x.k === 'len' ? (st === 'unknown' ? t('unkLen', { m: r0(x.value), d: r0(x.door), n: x.limit }) : t('whyLen', { m: Math.ceil(x.value), n: x.limit })) : x.k === 'stairs' ? t('whySt') : t('unkKerb'));
}
function adviceHTML() {
  const a = res.advice[0]; if (!a) return ''; if (a.k === 'search') return `<p class="hint">${t('search')}</p>`; const pre = a.k === 'none' ? `<p class="hint">${t('noTime')}</p>` : '', b = a.k === 'none' ? (res.advice[1] || { k: 'transport' }) : a;
  if (b.k === 'later') return `<button type="button" class="main" data-do="later" data-v="${b.minute}">${t('aLater', { t: clock(b.minute) })}</button><p class="hint">${t('aLaterN', { x: low1(sunText(b.m)), m: r0(b.m.len) })}</p>`;
  if (b.k === 'cool') return pre + `<button type="button" class="main" data-do="cool">${t('aCool')}</button><p class="hint">${t('aCoolN', { n: Math.ceil(b.gap) })}</p>`;
  if (b.k === 'gap') return pre + `<button type="button" class="main" data-do="gap" data-v="${b.gap}">${t('aGap', { n: b.gap })}</button><p class="hint">${t('aGapN', { n: S.needs.gap })}</p>`;
  return pre + `<button type="button" class="main" data-do="needs">${t('aEdit')}</button>`;
}
const ribbon = m => '<span class="rib" aria-hidden="true">' + m.segs.map(s => `<i class="${s.kind}" style="width:${100 * (s.to - s.from) / m.len}%"></i>`).join('') + '</span>';
function card(id, title, m) {
  const st = m.verdict.status, v = !hasLimits() ? '' : `<span class="v ${st}">${ICON[st]}${t(st === 'fits' ? 'fits' : st === 'over' ? 'over' : 'unk')}</span>`;
  return `<label class="card"><input type="radio" name="route" value="${id}" ${S.pick === id ? 'checked' : ''}><span class="dot"></span><b>${title}</b><span class="t">${t('minN', { n: r0(m.min) })}${t('comma')}${t('mN', { n: r0(m.len) })}</span>${ribbon(m)}<span class="s">${sunText(m)}</span>${v}</label>`;
}
function tradeText() {
  if (res.none || !res.darb) return ''; if (res.same) return t('oneRoute');
  const d = res.darb, f = res.fastest, mn = r0(d.min) - r0(f.min), a = Math.max(0, r0(f.sunLo - d.sunHi)), b = r0(f.sunHi - d.sunLo), p = mn > 0 ? t('longer', { n: mn }) : t('sameTime');
  return b < 1 ? p + '.' : t('join', { a: p, b: a === b || a < 1 ? t('lessOne', { n: b }) : t('less', { a, b }) });
}
function heatBox() {   // multilingual heat warning, only when it is hot enough to matter
  const c = chosen(), e = $('heat'); if (!c) { e.innerHTML = ''; return; } const hi = c.env.hi, sens = opts().person.sens, lv = hi >= 51 ? 'severe' : (hi >= 39 || hi >= 32 && sens >= 2) && c.sunHi > .5 ? 'high' : ''; if (!lv) { e.innerHTML = ''; return; }
  e.innerHTML = `<div class="heat"><b>${t(lv === 'severe' ? 'heatS' : 'heatH')}</b><details><summary>${t('heatMore')}</summary><p>${esc(W.PROMPTS[lv][S.lang ? 'ar' : 'en'])}</p>${`<div class="links"><span class="hint">${t('heatHear')}</span>${[['ar', 'العربية'], ['en', 'English'], ['ur', 'اردو'], ['hi', 'हिन्दी']].filter(x => x[0] !== (S.lang ? 'ar' : 'en')).map(x => `<button type="button" class="link" data-warn="${lv}" data-l="${x[0]}" lang="${x[0]}">${x[1]}</button>`).join('')}</div>`}<p id="heat-x" hidden></p></details></div>`;
}
function whenText() { const c = chosen(), d = uae(), dt = S.live ? d.getUTCDate() + ' ' + MN[d.getUTCMonth()][S.lang] : '15 ' + MN[S.month][S.lang]; return t('leaving', { t: clock(S.minute), d: dt }) + (c && S.needs.one !== true ? '. ' + t('wx', { a: r0(c.env.temp), b: r0(c.env.hi) }) : ''); }
function renderRoute() {
  if (!res) return; $('h-route').textContent = t('toX', { x: nm(S.to) }); $('when-t').textContent = whenText(); $('o-time').textContent = clock(S.minute); $('r-time').value = S.minute; $('r-time').setAttribute('aria-valuetext', clock(S.minute)); $('s-month').value = S.month; document.querySelectorAll('#days button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.day === 'today') === S.live)); $('l-month').hidden = $('s-month').hidden = S.live; $('when-h').textContent = S.live ? t(S.wx ? 'hintLive' : 'hintTyp') : t('whenHint');
  const V = $('verdict'), A = $('act'), w = who(); let v = ''; if (w || hasLimits()) v += `<div class="lim"><span>${w ? esc(t('planFor', { x: w })) : ''}${w && limitText() ? '<br>' : ''}${limitText() ? esc(t('yourLimits', { x: limitText() })) : ''}</span><button type="button" class="link" data-do="needs">${t('change')}</button></div>`;
  if (res.none) { renderFut(); $('heat').innerHTML = ''; V.innerHTML = v + `<div class="box no"><h2>${t('none')}</h2><p>${t('noPath')}</p></div>`; $('cards').innerHTML = ''; $('trade').textContent = ''; A.innerHTML = `<button type="button" class="main" data-do="back">${t('change')}</button>`; $('steps').innerHTML = ''; return; }
  const c = chosen(), st = c.verdict.status, night = P.sunAt(ctx, opts(), S.minute).el < 5; heatBox();
  if (res.status === 'none') v += `<div class="box no"><h2>${t('none')}</h2>${reasons(res.nearest, 'over').map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
  else if (res.status === 'unknown') v += `<div class="box"><h2>${t('unk')}</h2>${reasons(res.darb, 'unknown').map(x => `<p>${esc(x)}</p>`).join('')}${/later|search/.test((res.advice[0] || {}).k) ? '<div class="fix">' + adviceHTML() + '</div>' : ''}</div>`;
  if (night && !S.needs.one) v += `<p class="hint">${t('night')} <button type="button" class="link" data-do="later" data-v="840">${t('try2')}</button></p>`; V.innerHTML = v;
  const one = S.needs.one && !S.once.both && res.darb; $('cards').innerHTML = res.status === 'none' ? '' : (res.same ? card('darb', t('best'), res.darb) : card('darb', t('darb'), res.darb) + (one ? '' : card('fast', t('fastest'), res.fastest))); $('trade').textContent = one ? '' : tradeText();
  let a = ''; if (res.status === 'none') a = adviceHTML() + `<p>${t('aRide')}</p>`; else if (st === 'over') a = `<p>${t('onlyCmp')}</p>`; else a = `<button type="button" class="${st === 'unknown' && (res.advice[0] || {}).k === 'later' ? 'second' : 'main'}" data-do="start">${t(st === 'unknown' ? 'startAny' : 'start')}</button>`;
  renderFut(); if (one && !res.same) a += `<button type="button" class="link" data-do="both">${t('showFast')}</button>`; A.innerHTML = a; renderSteps(); if (S.needs.nomap) { $('steps').hidden = false; $('b-steps').setAttribute('aria-expanded', 'true'); }
}
function summary() {
  if (!res) return ''; if (res.none) return t('none') + '. ' + t('noPath');
  if (res.status === 'none') { const b = $('act').querySelector('button'); return [t('none') + '.', ...reasons(res.nearest, 'over'), b ? b.textContent + '?' : ''].join(' '); }
  const d = res.darb, one = (n, m) => `${n}: ${t('minN', { n: r0(m.min) })}, ${t('mN', { n: r0(m.len) })}, ${low1(sunText(m))}.`;
  return [t('walkTo', { x: nm(S.to) }) + '.', res.same ? one(t('best'), d) : one(t('darb'), d) + (S.needs.one ? '' : ' ' + one(t('fastest'), res.fastest)), S.needs.one ? '' : tradeText(), ...(hasLimits() ? [t(d.verdict.status === 'fits' ? 'fits' : 'unk') + '.', ...reasons(d, 'unknown')] : [])].filter(Boolean).join(' ');
}
function bestTime() {   // sun minutes if you leave at each hour, worked out one hour at a time
  const box = $('best'), tk = token, rows = []; box.innerHTML = `<p class="hint">${t('search')}</p>`; let h = 6;
  (function step() { if (tk !== token || !ctx) return; if (h > 19) { const top = Math.max(1, ...rows.map(r => r.v)), left = S.live ? rows.filter(r => r.h * 60 >= nowMin() - 10) : rows, b = (left.length ? left : rows).reduce((a, r) => r.v < a.v - .05 && r.h < 19 ? r : a); bestTime.at = b.h * 60; box.innerHTML = `<p>${t('bestT', { t: clock(b.h * 60), x: low1(sunText(b.m)) })}</p><div class="bars" role="group" aria-label="${t('bestL')}">${rows.map(r => `<button type="button" data-do="later" data-v="${r.h * 60}" aria-current="${r0(S.minute / 60) === r.h}" aria-label="${clock(r.h * 60)}: ${sunText(r.m)}"><i style="height:${r0(70 * r.v / top)}px"></i>${r.h % 3 ? '&nbsp;' : r.h > 12 ? r.h - 12 : r.h}</button>`).join('')}</div><p class="hint">${t('bestL')}</p>`; return; }
    const p = P.plan(ctx, P.copy(opts(h * 60), { limits: {} })); if (!p.none) rows.push({ h, m: p.darb || p.nearest, v: ((p.darb || p.nearest).sunLo + (p.darb || p.nearest).sunHi) / 2 }); h++; setTimeout(step, 0); })();
}

// ---------- written directions ----------
const ANG = { left: -90, right: 90, 'slight left': -42, 'slight right': 42, 'sharp left': -138, 'sharp right': 138 };
const arrow = k => k === 'arrive' ? '<path d="M24 42S9 28 9 18a15 15 0 0130 0c0 10-15 24-15 24z"/><circle cx="24" cy="18" r="5"/>' : `<g transform="rotate(${ANG[k] || 0} 24 24)"><path d="M24 42V8M11 21L24 8l13 13"/></g>`;
const place = n => ({ 'the footpath': t('foot'), 'the crossing': t('crossing'), 'the stairs': t('stairs') })[n] || n;
function legs(m) {
  const out = []; let at = 0; const st = m.r.steps;
  st.forEach((s, i) => {
    const x = place(s.name), last = i === st.length - 1; let txt;
    if (s.type === 'depart') txt = x ? t('sDepartOn', { x }) : t('sDepart'); else if (s.type === 'arrive') txt = t('sArrive', { x: nm(S.to) });
    else if (s.mod && s.mod !== 'straight') { const a = t(s.mod === 'left' ? 'left_' : s.mod === 'right' ? 'right_' : s.mod); txt = x ? t('onto', { a, x }) : a; } else txt = x ? t('sGoOn', { x }) : t('sGo');
    if (last || s.dist >= 6 || !i) {
      const end = at + s.dist; let sh = 0, tot = 0; m.samples.forEach(q => { if (q.at >= at && q.at <= end) { sh += (q.lo + q.hi) / 2 * q.len; tot += q.len; } });
      out.push({ txt, at, end, mod: s.type === 'arrive' ? 'arrive' : s.mod, shade: tot ? sh / tot : null, cross: m.crossAt.filter(c => c >= at && c < end).length });
    }
    at += s.dist;
  });
  return out;
}
const endNote = () => { const d = chosen() ? chosen().door[1] : 0; return d > 25 ? t('doorEnd', { n: r0(d) }) : t('endDoor'); };
const stepsN = m => S.needs.count ? ', ' + t('stepsN', { n: (n => n > 100 ? r0(n / 10) * 10 : Math.max(1, r0(n)))(m / (S.needs.stride / 100)) }) : '';
const legNote = l => l.mod === 'arrive' ? endNote() : [l.shade === null ? '' : t(l.shade >= .66 ? 'mShade' : l.shade <= .34 ? 'mSun' : 'mMix'), l.cross ? (l.cross === 1 ? t('cr1') : t('crN', { n: l.cross })) : ''].filter(Boolean).join('. ') + '.';
function renderSteps() { const m = chosen(); if (!m) return; $('steps').innerHTML = legs(m).map(l => `<li><svg aria-hidden="true" viewBox="0 0 48 48">${arrow(l.mod)}</svg><span><b>${esc(l.txt)}</b><small>${l.mod !== 'arrive' && S.needs.count ? stepsN(l.end - l.at).slice(2).replace(/^./, c => c.toUpperCase()) + '. ' : ''}${legNote(l)}</small></span><span class="d">${l.mod === 'arrive' ? '' : t('mN', { n: r0(l.end - l.at) })}</span></li>`).join(''); }

// ---------- compare ----------
function compare() {
  if (!res || res.none) return; const a = res.darb || res.nearest, b = res.fastest, two = a !== b, cols = two ? [a, b] : [a], pct = m => { const x = r0(100 * m.shadeLo), y = r0(100 * m.shadeHi); return x === y ? t('pct1', { a: x }) : t('pct', { a: x, b: y }); };
  const row = (k, f) => `<tr><th scope="row">${t(k)}</th>${cols.map(m => `<td>${f(m)}</td>`).join('')}</tr>`;
  $('cmp').innerHTML = `<table><thead><tr><th><span class="sr">${t('compareT')}</span></th><th scope="col">${two ? (res.darb ? t('darb') : t('closest')) : t(res.darb ? 'best' : 'closest')}</th>${two ? `<th scope="col">${t('fastest')}</th>` : ''}</tr></thead><tbody>` +
    row('cLim', m => hasLimits() ? t(m.verdict.status === 'fits' ? 'fits' : m.verdict.status === 'over' ? 'over' : 'unk') : t('cNoLim')) + row('cTime', m => t('minN', { n: r0(m.min) })) + row('cLen', m => t('mN', { n: r0(m.len) })) + row('cSun', m => sunText(m)) + row('cShade', pct) + row('cCov', m => m.cover > 1 ? t('mN', { n: r0(m.cover) }) : t('cNone')) +
    row('cRest', m => m.stops.length || t('cNone')) + row('cGap', m => t('mN', { n: Math.ceil(m.gap) })) + row('cSt', m => m.stairs || t('cNone')) + row('cCr', m => m.crossings ? t('cCrN', { n: m.crossings }) : t('cNone')) + row('cKerb', () => t('cUnk')) + '</tbody></table>';
  $('d-cmp').showModal();
}


// ---------- the walk: GPS or a preview ----------
function posAt(m, d) { const p = m.r.pts; let a = 0; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (a + l >= d || i === p.length - 1) { const f = l ? Math.min(1, Math.max(0, (d - a) / l)) : 0; return [p[i - 1][0] + f * (p[i][0] - p[i - 1][0]), p[i - 1][1] + f * (p[i][1] - p[i - 1][1])]; } a += l; } return p[0]; }
function snap(m, q) { const p = m.r.pts; let a = 0, best = { d: 1e9, at: 0 }; for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], L2 = dx * dx + dy * dy || 1, f = Math.max(0, Math.min(1, ((q[0] - p[i - 1][0]) * dx + (q[1] - p[i - 1][1]) * dy) / L2)), d = Math.hypot(p[i - 1][0] + f * dx - q[0], p[i - 1][1] + f * dy - q[1]); if (d < best.d) best = { d, at: a + f * Math.sqrt(L2) }; a += Math.sqrt(L2); } return best; }
function startWalk(gps) { const m = chosen(); if (!m || m.verdict.status === 'over') return; endWalk(); nav = { m, legs: legs(m), d: 0, i: -1, mode: 'preview', play: !S.needs.nomap && !S.needs.still, near: false, crossed: {}, pos: null, acc: null, seen: 0, off: 0, watch: null, t0: nowMin() }; show('go'); drawRoute(); drawMe(); stepTo(0); last = performance.now(); requestAnimationFrame(tick); stayOn(); if (gps || S.from.me) useGps(gps); }
let awake = null; const stayOn = () => { if (nav && !awake && 'wakeLock' in navigator && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(w => { awake = w; w.addEventListener('release', () => { awake = null; }); if (!nav) w.release(); }).catch(() => { /* the phone said no */ }); }; document.addEventListener('visibilitychange', () => stayOn());   // the screen must not lock during a walk
function endWalk() { if (awake) awake.release().catch(() => { /* already off */ }); if (nav && nav.watch !== null) navigator.geolocation.clearWatch(nav.watch); nav = null; hush(); if (L0 && L0.me) { L0.me.remove(); L0.me = null; } }
function useGps(keep) {
  if (!nav) return; if (!navigator.geolocation) return msg(t('gpsNo'), 'g-msg'); nav.mode = 'gps'; nav.play = false; nav.seen = 0; paintNav();
  nav.watch = navigator.geolocation.watchPosition(e => {
    if (!nav || nav.mode !== 'gps') return; const c = e.coords, q = ctx.pj.fwd(c.latitude, c.longitude), s = snap(nav.m, q), first = !nav.seen; nav.pos = q; nav.ll = [c.latitude, c.longitude]; nav.acc = c.accuracy; nav.seen = Date.now();
    if (first && !keep && s.d > 150) { previewMode(); return msg(t('gpsFar'), 'g-msg'); }
    nav.off = s.d > 35 && c.accuracy < 40 ? nav.off + 1 : 0; if (nav.off >= 3) return reroute(c); if (s.d <= Math.max(35, c.accuracy)) nav.d = Math.max(nav.d - 10, s.at); moved();
  }, () => { if (nav && !nav.seen) { previewMode(); msg(t('gpsNo'), 'g-msg'); } else paintNav(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 });
}
function previewMode() { if (!nav) return; if (nav.watch !== null) { navigator.geolocation.clearWatch(nav.watch); nav.watch = null; } nav.mode = 'preview'; nav.pos = null; nav.play = false; paintNav(); }
function reroute(c) { tell(t('offRoute')); S.from = { lat: c.latitude, lon: c.longitude, me: 1 }; if (S.live) S.minute = nowMin(); ctx = P.context(D, S.from, S.to); S.pick = 'darb'; const o = opts(); res = P.plan(ctx, o); res.advice = []; if (res.none || !res.darb) { endWalk(); show('route'); update(); return tell(summary()); } startWalk(true); }
function curLeg() { let k = 0; nav.legs.forEach((l, i) => { if (nav.d >= l.at - .5) k = i; }); return k; }
function speakLeg(i) { const l = nav.legs[i], n = nav.legs[i + 1]; return l.mod === 'arrive' ? t('arrived', { x: nm(S.to) }) + ' ' + endNote() : `${l.txt}. ${t('forM', { n: m10(l.end - l.at) })}${stepsN(l.end - l.at)}. ${legNote(l)}${n && !S.needs.one ? ' ' + t('then', { x: low1(n.txt) }) + '.' : ''}`; }
function enter(i) { nav.i = i; nav.near = false; tell(speakLeg(i)); alertTurn(nav.legs[i].mod || ''); }
function stepTo(i) { nav.d = nav.legs[i].mod === 'arrive' ? nav.m.len : nav.legs[i].at; enter(i); paintNav(); $('h-go').focus({ preventScroll: true }); }
function moved() {   // after the position changed, from GPS or the preview
  const k = curLeg(), end = nav.d >= nav.m.len - (nav.mode === 'gps' ? 12 : .5) ? nav.legs.length - 1 : k;
  if (end > nav.i || nav.i < 0) { enter(end); if (nav.legs[end].mod === 'arrive') { nav.play = false; nav.d = nav.m.len; } }
  else { const n = nav.legs[k + 1]; if (n && !nav.near && nav.legs[k].end - nav.legs[k].at > 45 && n.at - nav.d < 22) { nav.near = true; tell(t('inM', { n: m10(n.at - nav.d) }) + ', ' + low1(n.txt) + '.'); } else if (S.needs.count) { const c = nav.m.crossAt.find(x => x > nav.d && x - nav.d < 14 && !nav.crossed[x]); if (c !== undefined) { nav.crossed[c] = 1; tell(t('crossAhead')); } } }
  paintNav();
}
function paintNav() {
  const m = nav.m, k = curLeg(), l = nav.legs[k], n = nav.legs[k + 1], toNext = n ? n.at - nav.d : 0, isNext = n && nav.d > l.at + 12, a = isNext ? n : l, done = l.mod === 'arrive', gps = nav.mode === 'gps';
  $('arrow').innerHTML = arrow(a.mod); $('h-go').textContent = done ? t('arrived', { x: nm(S.to) }) : a.txt; $('go-dist').textContent = done ? '' : isNext ? t('inM', { n: m10(toNext) }) + stepsN(toNext) : t('forM', { n: m10(l.end - nav.d) }) + stepsN(l.end - nav.d); $('go-then').textContent = done ? endNote() : isNext ? legNote(l) : legNote(l) + (n ? ' ' + t('then', { x: low1(n.txt) }) + '.' : '');
  const old = gps && nav.seen && Date.now() - nav.seen > 20000; $('g-mode').textContent = !gps ? t('previewWalk') : !nav.seen ? t('gpsWait') : old ? t('gpsLost') : t(nav.acc > 25 ? 'gpsPoor' : 'gpsOn', { n: r0(nav.acc) });
  $('g-eta').textContent = clock(gps ? nowMin() + m.min * (1 - nav.d / m.len) : S.minute + m.min); $('g-left').textContent = t('mN', { n: r0(Math.max(0, m.len - nav.d)) });
  const s = m.stops.find(x => x.at > nav.d + 2); $('g-rest').textContent = s ? t('restIn', { x: t(s.type === 'mall' ? 'nMall' : s.type === 'cool' ? 'nCool' : 'nSeat'), n: r0(s.at - nav.d), o: r0(s.off) }) : t('restNo');
  $('g-play').hidden = gps; $('g-next').hidden = gps && !S.needs.nomap; $('g-gps').hidden = !('geolocation' in navigator) || small(); $('g-gps').textContent = t(gps ? 'usePrev' : 'useGps');
  $('g-play').textContent = t(nav.play ? 'pause' : 'play'); $('g-play').setAttribute('aria-pressed', nav.play); $('g-voice').textContent = t(S.needs.voice ? 'voiceOn' : 'voiceOff'); $('g-voice').setAttribute('aria-pressed', S.needs.voice); $('g-next').disabled = done; moveMe(); futWalk();
}
let last = 0;
function tick(now) { if (!nav) return; const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; if (nav.play && nav.mode === 'preview' && !document.querySelector('dialog[open]')) { nav.d = Math.min(nav.m.len, nav.d + dt * 9); moved(); } if (nav) requestAnimationFrame(tick); }
setInterval(() => { if (nav && nav.mode === 'gps') paintNav(); }, 5000);
function whereText() {
  if (!ctx) return ''; const p = nav ? (nav.pos || posAt(nav.m, nav.d)) : [0, 0]; let bs = '', bd = 1e9; D.ways.forEach(w => { if (!w.n) return; for (let i = 1; i < w.p.length; i++) { const a = ctx.pj.fwd(...w.p[i - 1]), b = ctx.pj.fwd(...w.p[i]), dx = b[0] - a[0], dy = b[1] - a[1], f = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + f * dx - p[0], a[1] + f * dy - p[1]); if (d < bd) { bd = d; bs = w.n; } } });
  const y = LAND.concat([S.from, S.to].filter(x => x && !x.me)).map(q => ({ q, d: Math.hypot(...ctx.pj.fwd(q.lat, q.lon).map((v, i) => v - p[i])) })).sort((a, b) => a.d - b.d)[0], v = { x: bs || '?', n: r0(y.d), y: nm(y.q) }; return nav && nav.mode === 'gps' && nav.pos ? t('whereGps', { ...v, a: r0(nav.acc) }) : t('whereAmI', v);
}
function help() {
  $('where').textContent = whereText(); const p = nav ? (nav.pos || posAt(nav.m, nav.d)) : [0, 0], near = f => ctx.rests.filter(f).map(r => Math.hypot(r.x - p[0], r.y - p[1])).sort((a, b) => a - b)[0];
  $('near').innerHTML = [['nSeat', r => r.type === 'bench' || r.type === 'shelter'], ['nCool', r => r.type === 'cool'], ['nMall', r => r.type === 'mall'], ['nWater', r => r.type === 'water']].map(([k, f]) => { const d = near(f); return `<li><span>${t(k)}</span><b>${d === undefined ? t('nNo') : t('mN', { n: r0(d) })}</b></li>`; }).join('');
  const tel = String(S.needs.tel || '').replace(/[^\d+]/g, ''); $('call-t').hidden = !tel; $('call-a').href = 'tel:' + tel; $('call-a').textContent = t('callT_') + ' ' + tel; $('d-help').showModal(); say($('where').textContent);
}
function share() {
  const m = nav ? nav.m : chosen(); if (!m) return; const gps = nav && nav.mode === 'gps' && nav.ll, a = nav && nav.mode === 'gps' ? nav.t0 : S.minute, b = gps ? nowMin() + m.min * (1 - nav.d / m.len) : S.minute + m.min; $('share-l').hidden = !gps; $('share-loc').checked = false; $('share-m').textContent = '';
  const fill = () => { $('share-t').value = t('shareMsg', { x: nm(S.to), a: clock(a), b: clock(b) }) + ($('share-loc').checked && gps ? ` https://www.openstreetmap.org/?mlat=${nav.ll[0].toFixed(5)}&mlon=${nav.ll[1].toFixed(5)}#map=18/${nav.ll[0].toFixed(5)}/${nav.ll[1].toFixed(5)}` : ''); links(); }, links = () => { const x = encodeURIComponent($('share-t').value); $('share-wa').href = 'https://wa.me/?text=' + x; $('share-sms').href = 'sms:?&body=' + x; }; $('share-t').oninput = links; $('share-loc').onchange = fill; fill(); $('d-share').showModal();
}

// ---------- map ----------
const ink = n => { const e = $('panel'), o = e.style.outlineColor; e.style.outlineColor = `var(--${n})`; const c = getComputedStyle(e).outlineColor; e.style.outlineColor = o; return c; };
let C = {}; const colours = () => { ['ground', 'road', 'path', 'bld', 'bldl', 'shadow', 'tree', 'green', 'shade', 'sun', 'ink', 'panel', 'dim'].forEach(k => { C[k] = ink(k); }); }, isDark = () => { const v = (ink('panel').match(/[\d.]+/g) || []).map(Number); return v.length ? (Math.max(...v.slice(0, 3)) <= 1 ? v[0] < .4 : v[0] < 90) : false; };
const ll = q => ctx.pj.inv(q[0], q[1]), geo = () => D || (tilesOK || !CROP ? null : CROP);
const HOME = () => map.setView(small() || !tilesOK ? [24.4856, 54.3560] : [24.4870, 54.3600], small() || !tilesOK ? 16.5 : 14.5, { animate: false });
function initMap() {
  if (!window.L) return; map = L.map('map', { zoomSnap: .25, zoomControl: false, minZoom: 10, maxZoom: 20, maxBounds: [[24.05, 54.0], [24.85, 55.05]], zoomAnimation: false }); L.control.zoom({ position: 'topright' }).addTo(map);
  map.attributionControl.setPrefix(''); map.attributionControl.addAttribution('Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors');
  [['road', 210], ['shade', 220], ['bld', 215], ['route', 420]].forEach(([n, z]) => { map.createPane(n).style.zIndex = z; }); L0 = { rd: {}, base: L.layerGroup().addTo(map), shade: L.layerGroup().addTo(map), route: L.layerGroup().addTo(map), me: null };
  ['road', 'shade', 'bld', 'route'].forEach(n => { L0.rd[n] = L.canvas({ pane: n, padding: .4 }); }); map.on('zoomend', widths); map.on('zoomend moveend', tidyLabels); map.on('click', e => { if (tapping) { tapMode(false); choose({ lat: e.latlng.lat, lon: e.latlng.lng, tap: 1 }); } });
  HOME(); const tl = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 20, maxNativeZoom: 19, className: 'tiles' }); tl.on('tileload', () => { if (!tilesOK) { tilesOK = true; drawBase(); if (S.screen === 'home') HOME(); } }); tl.addTo(map); drawBase();
  new ResizeObserver(() => { map.invalidateSize({ pan: false }); if (res && S.screen === 'route') fit(); }).observe($('map'));
}
const roads = []; const mpp = () => 156543.03 * Math.cos(24.485 * Math.PI / 180) / 2 ** map.getZoom(), W0 = [2.4, 2.4, 6, 11];
function widths() { const k = mpp(); roads.forEach(([l, c]) => l.setStyle({ weight: Math.max(c ? 2 : 1.4, W0[c] / k) })); }
function drawBase() {
  if (!map) return; colours(); root.classList.toggle('darkmap', isDark()); L0.base.clearLayers(); roads.length = 0; const rd = L0.rd, g = geo(); if (!g) { L0.shade.clearLayers(); return; }
  if (!tilesOK) { [...g.ways].sort((a, b) => a.c - b.c).forEach(w => { const l = L.polyline(w.p, { renderer: rd.road, pane: 'road', color: w.c < 2 ? C.path : C.road, weight: 3, lineCap: 'round', interactive: false }).addTo(L0.base); roads.push([l, w.c]); }); g.trees.forEach(p => L.circle(p, { renderer: rd.bld, pane: 'bld', radius: 2.6, stroke: false, fillColor: C.tree, fillOpacity: .75, interactive: false }).addTo(L0.base)); }
  g.buildings.forEach(b => L.polygon(b.p, { renderer: rd.bld, pane: 'bld', color: C.bldl, weight: 1, fillColor: C.bld, fillOpacity: tilesOK ? .82 : 1, interactive: false }).addTo(L0.base));
  if (!tilesOK) { const lab = (p, s, a, cls) => L.marker(p, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'lab ' + cls, iconSize: [0, 0], html: `<span style="transform:translate(-50%,-50%) rotate(${a}deg)">${esc(s)}</span>` }) }).addTo(L0.base), long = {};
    g.ways.forEach(w => { if (!w.n || w.c < 3) return; for (let i = 1; i < w.p.length; i++) { const p = w.p[i - 1], q = w.p[i], x = (q[1] - p[1]) * 101300, y = (q[0] - p[0]) * 110540, len = Math.hypot(x, y); if (len > 40 && (!long[w.n] || len > long[w.n].len)) { let a = -Math.atan2(y, x) * 180 / Math.PI; if (a > 90) a -= 180; if (a < -90) a += 180; long[w.n] = { len, a, at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] }; } } }); Object.keys(long).sort((a, b) => long[b].len - long[a].len).slice(0, 7).forEach(n => lab(long[n].at, n, long[n].a, 'st'));
    LAND.forEach(p => { if (p !== S.to && p !== S.from && (!small() || p.street)) lab(p.pin, nm(p), 0, ''); }); widths(); } drawShade();
}
function drawShade() {
  if (!map) return; L0.shade.clearLayers(); const g = geo(); if (!g) return; const d = uae(), at = S.from || LAND[0], sun = S.live ? W.sunFor(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), S.minute / 60, at.lat, at.lon) : W.sunFor(2026, S.month, 15, S.minute / 60, at.lat, at.lon); map.getPane('shade').style.opacity = isDark() ? .5 : .3; if (sun.el < 5) return;
  const pj = W.projector(at.lat, at.lon); g.buildings.forEach(b => L.polygon(W.shadowPoly({ h: b.h, p: b.p.map(q => pj.fwd(q[0], q[1])) }, sun).map(q => pj.inv(q[0], q[1])), { renderer: L0.rd.shade, pane: 'shade', stroke: false, fillColor: C.shadow, fillOpacity: 1, interactive: false }).addTo(L0.shade));
}
// route words (Sun, Shade) give way to place names and to each other; sun words are kept first
function tidyLabels() { clearTimeout(tidyLabels.t); tidyLabels.t = setTimeout(() => { const box = e => e.getBoundingClientRect(), kept = [...document.querySelectorAll('#map .pin')].map(box), l = [...document.querySelectorAll('#map .runlab')]; l.sort((a, b) => (b.dataset.k === 'kSun') - (a.dataset.k === 'kSun')).forEach(e => { const r = box(e), hit = kept.some(k => r.left < k.right + 2 && r.right > k.left - 2 && r.top < k.bottom + 2 && r.bottom > k.top - 2); e.style.visibility = hit ? 'hidden' : ''; if (!hit) kept.push(r); }); }, 60); }
const pin = (p, s) => L.marker(p.pin && !p.street ? p.pin : [p.lat, p.lon], { keyboard: false, interactive: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="pin">${esc(s)}</span>` }) });
function drawRoute() {
  if (!map) return; drawBase(); L0.route.clearLayers(); const sel = chosen(); if (!sel) return; const oth = sel === res.fastest ? res.darb : res.fastest, rr = { renderer: L0.rd.route, pane: 'route', interactive: false };
  if (oth && oth !== sel && !S.needs.one) L.polyline(oth.r.pts.map(ll), { ...rr, color: C.dim, weight: 4, dashArray: '1 9', lineCap: 'round' }).addTo(L0.route);
  haloFut(sel, rr); L.polyline(sel.r.pts.map(ll), { ...rr, color: C.panel, weight: 13, lineJoin: 'round' }).addTo(L0.route); L.polyline(sel.r.pts.map(ll), { ...rr, color: C.ink, weight: 10, lineJoin: 'round' }).addTo(L0.route);
  sel.segs.forEach((s, i) => { const nx = sel.segs[i + 1], pts = s.pts.concat(nx ? [nx.pts[0]] : [sel.r.pts[sel.r.pts.length - 1]]), a = (i ? pts : [sel.r.pts[0]].concat(pts)).map(ll), sunny = s.kind === 'sun', maybe = s.kind === 'maybe'; L.polyline(a, { ...rr, color: sunny ? '#fff3d6' : maybe ? C.panel : C.shade, weight: 7, lineCap: 'butt' }).addTo(L0.route); if (sunny || maybe) L.polyline(a, { ...rr, color: sunny ? C.sun : C.shade, weight: 7, lineCap: 'butt', dashArray: sunny ? '4 3' : '9 6' }).addTo(L0.route);
    if (S.needs.cb && s.to - s.from > 45) { const mid = s.pts[s.pts.length >> 1]; L.marker(ll(mid), { keyboard: false, interactive: false, zIndexOffset: 300, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="runlab" data-k="${sunny ? 'kSun' : maybe ? 'kMaybe' : 'kShade'}">${t(sunny ? 'kSun' : maybe ? 'kMaybe' : 'kShade')}</span>` }) }).addTo(L0.route); } });
  drawFut(sel); tidyLabels(); sel.stops.forEach(s => L.marker([s.lat, s.lon], { keyboard: false, interactive: false, icon: L.divIcon({ className: '', iconSize: [18, 18], html: '<span class="seat"></span>' }) }).addTo(L0.route)); if (S.screen !== 'go') { pin(S.from, nm(S.from)).addTo(L0.route); fit(); } pin(S.to, nm(S.to)).addTo(L0.route);
}
function fit() { const c = chosen(); if (!map || !c) return; const w = $('map').clientWidth, h = $('map').clientHeight; if (w < 60 || h < 60) return; map.fitBounds(c.r.pts.map(ll), { paddingTopLeft: [w > 700 ? 90 : 84, h > 420 ? 90 : 62], paddingBottomRight: [w > 700 ? 90 : 84, h > 420 ? 60 : 56], maxZoom: 18.75, animate: false }); }
function drawMe() { if (!map) return; if (L0.me) L0.me.remove(); L0.me = L.marker(ll(posAt(nav.m, 0)), { keyboard: false, interactive: false, zIndexOffset: 900, icon: L.divIcon({ className: '', iconSize: [24, 24], html: '<span class="me" style="display:block"></span>' + (S.fut ? `<span class="dsh"></span><span class="dr">${DRONE}</span>` : '') }) }).addTo(map); map.setView(ll(posAt(nav.m, 0)), 18.5, { animate: false }); }
function moveMe() { if (!map || !L0.me || !nav) return; const p = ll(nav.pos || posAt(nav.m, nav.d)); L0.me.setLatLng(p); map.panTo(p, { animate: false }); }

// ---------- an idea for 2056: shade drones ----------
// Nothing here flies. The sunny parts and the sun's place in the sky are the same numbers DARB uses for the route.
const BLADES = [[10, 10], [54, 10], [10, 54], [54, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" class="ro"/><g class="bl" style="transform-origin:${x}px ${y}px"><ellipse cx="${x - 4.6}" cy="${y}" rx="4.800" ry="2"/><ellipse cx="${x + 4.6}" cy="${y}" rx="4.800" ry="2"/></g><circle cx="${x}" cy="${y}" r="1.800" class="hub"/>`).join('');
const DRONE = `<svg class="dsvg" viewBox="0 0 64 64" aria-hidden="true"><path d="M10 10l44 44M54 10L10 54" class="arm"/>${BLADES}<rect x="20" y="20" width="24" height="24" rx="6" class="can"/><path d="M28 21v22M36 21v22" class="rib_"/></svg>`;
const sunNow = () => ctx ? P.sunAt(ctx, opts(), S.minute) : { el: 0, az: 0 }, DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], DIRA = ['الشمال', 'الشمال الشرقي', 'الشرق', 'الجنوب الشرقي', 'الجنوب', 'الجنوب الغربي', 'الغرب', 'الشمال الغربي'];
const sunDir = az => (S.lang ? DIRA : DIRS)[Math.round((((az % 360) + 360) % 360) / 45) % 8];
function sunny(m) { const out = []; if (!m || sunNow().el < 5) return out; m.segs.forEach(s => { if (s.kind !== 'sun' && s.kind !== 'maybe') return; const l = out[out.length - 1]; if (l && s.from - l.to < 8) l.to = s.to; else out.push({ from: s.from, to: s.to }); }); return out.filter(x => x.to - x.from >= 6); }
let futMk = [];
function drawFut(m) {   // drones wait over the sunny parts of the walk
  futMk = []; if (!S.fut || !map) return; const off = futOff(24); sunny(m).forEach(x => { const n = Math.max(1, r0((x.to - x.from) / 70)); for (let i = 0; i < n; i++) { const at = x.from + (x.to - x.from) * (i + .5) / n, k = L.marker(ll(posAt(m, at)), { keyboard: false, interactive: false, zIndexOffset: 700, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="dr on" style="--dx:${off[0]}px;--dy:${off[1]}px;--dl:${-(i * .7 + at % 3).toFixed(1)}s">${DRONE}</span>` }) }).addTo(L0.route); futMk.push({ k, from: x.from }); } });
}
const futOff = R => { const a = sunNow().az * Math.PI / 180; return [r0(Math.sin(a) * R), r0(-Math.cos(a) * R)]; };
function haloFut(m, rr) { if (!S.fut) return; sunny(m).forEach(x => { const p = []; for (let d = x.from; d < x.to; d += 4) p.push(ll(posAt(m, d))); p.push(ll(posAt(m, x.to))); L.polyline(p, { ...rr, color: C.shade, weight: 34, opacity: .3, lineCap: 'round' }).addTo(L0.route); }); }
function futScene(sun) {   // from the side: the real height of the sun at this hour, and where the drone has to be
  const el = Math.max(34, Math.min(80, sun.el)), k = 1 / Math.tan(el * Math.PI / 180), west = sun.az > 180, s = west ? -1 : 1, px = 180, gy = 186, dy = 66, dx = px + s * (142 - dy) * k, sx = Math.max(20, Math.min(340, dx + s * 50 * k)), g = o => dx + o - s * (gy - dy - 6) * k;
  return `<svg class="scene" viewBox="0 0 360 206" role="img" aria-label="${esc(t('futSc'))}"><circle cx="${sx}" cy="20" r="14" class="s-sun"/>${[-150, -100, 100, 150].map(o => `<path d="M${dx + o} ${dy - 30}l${-s * 60 * k} 60" class="s-ray"/>`).join('')}<path d="M${dx - 42} ${dy + 6}H${dx + 42}L${g(42)} ${gy}H${g(-42)}z" class="s-shade"/><path d="M8 ${gy}H352" class="s-gr"/><g class="s-mist">${[-24, -12, 0, 12, 24].map((o, i) => `<path d="M${dx + o} ${dy + 14}l${-s * 26 * k} 26" style="animation-delay:-${i * .37}s"/>`).join('')}</g><g class="s-dr"><path d="M${dx - 46} ${dy + 6}q46 -13 92 0" class="s-can"/><path d="M${dx - 30} ${dy - 10}H${dx + 30}M${dx - 30} ${dy - 10}v-6M${dx + 30} ${dy - 10}v-6M${dx} ${dy - 10}v8"/><rect x="${dx - 11}" y="${dy - 16}" width="22" height="11" rx="5" class="s-bd"/><path d="M${dx - 46} ${dy - 17}h32M${dx + 14} ${dy - 17}h32" class="s-ro"/></g><g transform="translate(${px - 31} ${gy - 66}) scale(3)" class="s-me">${HI.cane}</g></svg>`;
}
function renderFut() {
  const b = $('b-fut'), e = $('fut'), m = chosen(), on = !!S.fut; $('b-fut2').setAttribute('aria-pressed', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-expanded', on); $('b-fut-t').textContent = t(on ? 'futOff' : 'futB'); root.classList.toggle('fut', on); $('futwrap').hidden = !m; $('b-fut2').hidden = !m; if (!on || !m) { e.hidden = true; e.innerHTML = ''; return; }
  const l = sunny(m), sun = sunNow(), len = l.reduce((a, x) => a + x.to - x.from, 0), d = sunDir(sun.az); e.hidden = false;
  e.innerHTML = `<p class="tag">${t('futTag')}</p><h2>${t('futH')}</h2>${l.length ? futScene(sun) : ''}<p>${t('futP')}</p><p><b>${l.length ? t(l.length === 1 ? 'futN1' : 'futN', { n: l.length, m: r0(len), x: low1(sunText(m)) }) : t('futNone')}</b></p>${l.length ? `<p>${sun.el < 25 ? t('futLow', { d }) : t('futSun', { t: clock(S.minute), e: r0(sun.el), d, b: Math.max(1, r0(2.6 / Math.tan(sun.el * Math.PI / 180))) })}</p>` : ''}<h3>${t('futA')}</h3><ul class="real"><li><b>${t('futNow')}</b> ${t('futA1')}</li><li><b>2056:</b> ${t('futA2')}</li><li><b>2056:</b> ${t('futA3')}</li></ul><p class="hint">${t('futW')}</p>`;
}
function setFut(on, quiet) { S.fut = on; renderFut(); if (map && chosen()) { drawRoute(); if (nav) drawMe(); } if (nav) paintNav(); if (!quiet) tell(t(on ? 'futOn' : 'futGone')); }
function futWalk() {   // during the walk: one drone comes over the person in the sun, and leaves in the shade
  const e = $('g-fut'); e.hidden = !S.fut; if (!S.fut) return; const l = sunny(nav.m), d = nav.d, x = l.find(s => d >= s.from - 1 && d < s.to), n = l.find(s => s.from > d); e.textContent = t(x ? 'futOver' : n ? 'futWait' : 'futDone', { n: n ? Math.max(1, r0(n.from - d)) : 0 });
  const h = L0 && L0.me && L0.me.getElement(); if (h) { const q = h.querySelector('.dr'), o = futOff(34); if (q) { q.classList.toggle('on', !!x); q.style.setProperty('--dx', o[0] + 'px'); q.style.setProperty('--dy', o[1] + 'px'); h.querySelector('.dsh').classList.toggle('on', !!x); } } futMk.forEach(f => f.k.setOpacity(f.from <= d + 1 ? 0 : 1));
}

// ---------- choosing places ----------
let PLACES = LAND, shown = [], act = -1, remote = null;
const HINTS = 'Al Wahda Mall|Marina Mall|Qasr Al Hosn|Qasr Al Watan|Emirates Palace|Sheikh Zayed Grand Mosque|Abu Dhabi Mall|Khalidiyah Mall|Mushrif Mall|Umm Al Emarat Park|Khalifa Park|Al Maryah Island|Al Reem Island|Saadiyat Island|Yas Island|Yas Mall|Etihad Towers|Corniche|Corniche Beach|Al Zahiyah|Al Khalidiyah|Al Bateen|Al Danah|Al Manhal|Madinat Zayed|World Trade Center|The Galleria|Louvre Abu Dhabi|Cleveland Clinic|Sheikh Khalifa Medical City|Heritage Village|Zayed Port|Reem Mall|Hamdan Street|Electra Street|Zayed University|Khalifa University|Zayed Sports City|Masdar City|Al Nahyan|Al Karamah|Al Mushrif|Founders Memorial|ADNEC|Airport Road|Muroor Road';   // names Chrome's recogniser is told to expect
const AKA = { 'Zayed The First Street': 'Electra Street', 'Sheikh Rashid Bin Saeed Street': 'Airport Road', 'Sultan Bin Zayed The First Street': 'Muroor Road', "Hazza' Bin Zayed The First Street": 'Defence Road', 'Sheikha Fatima bint Mubarak Street': 'Najda Street', 'Sheikh Zayed Bin Sultan Street': 'Salam Street', 'Hamdan Bin Mohammed Street': 'Hamdan Street' };   // the everyday names
function buildPlaces() {
  const F = window.DarbFind, all = F ? F.unpack(window.DARB_PLACES) : [], land = LAND.map((p, i) => Object.assign(p, { id: 'l' + i, top: /Ansari|NMC|Lake Park|Mosque near/.test(p.n[0]) ? 0 : 1 }));
  if (!small()) PLACES = land.concat(all, (window.DARB_STREETS || '').split(';').filter(Boolean).map((s, i) => { const a = s.split('|'), k = AKA[a[0]]; return { name: a[0] + (k ? ` (${k})` : ''), alt: k ? [a[0], k] : [], lat: 24 + a[1] / 1e5, lon: 54 + a[2] / 1e5, st: 1, id: 's' + i }; }));
  else {
    const ok = p => p[0] > BOX[0] + .0004 && p[0] < BOX[2] - .0004 && p[1] > BOX[1] + .0005 && p[1] < BOX[3] - .0004, by = {}; CROP.ways.forEach(w => { if (!w.n) return; w.p.forEach(p => { if (ok(p)) (by[w.n] = by[w.n] || []).push(p); }); });
    PLACES = land.slice(0, 3).concat(all.filter(p => ok([p.lat, p.lon])), Object.keys(by).sort().map((n, i) => { const l = by[n], p = l[l.length >> 1]; return { name: n, lat: p[0], lon: p[1], st: 1, id: 's' + i }; }));
  }
  if (F) {   // our own pins win over the same place in the map data, and learn its other names
    const key = p => F.sound(F.norm(placeN(p)[0]).replace(/abu dhabi|the|[^a-z0-9]/g, '')); land.forEach(p => { if (!PLACES.includes(p)) return; const k = key(p); PLACES = PLACES.filter(q => { if (q === p || q.id[0] !== 'o' || far(p, q) > 500 || F.like(k, key(q)) < .8) return true; if (q.k === 'Q') return true; p.alt = (p.alt || []).concat(q.n, q.alt); p.k = p.k || q.k; return false; }); });
    F.build(PLACES);
  }
}
const norm = s => s.toLowerCase().replace(/[’'`.,!?()]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/centre/g, 'center').trim();
const nearMe = () => S.from || { lat: 24.4838, lon: 54.3542 }, placeN = p => p.n || [p.name];
function search(q) {   // names that contain the words first, then names that sound like them
  const w = norm(q).split(/\s+/).filter(Boolean), at = nearMe(), ok = p => S.mode !== 'to' || p !== S.from; if (!w.length) return PLACES.filter(p => p.top && ok(p)).slice(0, 8);
  const l = PLACES.filter(p => { const s = norm(placeN(p).concat(p.alt || []).join(' ')); return w.every(x => s.includes(x)); }).filter(ok).map((p, i) => { const n = norm(placeN(p)[S.lang] || placeN(p)[0]); return [p, (p.top ? 0 : 400) + (n === w.join(' ') ? -300 : n.startsWith(w[0]) ? 0 : 500) + (p.k && 'QJIX'.includes(p.k) ? 350 : 0) + Math.min(300, far(at, p) / 40) + i / 1e4]; }).sort((a, b) => a[1] - b[1]).map(a => a[0]);
  if (l.length < 4 && q.trim().length > 2 && window.DarbFind) DarbFind.find(q, { near: at, max: 5 }).forEach(x => { if (x.s >= .74 && !l.includes(x.p) && ok(x.p)) l.push(x.p); }); return l;
}
function suggest(open) {
  clearTimeout(suggest.t);   // an old "places found" message must not talk over what comes next
  const q = $('q').value.trim(); shown = open === false ? [] : remote && remote.q === q ? remote.l : search(q).slice(0, q ? 6 : 5).concat(q.length > 2 && !small() ? [{ all: q }] : []); act = -1;
  $('list').innerHTML = shown.map((p, i) => `<li role="option" id="o${i}" aria-selected="false" data-i="${i}"><span>${p.all ? esc(t('searchAll', { x: p.all })) : esc(nm(p))}</span><small>${p.all ? '' : t(p.st ? 'street' : p.far ? 'mapPlace' : p.k && WORDS['k_' + p.k] ? 'k_' + p.k : 'landmark')}</small></li>`).join(''); $('list').hidden = !shown.length; $('q').setAttribute('aria-expanded', !!shown.length); $('q').removeAttribute('aria-activedescendant');
  if (open !== false && q) { clearTimeout(suggest.t); suggest.t = setTimeout(() => { $('live').textContent = shown.length ? t('found', { n: shown.filter(p => !p.all).length }) : t('noPlace'); }, 500); }
}
async function searchAll(q, first) { msg(t('searching')); try { const j = await withTimeout(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=ae&viewbox=54.2,24.6,54.75,24.2&bounded=1&accept-language=${S.lang ? 'ar' : 'en'}&q=${encodeURIComponent(q)}`, 9000), l = j.map(x => ({ name: String(x.display_name).split(/[,،]/).slice(0, 2).join(','), lat: +x.lat, lon: +x.lon, far: 1 })); if (!l.length) return msg(t('noFound', { x: q })); msg(''); if (first) return l; remote = { q, l }; $('q').focus(); suggest(); } catch (e) { msg(t('noFound', { x: q })); } }
function mark(i) { act = (i + shown.length) % shown.length; [...$('list').children].forEach((e, k) => e.setAttribute('aria-selected', k === act)); $('q').setAttribute('aria-activedescendant', 'o' + act); $('list').children[act].scrollIntoView({ block: 'nearest' }); }
function choose(p) {
  if (p.all) return searchAll(p.all); suggest(false); msg(''); $('confirm').hidden = true; $('q').value = ''; remote = null;
  if (S.mode === 'home') { S.home = p; store.put('darb-home2', p); S.mode = 'to'; paintHome(); $('b-home').focus(); return; }
  if (S.mode === 'from') { S.from = p; S.mode = 'to'; paintHome(); if (S.to && S.to !== p) return go(); $('q').focus(); return; }
  if (p === S.from) return msg(t('samePlace')); S.to = p; if (!S.from) { S.mode = 'from'; paintHome(); $('q').focus(); tell(t('whereFrom')); return; } go();
}
function locate() { if (!navigator.geolocation) return msg(t('locNo')); msg(t('gpsWait')); navigator.geolocation.getCurrentPosition(e => { const c = e.coords, p = { lat: c.latitude, lon: c.longitude, me: 1 }; if (far(p, { lat: 24.45, lon: 54.5 }) > 60000) { S.mode = 'from'; paintHome(); $('q').focus(); return msg(t('locFar')); } S.from = p; S.mode = 'to'; paintHome(); if (S.to) return go(); msg(t('locOk', { n: r0(c.accuracy) })); }, () => { S.mode = 'from'; paintHome(); $('q').focus(); msg(t('locNo')); }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }); }
function tapMode(on) { tapping = on; body.classList.toggle('tapping', on); if (map) map.invalidateSize({ pan: false }); if (on) msg(t('tapNow')); else msg(''); }
function paintHome() { $('q-label').textContent = t(S.mode === 'to' ? 'whereTo' : S.mode === 'from' ? 'whereFrom' : 'whereHome'); $('q').placeholder = t('ph'); $('from-name').textContent = S.from ? nm(S.from) : t('notSet'); $('b-gps').hidden = small() || !navigator.geolocation; $('b-home').textContent = S.home ? t('homeGo') : t('homeSet'); $('note').textContent = t(small() ? 'noteCrop' : 'noteLive'); $('b-look').textContent = t(isDark() ? 'goLight' : 'goDark'); }

// ---------- speech in ----------
const recLang = () => { if (S.lang) return 'ar-AE'; const l = (navigator.languages || []).find(x => /^en-/i.test(x)); return l || 'en-US'; };
let hintList = null; const hints = () => S.lang ? null : hintList || (hintList = HINTS.split('|').map(h => [h, 3]));
let ear = null;
function listen(cb, id, back) {   // the Speak buttons outside voice mode
  const no = k => { msg(t(id === 'g-msg' ? 'noMic2' : 'noMic'), id); if (back) $(back).focus(); }, box = $(id || 'q-msg'), put = x => { box.hidden = false; box.textContent = x; };
  if (ear) { ear.finish(); return; } hush(); put(t('micWait'));
  ear = DarbEar.listen({ lang: recLang(), hints: hints(), said: '', onready: () => put(t('listening')), onlive: x => put('“' + x + '”'), ondone: l => { ear = null; msg('', id); cb(l); }, onfail: k => { ear = null; if (k === 'silent') { msg(t('micSilent'), id); if (back) $(back).focus(); } else no(k); } });
}
// ---------- understanding a whole sentence: DARB's own AI marks the words, then the place list finds the places ----------
const NOISE = /^((um+|uh+|er+m?|hm+|ah+|اه|امم)[\s,.]+)+/i;
function sunset() { const d = uae(), p = nearMe(); for (let m = 960; m < 1200; m += 5) if (W.sunFor(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), m / 60, p.lat, p.lon).el < 0) return m; return 1110; }
function understand(alts, want) {
  let best = null; const F = window.DarbFind, t0 = performance.now(); if (!window.DarbListen || !F) return null;
  for (const a of alts.slice(0, 3)) {
    if (best && performance.now() - t0 > 700) break;   // slow phones: the first guess is enough
    const r = DarbListen.run(a.replace(NOISE, '').replace(/\bthis place\b[\s,]*/gi, '').replace(/(هذا المكان|هالمكان)[\s,،]*/g, '')); if (!r) continue; if (r.kind && !F.nearest(r.kind, null, 1)) { delete r.kind; r.words.forEach(w => { if (w.k === 'kind') w.k = ''; }); } let v = r.sure * .1;
    if (r.to && !r.from && want === 'from' && !/\b(to|go)\b|الى|إلى/.test(a.toLowerCase())) { r.words.forEach(w => { if (w.k === 'to') w.k = 'from'; }); r.from = r.to; r.raw.from = r.raw.to; delete r.to; delete r.raw.to; }
    const near = nearMe(), pick = k => { const was = r.words.map(w => w.k), l = F.choose(F.fit(r, k, { near, max: 5 })).slice(0, 3); if (!l.length) r.words.forEach((w, i) => { if (w.k === k || was[i] === k) w.k = was[i]; }); r.raw[k] = r.words.filter(w => w.k === k).map(w => w.w).join(' '); v += l.length ? Math.min(1.2, l[0].s) : 0; return l.map(x => x.p); };
    if (r.kind && !r.to) { const i = r.words.findIndex(w => w.k === 'kind'), n = r.words[i + 1]; if (n && !n.k) { const l = F.find(r.words[i].n + ' ' + n.n, { near }); if (l[0] && l[0].s > 1) { r.words[i].k = n.k = 'to'; r.to = r.kind; r.raw.to = ''; delete r.kind; } } }   // "مول الوحدة" is a name, not any mall
    if (!r.to && !r.kind && r.words.length > 2 && (r.intent === 'route' || r.sure < .8 && ['other', 'home'].includes(r.intent))) {   // the AI missed a name that the place list knows for certain
      let hit = null; const free = i => r.words[i] && !r.words[i].k; for (let n = 4; n; n--) for (let i = 0; i + n <= r.words.length; i++) { const w = r.words.slice(i, i + n); if (!w.every((_, j) => free(i + j)) || w[0].n.length < 3 || /^(want|take|walk|going|please|from|this|that|the|where|how|can|you|need|get)$/.test(w[0].n)) continue; const l = F.find(w.map(x => x.n).join(' '), { near, max: 1 }); if (l[0] && l[0].s >= 1.12 && (!hit || l[0].s + n * .02 > hit.s)) hit = { s: l[0].s + n * .02, i, n }; }
      if (hit) { for (let j = 0; j < hit.n; j++) r.words[hit.i + j].k = 'to'; r.to = r.raw.to = r.words.slice(hit.i, hit.i + hit.n).map(w => w.w).join(' '); r.intent = 'route'; }
    }
    r.fromL = r.from ? pick('from') : []; r.toL = r.to ? pick('to') : [];
    if (!r.to && !r.from && !r.kind && want && r.intent !== 'need' && r.words.length < 7) { const l = F.choose(F.find(r.words.map(w => w.n).join(' '), { near, max: 5 })); if (l.length && l[0].s > .9) { r.intent = 'route'; r[want] = r.raw[want] = r.words.map(w => w.w).join(' '); r[want + 'L'] = l.map(x => x.p); r.words.forEach(w => { w.k = want; }); v += l[0].s; } }
    if (r.to || r.from || r.kind) { if (!['route', 'nearest', 'home'].includes(r.intent)) r.intent = r.kind && !r.to ? 'nearest' : 'route'; } r.at = r.time ? DarbListen.when(r.time, nowMin(), sunset()) : null; r.text = a;
    const rest = r.words.filter(w => !w.k).map(w => w.w).join(' '), n = window.DarbNeeds && DarbNeeds.read(rest) || {}; stairs = /(no|without|avoid|not|cant|can.?t|cannot)\b.{0,14}\b(stairs|steps)\b|بدون درج|بلا درج|اصعد الدرج|اطلع درج/i.test(rest), cue = r.intent === 'need' || /wheel|blind|\bsee\b|cane|stick|walker|crutch|deaf|\bhear\b|tired|slow|\brest|knee|dizzy|weak|pain|hurt|كرسي|كفيف|عصا|عكاز|اتعب|أتعب|ببطء|ارتاح|توجع/i.test(rest);
    r.needs = Object.keys(n).filter(k => cue && n[k] > (r.intent === 'need' ? .5 : .8) && !(k === 'cane' && stairs && !/cane|stick|walker|crutch|عصا|عكاز/i.test(rest))); r.lim = window.DarbNeeds ? DarbNeeds.numbers(rest) : {}; if (stairs) r.lim.noStairs = true;
    r.v = v; if (!best || v > best.v) best = r; if (v > 1.05 * ((r.to ? 1 : 0) + (r.from ? 1 : 0)) && (r.to || r.from)) break;
  }
  return best;
}
// the sentence with its words marked: what the AI understood, for everyone to see
function showAI(A, id) { const e = $(id); if (!A || !A.words.some(w => w.k)) { e.hidden = true; e.innerHTML = ''; return; } const g = [], as = x => { const l = A[x.k + 'L']; return l && l.length === 1 && norm(nm(l[0])) !== norm(x.x) ? ': ' + esc(nm(l[0])) : ''; }; A.words.forEach(w => { const l = g[g.length - 1]; if (l && l.k === w.k) l.x += ' ' + w.w; else g.push({ k: w.k, x: w.w }); }); e.innerHTML = '<span class="aiw">' + g.map(x => x.k ? `<mark class="k-${x.k}">${esc(x.x)}<small>${t('ai_' + x.k)}${as(x)}</small></mark>` : `<span>${esc(x.x)}</span>`).join(' ') + `</span><span class="aib">${t('aiBy')}</span>`; e.hidden = false; }
const LIMT = { sun: 'liSun', gap: 'liGap', len: 'liLen', noStairs: 'noStairs' }, needText = d => (d.needs || []).map(k => t('h_' + k)).concat(Object.keys(d.lim || {}).map(k => t(LIMT[k], { n: d.lim[k] }))).join(t('comma')), withText = d => { const x = needText(d); return x ? ' ' + t('vWith', { x }) : ''; };
function useNeeds(d) { if ((d.needs || []).length || Object.keys(d.lim || {}).length) S.before = null; (d.needs || []).forEach(k => { S.help[k] = true; for (const f in HELP[k]) delete S.own[f]; }); Object.assign(S.own, d.lim || {}); if ((d.needs || []).length || Object.keys(d.lim || {}).length) applyNeeds(); }
const tripText = d => t(d.at ? 'tripAt' : 'trip', { a: nm(d.from), b: nm(d.to), t: d.at ? clock(d.at.min) : '' });
let maybe = null;
async function heard(alts) {
  const A = understand(alts, S.mode === 'from' ? 'from' : 'to'); showAI(A, 'ai-said'); $('confirm').hidden = true; if (A && A.intent === 'home' && !A.to) return $('b-home').click();
  if (A && A.intent === 'need' && !A.to) { $('b-tell').click(); $('tell-q').value = A.text; return readTell(A.text); }
  const d = { from: A && A.fromL[0] || null, to: A && A.toL[0] || null, at: A && A.at, needs: A ? A.needs : [], lim: A ? A.lim : {} }; if (A && A.kind && !d.to) { const n = DarbFind.nearest(A.kind, d.from || nearMe(), 1); if (n && n[0]) d.to = n[0].p; }
  const lost = A && (A.to && !d.to ? A.raw.to : A.from && !d.from ? A.raw.from : ''); if (lost && !small()) { const l = await searchAll(lost, true); if (l) d[A.to && !d.to ? 'to' : 'from'] = l[0]; }
  if (!d.to && !d.from || lost && !(A.to && d.to || A.from && d.from)) { $('q').value = lost || alts[0]; suggest(); return msg(t('heard', { x: lost || alts[0] })); }
  if (S.mode !== 'to' && !(d.to && d.from)) { maybe = d.to || d.from; $('confirm-t').textContent = t('didSay', { x: nm(maybe) }); } else { d.from = d.from || S.from; maybe = d; $('confirm-t').textContent = d.to && d.from ? tripText(d) + withText(d) : d.to ? t('didSay', { x: nm(d.to) }) : t('tripFrom', { a: nm(d.from) }); }
  $('confirm').hidden = false; tell($('confirm-t').textContent); $('c-yes').focus();
}
function agree() {   // yes, that is the trip
  const d = maybe; $('confirm').hidden = true; $('ai-said').hidden = true; msg(''); if (!d) return; if (d.lat) return choose(d); if (d.from) S.from = d.from; if (d.at) S.minute = d.at.min; useNeeds(d); if (!d.to) { S.mode = 'to'; paintHome(); $('q').focus(); return; } S.mode = 'to'; if (d.to === S.from) return msg(t('samePlace')); S.to = d.to; $('q').value = ''; suggest(false); if (!S.from) { S.mode = 'from'; paintHome(); $('q').focus(); return tell(t('whereFrom')); } go();
}
function command(alts) { const s = norm(alts.join(' ')), is = r => r.test(s); if (is(/where|اين/)) msg(whereText(), 'g-msg'); else if (is(/next|التالي/)) { if (!$('g-next').disabled) $('g-next').click(); } else if (is(/repeat|again|كرر/)) $('g-rep').click(); else if (is(/help|مساعد/)) help(); else if (is(/pause|stop|توقف/)) { nav.play = false; paintNav(); tell(t('paused')); } else if (is(/play|resume|start|continue|تابع/)) { nav.play = nav.mode === 'preview'; paintNav(); } else if (is(/exit|quit|خروج/)) $('g-exit').click(); else msg(t('cmdHint'), 'g-msg'); }

// ---------- voice mode: the whole screen is one button, and everything is done by talking ----------
const vHas = (s, k) => ({
  yes: /\b(yes|yeah|yep|yup|correct|right|ok|okay|sure)\b|نعم|ايوه|صحيح|تمام/, no: /\b(no|nope|wrong|cancel)\b|(^|\s)(لا|غلط)(\s|$)/, leave: /\b(leave|exit|quit|close)\b.*\bvoice|\bvoice\b.*\boff\b|اخرج من وضع الصوت/, repeat: /\b(repeat|again|pardon|what did you say)\b|كرر|اعد/,
  help: /^(help|help me)$|what can i say|\boptions\b|^مساعد/, em: /\b(emergency|ambulance)\b|طوارئ|اسعاف/, over: /\b(start over|new place|new walk|go back|change place)\b|من جديد|مكان اخر/, here: /\b(here|my location|current location|where i am)\b|هنا|موقعي/,
  start: /\b(start|begin|go|ready|lets go)\b|ابدا|جاهز|يلا/, steps: /\b(steps?|route|directions|whole)\b|خطوات|الطريق/, later: /\b(later|cooler|another time)\b|لاحقا|ابرد/, next: /\b(next|done|continue)\b|التالي/, where: /\bwhere\b|اين/, left: /\b(how far|how long|how much|left|remaining)\b|كم/, stop: /\b(stop|end|finish)\b|توقف|انهاء/
})[k].test(norm(s));
const vText = x => { const s = x.replace(/ \/ /g, ', '); return S.lang ? s.replace(/(\d) ?°C/g, '$1 درجة') : s.replace(/(\d) min\b/g, '$1 minutes').replace(/\b1 minutes/g, '1 minute').replace(/(\d) m\b/g, '$1 metres').replace(/°C/g, ' degrees'); };
// short answers go by keywords; a longer sentence goes by what the AI made of it
const vAim = { start: 'start', steps: 'steps', next: 'next', where: 'where', left: 'left', stop: 'stop', later: 'besttime', repeat: 'repeat', help: 'help', over: 'over', leave: 'leave' };
const vAny = (alts, k) => { const A = V.ai; if (vAim[k] && A && A.sure > .6 && alts === V.alts) { if (A.intent === vAim[k]) return true; if (A.words.length > 4) return false; } return alts.some(a => vHas(a, k)); };
function vBeep(f) { try { V.ac = V.ac || new (window.AudioContext || window.webkitAudioContext)(); const o = V.ac.createOscillator(), g = V.ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.12, V.ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, V.ac.currentTime + .16); o.connect(g).connect(V.ac.destination); o.start(); o.stop(V.ac.currentTime + .17); } catch (e) { /* no sound */ } }
function vPaint(st) { V.state = st; $('vm').dataset.state = st; $('vm-state').textContent = t(st === 'talk' ? 'vTalking' : st === 'ear' ? 'vEar' : st === 'wait' ? 'micWait' : V.em ? 'vCall' : 'vTap'); }
function vQuiet() { V.n++; if (V.ear) { const r = V.ear; V.ear = null; r.cancel(); } try { speechSynthesis.cancel(); } catch (e) { /* none */ } }
const vParts = s => (s.match(/[^.!?؟]+[.!?؟]*/g) || [s]).map(x => x.trim()).filter(Boolean).flatMap(x => { const ar = /[\u0621-\u064a]/; if (S.lang || !ar.test(x)) return [[x, S.lang ? 'ar' : 'en']]; return (x.match(/[\u0600-\u06ff][\u0600-\u06ff\s]*|[^\u0600-\u06ff]+/g) || [x]).map(y => [y.trim(), ar.test(y) ? 'ar' : 'en']).filter(y => /[\w\u0621-\u064a]/.test(y[0])); });   // an Arabic name inside an English sentence gets an Arabic voice
function vSay(s, after) {   // one sentence at a time: some browsers cut long speech off
  s = vText(s); vQuiet(); V.last = s; const id = V.n, can = 'speechSynthesis' in window, parts = vParts(s); $('vm-said').textContent = s; { const g = $('vm-go'); g.classList.toggle('long', s.length > 110); g.style.touchAction = g.scrollHeight > g.clientHeight + 4 ? 'pan-y' : 'none'; } vPaint('talk'); let i = 0;
  const next = () => {
    if (id !== V.n || !V.on) return; if (i >= parts.length || V.fast || !can) { if (!can) $('live').textContent = s; const end = () => { if (id !== V.n || !V.on) return; vPaint('idle'); if (after) after(); }; return V.fast || !can || !after ? end() : setTimeout(end, window.__quick ? 0 : 280); }   // let the room go quiet before listening
    const p = parts[i++], u = utter(p[0], p[1]); let over = false, tm = 0, more = 0; const fin = () => { if (!over) { over = true; clearTimeout(tm); next(); } }, late = () => { if (speechSynthesis.speaking && more++ < 4) tm = setTimeout(late, 2500); else fin(); }; u.onend = fin; u.onerror = fin; tm = setTimeout(late, 2500 + p[0].length * 110); V.u = u; try { speechSynthesis.speak(u); } catch (e) { fin(); }
  };
  setTimeout(next, 60);
}
function vAsk(s, then, o) { V.then = then; V.asked = s; V.miss = 0; V.short = !!(o && o.short); V.want = o && o.want || ''; V.many = o && o.many || null; vSay(s, () => vListen()); }
const vLastQ = () => { const q = V.asked || ''; return q.length < 130 ? q : (q.match(/[^.!?؟]+[.!?؟]*\s*$/) || [''])[0].trim(); };   // a short question again in full, a long one only its last sentence
function vListen(byTap) {
  if (!V.on) return;
  if (!DarbEar.supported || V.noMic) { vPaint('idle'); if (!V.told) { V.told = true; const keep = V.last; return vSay(t('vNoMic') + ' ' + keep, () => $('vm-q').focus()); } return $('vm-q').focus(); }
  vQuiet(); const id = V.n, mine = f => x => { if (id === V.n && V.on) f(x); }; $('vm-you').textContent = ''; vPaint('wait');
  V.ear = DarbEar.listen({ lang: recLang(), hints: hints(), said: V.last, short: V.short,
    onready: mine(() => { vPaint('ear'); vBeep(880); if (canBuzz) buzz('left'); }), onlive: mine(x => { $('vm-you').textContent = '“' + x + '”'; }), onlevel: v => { if (id === V.n) { $('vm-go').classList.add('lv'); $('vm-go').style.setProperty('--lv', v.toFixed(2)); } },
    ondone: mine(l => { V.ear = null; vBeep(520); vHeard(l); }),
    onfail: mine(k => { V.ear = null; if (k === 'network') return vSay(t('vNet')); if (k === 'none' || k === 'denied' && byTap) { V.noMic = true; return vListen(); } vMissed(); }) });
}
function vMissed() { V.miss = (V.miss || 0) + 1; if (V.miss === 1 && !nav) vSay(t('vMissed') + ' ' + vLastQ(), () => vListen()); else if (V.miss === 2 && !nav) vSay(t('vWait')); else vPaint('idle'); }   // asked once more, then it waits for a tap
function vTapped() {
  if (V.em) { V.em = 0; vQuiet(); vPaint('idle'); location.href = 'tel:998'; return; } if (V.first) { V.first = false; return vWhere(true); }
  if (V.state === 'ear' || V.state === 'wait') { if (V.ear) V.ear.finish(); return; } vListen(true);
}
function vHeard(alts) {
  V.alts = alts; V.miss = 0; $('vm-you').textContent = t('vYou', { x: alts[0] }); if (V.em) { V.em = 0; V.ai = null; return vSay(t('vEmOff')); }
  const quick = vOnly(alts) || V.many && vNum(alts) >= 0 && alts[0].split(/\s+/).length < 4, A = V.ai = quick ? null : understand(alts, V.want); if (!quick) showAI(A, 'vm-ai');
  const trip = A && (A.to || A.from || A.kind || A.intent === 'home' && A.sure > .6);
  if (alts.some(a => vHas(a, 'em')) && !(A && A.toL && A.toL.length)) return vEmergency();
  if (trip) return vTrip(A);
  if (vAny(alts, 'leave')) return vClose(); if (vAny(alts, 'repeat')) return nav ? vSay(speakLeg(Math.max(0, nav.i))) : vAsk(V.asked || V.last, V.then, V);
  if (vAny(alts, 'over')) return vWhere(); if (vAny(alts, 'help')) return nav ? vSay(t('vWalkHelp')) : vAsk(t('vHelp') + ' ' + vLastQ(), V.then, V);
  if (A && A.intent === 'heat' && A.sure > .6) return vHeat(); if (A && (A.intent === 'need' && A.sure > .5 || Object.keys(A.lim).length) && !quick) return vNeeds(A);
  if (V.then) V.then(alts); else vWhere();
}
function vEmergency() { const id = V.em = Date.now(); vSay(t('vEmerg'), () => { vPaint('idle'); setTimeout(() => { if (V.em === id && V.on) { V.em = 0; vSay(t('vEmOff')); } }, 10000); }); }
const vNum = alts => { const s = norm(alts.join(' ')); return /\b(1|one|won|first)\b|واحد|الاول/.test(s) ? 0 : /\b(2|two|too|second)\b|اثن|الثاني/.test(s) ? 1 : /\b(3|three|third)\b|ثلاث|الثالث/.test(s) ? 2 : -1; };
const vOnly = alts => alts.every(a => /^((yes|yeah|yep|yup|ok|okay|sure|correct|right|no|nope|start|steps|ready|later|next|here|repeat|again|help|stop|um+|uh+|نعم|لا|ابدا|جاهز|هنا|التالي|كرر|مساعده|لاحقا|خطوات|توقف|ايوه|تمام|صح)( |$))+(please|thanks)?$/.test(norm(a)));   // an answer to a question, not a place
const vCanGps = () => !!navigator.geolocation && !small(), vPlaceQ = () => vAsk(t('vPlace') + ' ' + vLastQ(), V.then, V);
// one place out of what was heard: sure -> it, not sure -> ask which, unknown -> search the online map, then say so
function vWhich(l, x, want) {
  return new Promise(done => { (async () => {
    if (!l.length && !small()) { vPaint('talk'); $('vm-said').textContent = t('searching'); l = (await searchAll(x, true) || []).slice(0, 3); msg(''); if (!V.on) return; } if (!l.length) { V.lost = (V.lost || 0) + 1; return vAsk(t(V.lost > 1 ? 'vNone2' : 'vNone', { x }), a => vOnly(a) ? vPlaceQ() : vAsk(t('vNone', { x: a[0] }), V.then, V), { want }); }
    V.lost = 0; if (l.length === 1) return done(l[0]);
    const q = t('vMany', { n: l.length, x: l.map((p, i) => t('vN' + (i + 1)) + ': ' + nm(p)).join('. ') }), then = a => { const i = vNum(a); if (l[i]) return done(l[i]); if (vAny(a, 'no')) return vAsk(t(want === 'from' ? 'vFromNo' : 'vWhere'), vPlaceQ, { want }); vAsk(q, then, { want, many: l, short: 1 }); }; vAsk(q, then, { want, many: l, short: 1 });
  })(); });
}
// a trip in one sentence, or a correction to the one being planned
async function vTrip(A) {
  const d = V.d = V.d || {}; if (A.at) d.at = A.at; if (A.needs.length) d.needs = A.needs; if (Object.keys(A.lim).length) d.lim = A.lim;
  if (A.from) { d.from = await vWhich(A.fromL, A.raw.from, 'from'); } if (A.intent === 'home' && !A.to) { if (!S.home) return vAsk(t('vNoHome'), vPlaceQ, { want: 'to' }); d.to = S.home; d.kind = null; }
  if (A.kind && !A.to) { d.kind = A.kind; d.to = null; } if (A.to) { d.kind = null; d.to = await vWhich(A.toL, A.raw.to, 'to'); } vPlan();
}
function vPlan() {   // ask only for what is missing, then check everything with one question
  const d = V.d; if (!d.to && !d.kind) return vAsk((d.from ? t('vFromOk', { x: nm(d.from) }) + ' ' : '') + t('vWhere'), vPlaceQ, { want: 'to' }); if (!d.from) d.from = S.from || null; if (!d.from) return vFrom();
  if (d.kind) { const n = DarbFind.nearest(d.kind, d.from, 4), hit = n && n.map(x => x.p).find(p => p !== d.from && far(p, d.from) > 25); if (!hit) { const k = d.kind; d.kind = null; return vAsk(t('vNoKind', { x: k }), vPlaceQ, { want: 'to' }); } d.to = hit; }
  if (d.from === d.to) { d.from = null; S.from = null; return vAsk(t('vSame') + ' ' + t('vFromNo'), vPlaceQ, { want: 'from' }); }
  const m = far(d.from, d.to); if (m > 4000) return vFar(d, m);
  const q = tripText(d) + (d.at && d.at.d && S.live ? ' ' + t('vToday') : '') + withText(d) + ' ' + t('vOk'), then = a => vAny(a, 'no') ? vAsk(t('vFix'), vPlaceQ) : vAny(a, 'yes') || vAny(a, 'start') ? vGo() : vAny(a, 'here') && vCanGps() ? vHere() : vAsk(q, then, { short: 1 }); vAsk(q, then, { short: 1 });
}
function vFar(d, m) {   // too far to walk: offer the nearest bus stop instead of a dead end
  const n = (DarbFind.nearest('bus stop', d.from, 1) || [])[0], q = t('vTooFar', { x: nm(d.to), n: r0(m / 1000) }); if (!n || n.d > 2500 || n.p === d.from) { d.to = null; return vAsk(q + ' ' + t('vWhere'), vPlaceQ, { want: 'to' }); }
  vAsk(q + ' ' + t('vBus', { x: nm(n.p), n: m10(n.d) }), a => { if (vAny(a, 'yes')) { d.to = n.p; return vGo(); } d.to = null; vAsk(t('vWhere'), vPlaceQ, { want: 'to' }); }, { short: 1 });
}
function vWhere(first) { V.hook = null; V.d = {}; showAI(null, 'vm-ai'); V.lost = 0; if (S.screen !== 'home') show('home'); vAsk((first === true ? t('vHello') + ' ' + t('vSayLike') + ' ' : '') + t('vWhere'), a => vOnly(a) ? vPlaceQ() : vAsk(t('vNone', { x: a[0] }), V.then, V), { want: 'to' }); }
function vFrom() { vAsk(t('vGoing', { x: V.d.kind && !V.d.to ? t('vNearest', { x: V.d.kind }) : nm(V.d.to) }) + ' ' + t(vCanGps() ? 'vFrom' : 'vFromNo'), a => vAny(a, 'here') && vCanGps() ? vHere() : vOnly(a) ? vPlaceQ() : vAsk(t('vNone', { x: a[0] }), V.then, V), { want: 'from' }); }
function vHere() {
  vSay(t('gpsWait')); const lost = k => { V.d.from = S.from = null; vSay(t(k), () => vFrom()); };
  navigator.geolocation.getCurrentPosition(e => { if (!V.on) return; const p = { lat: e.coords.latitude, lon: e.coords.longitude, me: 1 }; if (far(p, { lat: 24.45, lon: 54.5 }) > 60000) return lost('locFar'); V.d.from = p; vPlan(); }, () => { if (V.on) lost('vNoGps'); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
}
async function vGo() {
  const d = V.d || {}; V.hook = null; if (d.from) S.from = d.from; if (d.to) S.to = d.to; if (d.at) S.minute = d.at.min; useNeeds(d);
  V.d = { from: S.from, to: S.to, at: d.at }; S.mode = 'to'; vSay(t('loading')); V.then = () => vSay(t('vStill')); const job = V.job = (V.job || 0) + 1, slow = setTimeout(() => { if (V.on && job === V.job && !ctx) vSay(t('vStill')); }, 6000); await go(); clearTimeout(slow); if (V.on && job === V.job) vResult();
}
async function vHeat() { const back = V.then, o = { want: V.want, short: V.short, many: V.many }; vPaint('talk'); if (!(S.wx && S.wx.day === uae().getUTCDate())) await weather(nearMe()).catch(() => { S.wx = null; }); if (!V.on) return; const was = S.live; S.live = true; const e = env(nowMin()); S.live = was; const s = e ? t('vHot', { a: r0(e.temp), b: r0(e.hi) }) : t('vNoWx'); if (nav || !back) return vSay(s); const q = vLastQ(); V.then = back; vSay(s + ' ' + q, () => { Object.assign(V, o); vListen(); }); }
function vNeeds(A) {   // something about the person: checked with them before anything changes
  const back = () => nav ? vSay(t('needsSaved')) : S.screen === 'route' && res ? vResult() : V.d && (V.d.to || V.d.kind) ? vPlan() : vWhere(), x = needText(A); if (!x) return vAsk(t('vNoNeed') + ' ' + vLastQ(), V.then, V);
  vAsk(t('vNeedQ', { x }), a => { if (vAny(a, 'yes')) useNeeds(A); back(); }, { short: 1 });
}
function vBest() { if (!ctx) return vWhere(); vSay(t('search')); bestTime(); const id = V.n, t0 = Date.now(); (function look() { if (!V.on || id !== V.n) return; const b = $('best').querySelector('.bars'); if (!b) return Date.now() - t0 < 30000 ? setTimeout(look, 150) : vResult(); const q = $('best').querySelector('p').textContent + ' ' + t('vThen'), then = a => { if (vAny(a, 'yes')) { S.minute = bestTime.at; S.once = {}; V.d.at = { min: S.minute, d: 0 }; update(); vResult(); } else if (vAny(a, 'no')) vResult(); else V.res(a); }; vAsk(q, then, { short: 1 }); })(); }
async function vResult() {
  V.hook = null; if (!res || !ctx) return vAsk(t('vFail'), a => vAny(a, 'no') ? vWhere() : vGo());
  for (let i = 0; i < 80 && res && res.advice && res.advice[0] && res.advice[0].k === 'search'; i++) await new Promise(r => setTimeout(r, 100)); if (!V.on || !res) return; if (res.none) return vSay(t('none') + '. ' + t('noPath'), () => vWhere());
  const d = res.darb, b = [...document.querySelectorAll('#s-route [data-do]')].find(x => ['cool', 'gap', 'later'].includes(x.dataset.do) && !x.closest('#best')), offer = b ? b.textContent.trim() : '', take = () => { b.click(); vResult(); };
  if (!d) { const why = [t('none') + '.', ...reasons(res.nearest, 'over')].join(' '); return offer ? vAsk(why + ' ' + t('vOffer', { x: offer }), a => vAny(a, 'yes') ? take() : vAny(a, 'no') ? vWhere() : vResult(), { short: 1 }) : vSay(why, () => vWhere()); }
  const l = legs(d), hot = $('heat').querySelector('.heat b'), n = l.filter(x => x.mod && x.mod !== 'arrive' && x.mod !== 'straight').length;
  const bits = [t('vRes', { x: nm(S.to), a: r0(d.min), b: m10(d.len) }) + stepsN(d.len) + '.', sunText(d) + '.', t('vTurns', { n, c: d.crossings }), hot ? hot.textContent : '', ...(hasLimits() ? reasons(d, 'unknown') : []), offer ? t('vLater', { x: offer }) : '', t('vStartQ')];
  const list = () => l.map((x, i) => x.mod === 'arrive' ? x.txt + '.' : (i + 1) + ': ' + x.txt + ', ' + t('mN', { n: m10(x.end - x.at) }) + stepsN(x.end - x.at) + '.').join(' ');
  const then = a => vAny(a, 'steps') ? vAsk(list() + ' ' + t('vStartQ'), then) : vAny(a, 'later') ? offer ? take() : vBest() : vAny(a, 'no') ? vWhere() : vAny(a, 'start') || vAny(a, 'yes') ? vReady() : vAsk(t('vStartQ'), then);
  V.res = then; vAsk(bits.filter(Boolean).join(' '), then, { short: 1 });
}
function vReady() { vAsk(t('vSafe'), a => vAny(a, 'no') ? vWhere() : vAny(a, 'start') || vAny(a, 'yes') ? vWalk() : vReady(), { short: 1 }); }
function vWalk() {
  showAI(null, 'vm-ai');
  let first = true; V.hook = s => { const p = first && nav && nav.mode === 'preview' && !S.from.me; first = false; vSay(s + (p ? ' ' + t('vPractice') : nav && nav.legs[Math.max(0, nav.i)].mod === 'arrive' ? ' ' + t('vAgain') : '')); };
  V.then = a => {
    if (!nav || nav.legs[Math.max(0, nav.i)].mod === 'arrive' || vAny(a, 'stop')) return vWhere(); const left = Math.max(1, nav.m.len - nav.d);
    if (vAny(a, 'next')) return nav.mode === 'gps' ? vSay(speakLeg(Math.max(0, nav.i))) : $('g-next').click(); if (vAny(a, 'left')) return vSay(t('vLeft', { n: m10(left) }) + stepsN(left) + '. ' + t('vEta', { t: $('g-eta').textContent })); if (vAny(a, 'where')) return vSay(whereText()); vSay(t('vWalkHelp'));
  };
  if (nav) V.hook(speakLeg(Math.max(0, nav.i))); else startWalk();
}
const vRest = () => document.querySelectorAll('body > header, body > main, body > .mapbox, body > .skip');
function vOpen(wait) {
  if (V.on) return; if (!S.help.blind) { S.help.blind = true; applyNeeds(); } hush(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); V.on = true; V.em = 0; V.hook = null; V.then = null; $('live').textContent = ''; $('vm').hidden = false; vRest().forEach(e => { e.inert = true; }); $('vm-you').textContent = ''; $('vm-go').focus();
  $('vm-ai').hidden = true; V.d = V.d || {}; DarbEar.prep(recLang()); if (wait === true) { V.first = true; $('vm-said').textContent = t('vBegin'); return vPaint('idle'); } V.first = false; if (nav) vWalk(); else if (S.screen === 'route' && res) vResult(); else vWhere(true);
}
function vClose() { vQuiet(); V.on = false; V.then = V.hook = null; V.em = 0; $('vm').hidden = true; vRest().forEach(e => { e.inert = false; }); $(S.screen === 'home' ? 'h-home' : S.screen === 'route' ? 'h-route' : 'h-go').focus({ preventScroll: true }); $('live').textContent = t('vBye'); }
// gestures in voice mode, for a loud street or for someone who would rather not talk: right yes or next, left no or back, down again, up where am I, hold for emergency
const vSw = { x: 0, y: 0, on: false, skip: false, tm: 0 };
function vGest(g) {
  if (!V.on) return; if (canBuzz) buzz(g === 'left' ? 'left' : 'right'); if (V.first) { V.first = false; return vWhere(true); } if (g === 'hold') { vQuiet(); return vEmergency(); }
  if (nav && !V.em) { const i = Math.max(0, nav.i); if (nav.mode === 'preview') { nav.play = false; if (g === 'right' && nav.legs[i].mod !== 'arrive') { $('vm-you').textContent = t('gNext'); return $('g-next').click(); } if (g === 'left') { $('vm-you').textContent = t('gBack'); return stepTo(Math.max(0, i - 1)); } } if (g === 'up') { const n = Math.max(1, nav.m.len - nav.d); $('vm-you').textContent = t('gWhere'); return vSay(whereText() + ' ' + t('vLeft', { n: m10(n) }) + stepsN(n) + '.'); } $('vm-you').textContent = t('gAgain'); return vSay(speakLeg(i)); }
  vQuiet(); const w = { right: V.many ? 'gOne' : 'gYes', left: 'gNo', down: 'gAgain', up: 'gHelp' }[g]; vHeard([t(w)]); if (V.state !== 'ear') $('vm-you').textContent = t(w);
}
function vTyped(e) { e.preventDefault(); const q = $('vm-q').value.trim(); if (!q) return; $('vm-q').value = ''; vQuiet(); if (V.first || !V.then) { V.first = false; V.d = {}; V.asked = t('vWhere'); V.want = 'to'; V.then = vPlaceQ; } vHeard([q]); }

// ---------- tell DARB, and health documents ----------
function readTell(text) {
  const box = $('tell-out'); msg('', 'tell-msg'); if (!text.trim()) return; const p = DarbNeeds.read(text) || {}, n = DarbNeeds.numbers(text), ks = Object.keys(p), yes = ks.filter(k => p[k] > .5), un = ks.filter(k => p[k] > .22 && p[k] <= .5), cant = DarbNeeds.cannot(text);
  const li = (k, on, lab, sub) => `<li><label><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}><span>${esc(lab)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></label></li>`, nums = [['sun', 'liSun'], ['gap', 'liGap'], ['len', 'liLen']].filter(x => n[x[0]] !== undefined).map(x => li('n:' + x[0] + ':' + n[x[0]], true, t(x[1], { n: n[x[0]] })));
  const none = !yes.length && !un.length && !nums.length; box.innerHTML = (none ? `<p class="msg">${t('nothing')}</p>` : `<h3>${t('understood')}</h3><ul class="found">${yes.map(k => li(k, true, t('h_' + k), t('e_' + k) === 'e_' + k ? '' : t('e_' + k))).join('')}${nums.join('')}</ul>${un.length ? `<p class="hint">${t('notSure')}</p><ul class="found">${un.map(k => li(k, false, t('h_' + k))).join('')}</ul>` : ''}<button type="button" class="main" id="tell-use">${t('useThese')}</button>`) + cant.map(c => `<p class="hint">${esc(t('cantYet', { x: c[S.lang] }))}</p>`).join('');
  if (!none) $('tell-use').onclick = () => { box.querySelectorAll('input:checked').forEach(e => { const k = e.dataset.k.split(':'); if (k[0] === 'n') S.own[k[1]] = +k[2]; else { S.help[k[0]] = true; for (const f in HELP[k[0]]) delete S.own[f]; } }); $('d-tell').close(); applyNeeds(); done(); };
}
function done() { S.before = null; const w = who(), l = limitText(), s = [w ? t('planFor', { x: w }) + '.' : '', l ? t('yourLimits', { x: l }) + '.' : ''].filter(Boolean).join(' ') || t('needsSaved'); if (S.screen === 'home') { const e = $('chip-msg'); e.hidden = false; e.textContent = s; } tell(S.screen === 'route' ? s + ' ' + summary() : s); }
async function readDoc(file) {
  const out = $('doc-out'); try { const r = SafeHealth.read(await SafeHealth.fileText(file)); $('doc-file').value = ''; const map1 = f => { const s = f.set; return s.age === 'wheelchair' ? 'wheel' : s.age === 'walker' ? 'cane' : s.age === 'older' ? 'slow' : s.vision === 2 ? 'blind' : s.vision === 1 ? 'low' : s.hearing ? 'deaf' : s.calm ? 'simple' : s.sens ? 'tired' : s.restOften ? 'rest' : s.motion ? 'still' : ''; }, l = r.found.map(f => ({ k: map1(f), q: f.quote })).filter((f, i, a) => f.k && a.findIndex(x => x.k === f.k) === i);
    if (!l.length) { out.innerHTML = `<p class="msg">${t('docNone')}</p>`; return; } out.innerHTML = `<h3>${t('understood')}</h3><ul class="found">${l.map(f => `<li><label><input type="checkbox" checked data-k="${f.k}"><span>${esc(f.k === 'still' ? t('still') : t('h_' + f.k))}<small>${esc(t('docFrom', { x: f.q }))}</small></span></label></li>`).join('')}</ul><button type="button" class="main" id="doc-use">${t('useThese')}</button>`;
    $('doc-use').onclick = () => { out.querySelectorAll('input:checked').forEach(e => { const k = e.dataset.k; if (k === 'still') S.own.still = true; else S.help[k] = true; }); out.innerHTML = ''; $('d-doc').close(); if ($('d-needs').open) $('d-needs').close(); applyNeeds(); done(); $(S.screen === 'route' ? 'h-route' : 'h-home').focus({ preventScroll: true }); };
  } catch (e) { out.innerHTML = `<p class="msg">${t('docBad')}</p>`; }
}

// ---------- screens, language, needs ----------
function show(s, first) { if (s !== 'go' && nav) endWalk(); S.screen = s; body.dataset.screen = s; body.classList.toggle('going', s === 'go'); if (tapping) tapMode(false); ['home', 'route', 'go'].forEach(k => { $('s-' + k).hidden = k !== s; }); body.classList.remove('mapbig'); $('b-size').textContent = t('mapBig'); $('panel').scrollTop = 0; $('ex').hidden = true; $('b-ex').setAttribute('aria-expanded', false); if (s !== 'go') { ['when', 'best'].forEach(k => { $(k).hidden = true; }); $('b-when').setAttribute('aria-expanded', false); $('b-best').setAttribute('aria-expanded', false); } if (s !== 'go' && !first) $(s === 'home' ? 'h-home' : 'h-route').focus({ preventScroll: true }); if (s === 'home' && !first) { if (S.before) { const b = S.before; S.before = null; S.help = b.help; S.own = Object.assign(b.own, { look: S.own.look, tel: S.own.tel }); S.live = b.live; S.month = b.month; S.fut = b.fut; if (V.on) S.help.blind = true; applyNeeds(); } token++; if (stopLater) stopLater(); S.to = null; res = null; ctx = null; D = null; S.mode = 'to'; if (S.live) S.minute = nowMin(); paintHome(); } if (map) { map.invalidateSize({ pan: false }); if (s === 'route') drawRoute(); if (s === 'home' && !first) { L0.route.clearLayers(); drawBase(); HOME(); } } }
function language(l) {
  S.lang = l; store.put('darb-lang', l); root.lang = l ? 'ar' : 'en'; root.dir = l ? 'rtl' : 'ltr'; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); }); $('b-lang').textContent = l ? 'English' : 'العربية'; $('b-lang').lang = l ? 'en' : 'ar'; $('map').setAttribute('aria-label', t('mapL')); $('mapbox').setAttribute('aria-label', l ? 'الخريطة' : 'Map'); $('days').setAttribute('aria-label', l ? 'اليوم' : 'Day'); $('chips2').setAttribute('aria-label', t('helpsYou')); $('b-size').textContent = t('mapBig');
  $('s-month').innerHTML = MN.map((m, i) => `<option value="${i}">${m[l]}</option>`).join(''); $('real').innerHTML = REAL.map(x => `<li>${x[l]}</li>`).join(''); $('ex').innerHTML = [1, 2, 4, 5, 3, 6].map(i => `<li><button type="button" class="second" data-ex="${i}">${t('ex' + i)}</button></li>`).join(''); $('doc-ex').innerHTML = [['a-wheelchair', 'wheel'], ['b-older-adult', 'slow'], ['c-low-vision', 'low'], ['d-autistic-adult', 'simple']].map(x => `<button type="button" class="second" data-doc="${x[0]}">${t('h_' + x[1])}</button>`).join('');
  const m = window.DARB_NEEDS; if (m) $('ai-how').textContent = t('aiHow', { n: m.test.all.n, a: r0(100 * m.test.all.f1), b: r0(100 * m.rules.all.f1) }); const q = window.DARB_LISTEN; if (q) $('ai-how2').textContent = t('aiHow2', { n: q.score.n, a: r0(100 * q.score.places), b: r0(100 * q.score.rules), c: r0(100 * q.score.intent) }); chips(); $('chip-msg').hidden = true; paintHome(); $('vib-p').hidden = !canBuzz; $('vib-l').hidden = !canBuzz; $('vib-n').hidden = canBuzz; renderFut(); if (map) drawBase(); if (S.screen === 'route' && res) { drawRoute(); renderRoute(); } if (nav) { nav.legs = legs(nav.m); drawRoute(); drawMe(); paintNav(); }
}
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches, F = $('f-needs'), el = k => F.elements.namedItem(k), BOXES = ['noStairs', 'bench', 'mall', 'cool', 'nomap', 'voice', 'big', 'hc', 'still', 'vib', 'cb', 'flash', 'one', 'count'], NUM = ['sun', 'gap', 'len', 'stride'];
function fill(n) { el('pace').value = n.pace; NUM.concat('look', 'tel').forEach(k => { el(k).value = n[k]; }); BOXES.forEach(k => { el(k).checked = n[k]; }); ['sun', 'gap', 'len'].forEach(k => { $('e-' + k).textContent = ''; el(k).removeAttribute('aria-invalid'); }); }
function readNeeds() {   // only what differs from the chosen options is kept as the person's own setting
  const n = {}; let bad = null; n.pace = el('pace').value; n.look = el('look').value; n.tel = el('tel').value.trim(); BOXES.forEach(k => { n[k] = el(k).checked; }); NUM.forEach(k => { const v = el(k).value.trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٫]/, '.'), ok = v === '' || /^\d+(\.\d+)?$/.test(v); if (k !== 'stride') { el(k).setAttribute('aria-invalid', !ok); $('e-' + k).textContent = ok ? '' : t('bad'); if (!ok && !bad) bad = el(k); n[k] = v === '' ? '' : +v; } else n[k] = ok && +v >= 20 && +v <= 120 ? +v : 60; }); if (bad) { bad.focus(); return null; }
  const keep = S.own; S.own = {}; const d = derive(); S.own = keep; const own = {}; for (const k in n) if (n[k] !== d[k]) own[k] = n[k]; return own;
}
function openNeeds() { chips(); fill(S.needs); $('d-needs').showModal(); }
const SCREEN = ['look', 'tel', 'big', 'hc', 'cb', 'nomap', 'voice', 'still', 'vib', 'flash', 'one', 'count', 'stride'];
function example(i) {
  const w = small(), L = n => LAND.find(p => p.n[0].startsWith(n)); S.once = {}; S.live = false; S.month = 6; S.minute = 840; S.from = LAND[0]; S.to = LAND[1]; S.mode = 'to';
  // an example sets the walk and the limits; what a person chose for seeing, hearing and reading stays on
  if (!S.before) S.before = { help: { ...S.help }, own: { ...S.own }, live: S.live, month: S.month, fut: S.fut };   // the example's limits end with the example
  const own = {}, was = S.help; SCREEN.forEach(k => { if (k in S.own) own[k] = S.own[k]; }); S.help = {}; ['colour', 'low', 'deaf', 'simple', 'blind'].forEach(k => { if (was[k] && !(k === 'blind' && S.exBlind)) S.help[k] = true; }); S.own = own; S.exBlind = i === 4 && !S.help.blind;
  if (i === 1) { if (w) S.help.slow = true; else { S.from = L('Mosque'); S.to = L('Al Wahda'); } } if (i === 2) { S.help.slow = true; Object.assign(own, { sun: 3, gap: 150, len: 400 }); } if (i === 3) { S.help.slow = true; own.sun = 3; S.to = LAND[2]; } if (i === 4) S.help.blind = true; if (i === 6) { S.help.cane = S.help.tired = true; S.month = 3; S.minute = 900; S.fut = true; } if (i === 5) { S.help.wheel = true; S.month = 9; S.minute = 600; if (!w) { S.from = L('Al Wahda'); S.to = L('Mosque'); } } applyNeeds(); paintHome(); const p = go(); if (i === 4) p.then(vOpen);
}

// ---------- wiring ----------
$('q').addEventListener('input', () => { if (!$('q-msg').hidden) msg(''); remote = null; suggest(); }); $('q').addEventListener('focus', () => suggest()); $('q').addEventListener('click', () => { if ($('list').hidden) suggest(); });
$('q').addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if ($('list').hidden) suggest(); if (shown.length) mark(act + (e.key === 'ArrowDown' ? 1 : act < 0 ? 0 : -1)); } else if (e.key === 'Escape') suggest(false); });
$('q').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('q')) suggest(false); }, 180)); $('list').addEventListener('pointerdown', e => e.preventDefault()); $('list').addEventListener('click', e => { const li = e.target.closest('li'); if (li) choose(shown[+li.dataset.i]); });
$('f-to').addEventListener('submit', e => { e.preventDefault(); const q = $('q').value.trim(); if (act >= 0) return choose(shown[act]); if (!q) return msg(t('typeOne')); if (q.split(/\s+/).length > 3) { const A = understand([q], 'to'); if (A && (A.to && A.from || A.kind || A.to && A.words.some(w => !w.k))) return heard([q]); } const l = search(q); if (l.length) choose(l[0]); else if (small()) msg(t('noPlace')); else searchAll(q); });
$('b-mic').onclick = () => { suggest(false); $('confirm').hidden = true; $('ai-said').hidden = true; listen(heard, 'q-msg', 'q'); }; $('c-yes').onclick = agree; $('c-no').onclick = () => { $('confirm').hidden = true; $('b-mic').focus(); };
$('b-from').onclick = () => { S.mode = 'from'; paintHome(); $('q').focus(); }; $('b-gps').onclick = locate; $('b-home').onclick = () => { if (S.home) { S.mode = 'to'; choose(S.home); } else { S.mode = 'home'; paintHome(); $('q').focus(); } }; $('b-tap').onclick = () => tapMode(!tapping); $('b-ex').onclick = () => { const h = $('ex').hidden; $('ex').hidden = !h; $('b-ex').setAttribute('aria-expanded', h); if (h) $('ex').scrollIntoView({ block: 'nearest' }); }; $('ex').onclick = e => { const b = e.target.closest('[data-ex]'); if (b) example(+b.dataset.ex); };
['chips', 'chips2'].forEach(id => { $(id).onclick = e => { const b = e.target.closest('[data-help]'); if (!b) return; const k = b.dataset.help; setHelp(k, !S.help[k], id === 'chips2'); if (id === 'chips2') { const own = S.own; fill(S.needs); void own; tell(S.help[k] ? t('h_' + k) + '. ' + t('e_' + k) : t('off_', { x: t('h_' + k) })); } }; });
$('b-tell').onclick = () => { $('tell-out').innerHTML = ''; msg('', 'tell-msg'); $('d-tell').showModal(); $('tell-q').focus(); }; $('f-tell').onsubmit = e => { e.preventDefault(); readTell($('tell-q').value); }; $('tell-mic').onclick = () => listen(a => { $('tell-q').value = a[0]; readTell(a[0]); }, 'tell-msg', 'tell-q');
$('b-doc').onclick = $('n-doc').onclick = () => { $('doc-out').innerHTML = ''; $('d-doc').showModal(); }; $('doc-file').onchange = e => { if (e.target.files[0]) readDoc(e.target.files[0]); }; $('doc-ex').onclick = async e => { const b = e.target.closest('[data-doc]'); if (!b) return; try { const r = await fetch(`samples/sample-${b.dataset.doc}.pdf`); if (!r.ok) throw 0; readDoc(new File([await r.blob()], 'sample.pdf', { type: 'application/pdf' })); } catch (x) { $('doc-out').innerHTML = `<p class="msg">${t('docBad')}</p>`; } };
$('n-test').onclick = () => { if (!say(t('voiceSample'), true)) tell(t('noVoice')); }; $('n-off').onclick = async () => { const m = $('off-msg'); if (!index || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) { m.textContent = t('offNo'); return; } const l = index.tiles.slice(); let ok = 0; await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { while (l.length) { try { await square(l.pop()); ok++; m.textContent = t('offDo', { n: r0(100 * ok / index.tiles.length) }); } catch (e) { /* skip */ } } })); m.textContent = t(ok === index.tiles.length ? 'offOk' : 'offNo'); };
$('b-lang').onclick = () => language(S.lang ? 0 : 1); $('b-needs').onclick = openNeeds; $('b-back').onclick = () => show('home'); $('logo').onclick = e => { e.preventDefault(); show('home'); };
$('b-when').onclick = () => { const h = $('when').hidden; $('when').hidden = !h; $('b-when').setAttribute('aria-expanded', h); if (h) $('r-time').focus(); }; $('days').onclick = e => { const b = e.target.closest('[data-day]'); if (!b) return; S.live = b.dataset.day === 'today'; if (S.live) S.minute = nowMin(); else if (S.minute < 420 || S.minute > 1050) S.minute = 840; S.once = {}; $('best').hidden = true; if (S.live && !S.wx) weather(S.from).catch(() => { S.wx = null; }).then(update); else update(); }; $('b-best').onclick = () => { const h = $('best').hidden; $('best').hidden = !h; $('b-best').setAttribute('aria-expanded', h); if (h) bestTime(); };
$('r-time').oninput = e => { S.minute = +e.target.value; S.once = {}; update(); }; $('r-time').onchange = () => tell(summary()); $('s-month').onchange = e => { S.month = +e.target.value; S.once = {}; $('best').hidden = true; update(); tell(summary()); };
$('cards').onchange = e => { S.pick = e.target.value; const v = S.pick; drawRoute(); renderRoute(); const i = document.querySelector(`#cards [value=${v}]`); if (i) i.focus(); };
$('panel').addEventListener('click', e => { const w = e.target.closest('[data-warn]'); if (w) { const s = W.PROMPTS[w.dataset.warn][w.dataset.l], x = $('heat-x'); x.hidden = false; x.lang = w.dataset.l; x.dir = w.dataset.l === 'en' || w.dataset.l === 'hi' ? 'ltr' : 'rtl'; x.textContent = s; say(s, true, w.dataset.l); return; } const b = e.target.closest('[data-do]'); if (!b) return; const k = b.dataset.do, v = +b.dataset.v; if (k === 'start') return startWalk(); if (k === 'needs') return openNeeds(); if (k === 'seeit') return example(1); if (k === 'vm') return vOpen(); if (k === 'sr') { S.own.voice = false; applyNeeds(); $('chip-msg').innerHTML = '<b>' + esc(t('h_blind')) + '.</b> ' + esc(t('srOk')); $('h-home').focus(); return tell(t('srOk')); } if (k === 'back') return show('home'); if (k === 'retry') { ready = loadIndex(); return go(); } if (k === 'later') S.minute = v; if (k === 'cool') S.once.cool = true; if (k === 'gap') S.once.gap = v; if (k === 'both') S.once.both = true; S.pick = 'darb'; update(); $('h-route').focus({ preventScroll: true }); if (!b.closest('#best')) $('panel').scrollTop = 0; tell(summary()); });
$('b-cmp').onclick = compare; $('b-say').onclick = () => { if (!say(summary(), true)) tell(t('noVoice')); }; $('b-steps').onclick = () => { const h = $('steps').hidden; $('steps').hidden = !h; $('b-steps').setAttribute('aria-expanded', h); if (h) $('steps').scrollIntoView({ block: 'nearest' }); };
$('g-next').onclick = () => { const i = Math.min(nav.legs.length - 1, nav.i + 1); if (nav.legs[i].mod === 'arrive') nav.play = false; stepTo(i); }; $('g-play').onclick = () => { if (nav.d >= nav.m.len - 1) { nav.d = 0; nav.i = -1; } nav.play = !nav.play; paintNav(); }; $('g-rep').onclick = () => { const s = speakLeg(Math.max(0, nav.i)); tell(s); if (!S.needs.voice) say(s, true); }; $('g-voice').onclick = () => { S.own.voice = S.needs.voice = !S.needs.voice; paintNav(); if (S.needs.voice) say(speakLeg(Math.max(0, nav.i))); else hush(); }; $('g-help').onclick = help; $('g-exit').onclick = () => show('route'); $('g-mic').onclick = () => listen(command, 'g-msg'); $('g-gps').onclick = () => { msg('', 'g-msg'); if (nav.mode === 'gps') previewMode(); else useGps(); }; $('g-share').onclick = share; $('share-copy').onclick = () => navigator.clipboard.writeText($('share-t').value).then(() => { $('share-m').textContent = t('copied'); }, () => { $('share-t').select(); $('share-m').textContent = t('copyNo'); });
$('vm-go').onclick = () => { if (vSw.skip) { vSw.skip = false; return; } vTapped(); };
$('vm-go').addEventListener('pointerdown', e => { Object.assign(vSw, { x: e.clientX, y: e.clientY, on: true, skip: false }); clearTimeout(vSw.tm); vSw.tm = setTimeout(() => { if (vSw.on) { vSw.on = false; vSw.skip = true; vGest('hold'); } }, 1300); });
$('vm-go').addEventListener('pointermove', e => { if (vSw.on && Math.hypot(e.clientX - vSw.x, e.clientY - vSw.y) > 14) clearTimeout(vSw.tm); });
['pointerup', 'pointercancel', 'pointerleave'].forEach(k => $('vm-go').addEventListener(k, e => { clearTimeout(vSw.tm); if (!vSw.on) return; vSw.on = false; const x = e.clientX - vSw.x, y = e.clientY - vSw.y; if (k === 'pointercancel' || Math.max(Math.abs(x), Math.abs(y)) < 50) return; vSw.skip = true; setTimeout(() => { vSw.skip = false; }, 400); vGest(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up')); }));
$('vm-go').addEventListener('contextmenu', e => e.preventDefault()); $('vm').addEventListener('keydown', e => { const g = { ArrowRight: 'right', ArrowLeft: 'left', ArrowDown: 'down', ArrowUp: 'up' }[e.key]; if (g && e.target.id !== 'vm-q') { e.preventDefault(); vGest(g); } });   // the arrow keys do the same on a laptop
 $('vm-x').onclick = vClose; $('b-voice').onclick = $('b-talk').onclick = () => vOpen(); $('vm-f').onsubmit = vTyped; $('vm').addEventListener('keydown', e => { if (e.key === 'Escape') vClose(); });
document.addEventListener('keydown', e => { if (e.code === 'Space' && !V.on && !document.activeElement.closest('button,a,input,select,textarea,summary,label,[role=option]') && S.screen === 'home' && !document.querySelector('dialog[open]')) { e.preventDefault(); vOpen(); } });   // space on the first screen starts voice mode
$('b-size').onclick = () => { const b = body.classList.toggle('mapbig'); $('b-size').textContent = t(b ? 'mapSmall' : 'mapBig'); $('b-size').setAttribute('aria-pressed', b); }; $('b-real').onclick = () => $('d-real').showModal(); $('b-fut').onclick = $('b-fut2').onclick = () => setFut(!S.fut); $('b-look').onclick = () => { S.own.look = isDark() ? 'light' : 'dark'; store.put('darb-look', S.own.look); applyNeeds(); paintHome(); tell(t(isDark() ? 'nowDark' : 'nowLight')); }; $('skip-map').onclick = e => { e.preventDefault(); if (!S.help.blind) { S.own.nomap = true; applyNeeds(); } $(S.screen === 'home' ? 'q' : S.screen === 'route' ? 'h-route' : 'h-go').focus(); };
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
F.addEventListener('submit', e => { e.preventDefault(); const n = readNeeds(); if (!n) return; S.own = n; S.once = {}; $('d-needs').close(); applyNeeds(); done(); });
$('n-fatima').onclick = () => { S.help.slow = true; Object.assign(S.own, { sun: 3, gap: 150, len: 400 }); applyNeeds(); fill(S.needs); tell(t('ex2')); }; $('n-clear').onclick = () => { S.help = {}; S.own = {}; applyNeeds(); fill(S.needs); tell(t('needsSaved')); }; $('v-l').onclick = () => buzz('left'); $('v-r').onclick = () => buzz('right');
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { if (map) drawBase(); }); new MutationObserver(() => { if (map) { drawBase(); if (S.screen !== 'home') drawRoute(); } }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-look'] });

// ---------- go ----------
CROP = P.decode(window.DARB_CROP); { const p = store.get('darb-needs', true), h = store.get('darb-home2'); if (p) { S.help = p.help || {}; S.own = p.own || {}; } S.own.look = store.get('darb-look') || ''; if (!S.own.look) { try { const l = localStorage.getItem('darb-theme'); if (l === 'dark' || l === 'light') S.own.look = l; } catch (e) { /* none */ } } S.own.tel = telSaved = savedTel(); if (h && h.lat) S.home = h.n ? LAND.find(x => x.lat === h.lat) || h : h; else { const o = store.get('darb-home'); if (o && isFinite(o.lat) && isFinite(o.lon)) S.home = { name: String(o.name || t('pinned')), lat: +o.lat, lon: +o.lon }; } }
S.minute = nowMin(); S.live = true; S.needs = derive(); try { initMap(); } catch (e) { map = null; console.error(e); } { const l = store.get('darb-lang'); language(l === null ? (/^ar/i.test(navigator.language || '') ? 1 : 0) : l ? 1 : 0); }   // the phone's own language, until the person picks one
 applyNeeds(); show('home', true);
ready = loadIndex().then(() => { buildPlaces(); if (small()) { S.from = LAND[0]; } paintHome(); if (map && S.screen === 'home') { drawBase(); HOME(); } const m = /^#try-(\d)$/.exec(location.hash); if (m) example([2, 5, 4, 1, 3][+m[1]] || 2); else if (/^#month-(1[0-2]|[1-9])$/.test(location.hash)) { S.live = false; S.month = +location.hash.slice(7) - 1; S.minute = 900; } else if (location.hash === '#needs') openNeeds(); else if (location.hash === '#tell') $('b-tell').click(); else if (location.hash === '#voice') vOpen(true); else { const h = /^#help-(\w+)$/.exec(location.hash); if (h && HELP[h[1]] && !S.help[h[1]]) setHelp(h[1], true); } });
if ('serviceWorker' in navigator && /^http/.test(location.protocol) && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => { /* not allowed here */ });
window.DARB = { S, P, V, understand, places: () => PLACES, get res() { return res; }, get nav() { return nav; }, get ctx() { return ctx; }, get src() { return src; }, get ready() { return ready; } };
}
