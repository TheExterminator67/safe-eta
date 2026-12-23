/* Reads a person's own sentence and suggests needs. The model (needs-model.js) is logistic regression over word and letter pieces, trained by ml/train.py.
   It only suggests: the person ticks or unticks every need before anything changes. Numbers for limits are read by simple rules. Nothing leaves the device. */
(function (root) {
  'use strict';
  var M = null, W = null;
  function load() { if (W) { return true; } M = root.DARB_NEEDS; if (!M) { return false; } var s = atob(M.w), n = s.length, i; W = new Int8Array(n); for (i = 0; i < n; i++) { W[i] = s.charCodeAt(i) << 24 >> 24; } return true; }
  function norm(s) { return s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/’/g, "'").replace(/[^a-z0-9\u0621-\u064a' ]+/g, ' ').replace(/'/g, '').split(/\s+/).filter(Boolean).join(' '); }
  function hash(s) { var x = 2166136261, i; for (i = 0; i < s.length; i++) { x = Math.imul(x ^ s.charCodeAt(i), 16777619) >>> 0; } return ((x ^ (x >>> 15)) >>> 0) % M.dim; }
  function feats(s) {
    var w = norm(s).split(' ').filter(Boolean), f = {}, i, n, j;
    for (i = 0; i < w.length; i++) { f[hash('w:' + w[i])] = 1; if (i + 1 < w.length) { f[hash('b:' + w[i] + ' ' + w[i + 1])] = 1; } if (i + 2 < w.length) { f[hash('t:' + w[i] + ' ' + w[i + 1] + ' ' + w[i + 2])] = 1; }
      var p = '<' + w[i] + '>'; for (n = 3; n <= 5; n++) { for (j = 0; j + n <= p.length; j++) { f[hash('c:' + p.slice(j, j + n))] = 1; } } }
    return Object.keys(f).map(Number);
  }
  // { wheel: 0.97, ... } : how sure the model is about each need
  function read(text) {   // the whole message and each sentence of it: the surest reading of each need counts
    if (!load()) { return null; } var out = one(text), parts = text.split(/[.!?؟\n]+/).filter(function (p) { return p.trim().length > 5; });
    if (parts.length > 1) { parts.forEach(function (p) { var r = one(p); for (var k in r) { out[k] = Math.max(out[k], r[k]); } }); } return out;
  }
  function one(text) {
    var f = feats(text), out = {}, k = f.length ? M.scale / Math.sqrt(f.length) : 0;
    M.labels.forEach(function (l, i) { var z = M.bias[i], o = i * M.dim, s = 0; f.forEach(function (j) { s += W[o + j]; }); out[l] = 1 / (1 + Math.exp(-(z + s * k))); }); return out;
  }
  // "3 minutes of sun", "rest every 150 m", "no more than 400 metres"
  function numbers(text) {
    var t = text.toLowerCase().replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }), o = {}, m;
    var MT = '(?:m|metres?|meters?|متر|م)(?![a-z])', MN = '(?:min(?:ute)?s?|دقائق|دقيقه|دقيقة|د)(?![a-z])';
    if ((m = new RegExp('(\\d+(?:\\.\\d+)?)\\s*' + MN + '[^.\\d]{0,24}(?:sun|شمس)').exec(t) || new RegExp('(?:sun|شمس)[^.\\d]{0,24}?(\\d+(?:\\.\\d+)?)\\s*' + MN).exec(t))) { o.sun = +m[1]; }
    if ((m = new RegExp('(?:rest|sit|bench|break|stop|راحه|راحة|ارتاح|أرتاح|اجلس|أجلس|مقعد)[^.\\d]{0,28}?(\\d{2,4})\\s*' + MT).exec(t) || new RegExp('(\\d{2,4})\\s*' + MT + '[^.\\d]{0,28}(?:rest|sit|bench|break|before i stop|راحه|راحة|ارتاح|أرتاح|اجلس|أجلس)').exec(t))) { o.gap = +m[1]; }
    if ((m = new RegExp('(?:no more than|at most|up to|maximum|max|total|longest|لا يزيد عن|بحد اقصي|بحد أقصى|اقصي|أقصى)[^.\\d]{0,20}(\\d{2,4})\\s*' + MT).exec(t) || new RegExp('(\\d{2,4})\\s*' + MT + '\\s*(?:in total|total|altogether|at most|max|اجمالا|إجمالا)').exec(t)) && +m[1] !== o.gap) { o.len = +m[1]; }
    return o;
  }
  // things people ask for that DARB cannot plan yet: said plainly, not ignored
  var CANT = [[/\b(toilets?|restrooms?|bathrooms?)\b|حمام/, ['toilets on the way', 'دورات المياه']], [/\b(lifts?|elevators?)\b|مصعد/, ['lifts', 'المصاعد']], [/\bparking\b|مواقف/, ['accessible parking', 'مواقف مهيأة']], [/\b(uneven|bumpy|smooth|sand|gravel)\b/, ['smooth ground', 'أرض مستوية']], [/\b(lighting|well[- ]lit|dark)\b|اضاءه|إضاءة/, ['well-lit streets', 'شوارع مضاءة']]];
  function cannot(text) { var t = text.toLowerCase(); return CANT.filter(function (c) { return c[0].test(t); }).map(function (c) { return c[1]; }); }
  var api = { read: read, numbers: numbers, cannot: cannot, norm: norm };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } root.DarbNeeds = api;
})(typeof window !== 'undefined' ? window : globalThis);
