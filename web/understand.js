/* DARB's own AI for whole sentences: a small neural network that runs on this device. It labels every word (destination, start, time, kind of place)
   and works out what the person wants. Trained by ml/understand/train.py; the weights are in listen-model.js. Nothing is sent anywhere. */
(function (root) {
  'use strict';
  var M = null, P = null;
  function load() {
    if (P) { return true; } M = root.DARB_LISTEN; if (!M) { return false; } P = {};
    Object.keys(M.w).forEach(function (k) { var a = M.w[k], s = atob(a[2]), n = s.length, f = new Float32Array(n), i; for (i = 0; i < n; i++) { f[i] = (s.charCodeAt(i) << 24 >> 24) * a[1]; } P[k] = f; }); return true;
  }
  function one(w) { return w.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[’'`]/g, ''); }
  var DIG = /[٠-٩]/g;
  // the words as the network sees them, each with the word as it was said
  function words(text) {
    var out = []; text.replace(DIG, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/\b([ap])\.?\s?m\b\.?/gi, ' $1m').replace(/&/g, ' and ').split(/\s+/).forEach(function (raw) {
      var c = one(raw).replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').trim(); if (!c) { return; } var l = c.split(' '); l.forEach(function (x, i) { out.push({ w: x, raw: l.length > 1 ? x : raw.replace(/^[\s,.!?؟،"“”]+|[\s,.!?؟،"“”]+$/g, '') || x }); });
    }); return out;
  }
  function hash(s) { var x = 2166136261, i; for (i = 0; i < s.length; i++) { x = Math.imul(x ^ s.charCodeAt(i), 16777619) >>> 0; } return (x ^ (x >>> 15)) >>> 0; }
  function feats(w) { var p = '<' + w + '>', f = ['w:' + w], n, i; for (n = 2; n <= 4; n++) { for (i = 0; i + n <= p.length; i++) { f.push(p.slice(i, i + n)); } } if (/^\d+$/.test(w)) { f.push('#num', '#n' + w.length); } f = f.slice(0, M.mf - 1); f.push(/^[\u0621-\u064a]/.test(w) ? '#ar' : '#la'); return f.map(function (x) { return hash(x) % M.dim; }); }
  function conv(x, n, inC, outC, W, B, dil, pad) {   // 5 words wide
    var y = new Float32Array(n * outC), t, o, i, k, s, u; for (t = 0; t < n; t++) { for (o = 0; o < outC; o++) { s = B[o]; for (k = 0; k < 5; k++) { u = t - pad + k * dil; if (u < 0 || u >= n) { continue; } for (i = 0; i < inC; i++) { s += W[(o * inC + i) * 5 + k] * x[u * inC + i]; } } y[t * outC + o] = s > 0 ? s : 0; } } return y;
  }
  function run(text) {
    if (!load()) { return null; } var ws = (typeof text === 'string' ? words(text) : text).slice(0, 32), n = ws.length, E = M.E, H = M.H, T = M.tags, I = M.ints, i, j, k, x, a, b, c; if (!n) { return null; }
    x = new Float32Array(n * E); ws.forEach(function (w, t) { var f = feats(w.w), q = 1 / Math.sqrt(f.length); f.forEach(function (h) { for (var e = 0; e < E; e++) { x[t * E + e] += P['e.weight'][h * E + e] * q; } }); });
    a = conv(x, n, E, H, P['c1.weight'], P['c1.bias'], 1, 2); b = conv(a, n, H, H, P['c2.weight'], P['c2.bias'], 1, 2); for (i = 0; i < b.length; i++) { b[i] += a[i]; } c = conv(b, n, H, H, P['c3.weight'], P['c3.bias'], 2, 4); for (i = 0; i < c.length; i++) { c[i] += b[i]; }
    var lt = [], K = T.length, row, s; for (j = 0; j < n; j++) { row = []; for (k = 0; k < K; k++) { s = P['t.bias'][k]; for (i = 0; i < H; i++) { s += P['t.weight'][k * (H + E) + i] * c[j * H + i]; } for (i = 0; i < E; i++) { s += P['t.weight'][k * (H + E) + H + i] * x[j * E + i]; } row.push(s); } lt.push(row); }
    // the best legal sequence of labels: "inside a name" can only follow the same name
    var D = lt[0].map(function (v, k2) { return T[k2][0] === 'I' ? v - 1e3 : v; }), bk = []; for (j = 1; j < n; j++) { var nd = [], bp = []; for (k = 0; k < K; k++) { var best = -1e9, at = 0; for (i = 0; i < K; i++) { var z = D[i] + (T[k][0] === 'I' && T[i].slice(2) !== T[k].slice(2) ? -1e3 : 0); if (z > best) { best = z; at = i; } } nd.push(best + lt[j][k]); bp.push(at); } D = nd; bk.push(bp); }
    var p = D.indexOf(Math.max.apply(null, D)), tag = [p]; for (j = bk.length - 1; j >= 0; j--) { p = bk[j][p]; tag.unshift(p); }
    var pool = new Float32Array(H * 2), mx; for (i = 0; i < H; i++) { mx = -1e9; s = 0; for (j = 0; j < n; j++) { mx = Math.max(mx, c[j * H + i]); s += c[j * H + i]; } pool[i] = mx; pool[H + i] = s / n; }
    var il = I.map(function (_, k3) { var v = P['i.bias'][k3]; for (var q = 0; q < H * 2; q++) { v += P['i.weight'][k3 * H * 2 + q] * pool[q]; } return v; }), top = Math.max.apply(null, il), sum = il.reduce(function (r, v) { return r + Math.exp(v - top); }, 0), hi = il.indexOf(top);
    var out = { intent: I[hi], sure: 1 / sum, words: [], raw: {} }, cur = null; ws.forEach(function (w, t) { var g = T[tag[t]], kind = g === 'O' ? '' : g.slice(2), key = { TO: 'to', FROM: 'from', TIME: 'time', KIND: 'kind' }[kind] || ''; if (g[0] === 'B') { cur = key; if (out[key]) { key = ''; cur = null; } else { out[key] = w.w; out.raw[key] = w.raw; } } else if (g[0] === 'I') { if (cur === key) { out[key] += ' ' + w.w; out.raw[key] += ' ' + w.raw; } else { key = ''; } } else { cur = null; } out.words.push({ w: w.raw, n: w.w, k: key }); });
    return out;
  }
  // "at 5 pm", "after sunset", "in half an hour" -> minutes after midnight today. d is 1 for tomorrow.
  var NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'الواحده': 1, 'الثانيه': 2, 'الثالثه': 3, 'الرابعه': 4, 'الخامسه': 5, 'السادسه': 6, 'السابعه': 7, 'الثامنه': 8, 'التاسعه': 9, 'العاشره': 10, 'واحده': 1, 'ثنتين': 2, 'ثلاث': 3, 'ثلاثه': 3, 'اربع': 4, 'اربعه': 4, 'خمس': 5, 'خمسه': 5, 'ست': 6, 'سته': 6, 'سبع': 7, 'سبعه': 7, 'ثمان': 8, 'ثمانيه': 8, 'تسع': 9, 'تسعه': 9, 'عشر': 10, 'عشره': 10 };
  function when(s, now, sunset) {
    if (!s) { return null; } sunset = sunset || 1080; var w = words(s).map(function (x) { return x.w in NUM ? String(NUM[x.w]) : x.w; }), t = ' ' + w.join(' ') + ' ', d = / tomorrow | بكرا | غدا /.test(t) ? 1 : 0, m, h, mm, has = function (r) { return r.test(t); };
    if (has(/ now | right away | الان | الحين /)) { return { min: now, d: 0, now: true }; }
    if ((m = / in (?:about )?(a|an|half an|\d+) (minutes?|mins?|hours?) /.exec(t)) || (m = / in (half) an (hour) /.exec(t))) { h = m[1] === 'half an' || m[1] === 'half' ? .5 : /^an?$/.test(m[1]) ? 1 : +m[1]; return { min: now + Math.round(h * (/^h/.test(m[2]) ? 60 : 1)), d: 0 }; }
    if (has(/ بعد نص? ساعه /) || has(/ بعد نصف ساعه /)) { return { min: now + 30, d: 0 }; } if (has(/ بعد ساعه /)) { return { min: now + 60, d: 0 }; }
    if (has(/ (after|before) (sunset|maghrib) | بعد المغرب | بعد الغروب /)) { return { min: sunset + (/ before /.test(t) ? -30 : 15), d: d }; } if (has(/ بعد العصر /)) { return { min: 960, d: d }; }
    if ((m = / half past (\d{1,2}) /.exec(t))) { h = +m[1]; mm = 30; } else if ((m = / (\d{1,2}) (00|15|30|45|\d\d) /.exec(t)) || (m = / (\d{1,2}) /.exec(t))) { h = +m[1]; mm = +(m[2] || 0); }
    if (h !== undefined && h <= 23 && mm < 60) { if (has(/ (pm|evening|afternoon|tonight|night|مساء|المسا|المساء|العصر|الليله|ليلا) /)) { if (h < 12) { h += 12; } } else if (has(/ (am|morning|صباحا|الصبح|الصباح) /)) { if (h === 12) { h = 0; } } else if (h < 12 && !d && h * 60 + mm < now) { h += 12; } else if (h < 6) { h += 12; } return { min: h * 60 + mm, d: d }; }
    if (has(/ morning | الصبح | صباحا /)) { return { min: 480, d: d, about: 1 }; } if (has(/ noon | الظهر /)) { return { min: 720, d: d, about: 1 }; } if (has(/ afternoon /)) { return { min: 900, d: d, about: 1 }; } if (has(/ (evening|tonight) | المسا | المساء | مساء | الليله /)) { return { min: Math.max(sunset + 30, 1110), d: d, about: 1 }; }
    if (has(/ later | لاحقا /)) { return { min: now + 60, d: 0, about: 1 }; } return d ? { min: 480, d: 1, about: 1 } : null;
  }
  var api = { run: run, words: words, when: when, get model() { return root.DARB_LISTEN; } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } root.DarbListen = api;
})(typeof window !== 'undefined' ? window : globalThis);
