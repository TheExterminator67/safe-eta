/* Finds a place from what was heard, even when speech recognition spells an Arabic name its own way ("kasser al hosen", "marine a mall").
   Compares whole names by sound, then word by word, where rare words count more than common ones. Works on this device with the saved list (places.js). */
(function (root) {
  'use strict';
  var BIG = { M: .05, H: .045, U: .04, T: .05, A: .05, W: .035, B: .03, G: .025, N: .04, O: .015, D: .015, S: .01, Y: .01, L: .005, V: .005, Q: -.03, I: -.01, J: -.04, K: 0, R: 0, C: 0, X: -.02, F: 0, P: 0, Z: 0 };
  var SOFT = /^(the|al|el|as|ar|ad|an|at|az|ash|of|and|abu|dhabi|street|st|road|rd|branch|uae|building|tower|shop|restaurant|cafe|llc|bin|bint|ibn|ال|في|ابوظبي|ابو|ظبي|شارع|بن|بنت|فرع|مبني|برج|مطعم)$/;
  function norm(s) { return s.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[’'`‘]/g, '').replace(/&/g, ' and ').replace(/\bcentre\b/g, 'center').replace(/\btheatre\b/g, 'theater').replace(/\b(masjid|mosk)\b/g, 'mosque').replace(/\bsheik\b|\bshaikh\b|\bshaykh\b/g, 'sheikh').replace(/\bu a e\b/g, 'uae').replace(/\babu ?(dabi|thabi|dhabby|dubby)\b/g, 'abu dhabi').replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').replace(/(^| )(و?)ال(?=[\u0621-\u064a]{2})/g, '$1').trim(); }
  // Arabic words for kinds of place, so an Arabic sentence can still find a place that the map names only in English
  var WORD = { 'مول': 'mall', 'جامعه': 'university', 'حديقه': 'park', 'مستشفي': 'hospital', 'مسجد': 'mosque', 'جامع': 'mosque', 'جزيره': 'island', 'مركز': 'center', 'فندق': 'hotel', 'مطار': 'airport', 'محطه': 'station', 'قصر': 'qasr', 'شاطي': 'beach', 'متحف': 'museum', 'صيدليه': 'pharmacy', 'سوق': 'souk', 'مدرسه': 'school', 'بنك': 'bank', 'مدينه': 'city', 'قريه': 'village', 'عياده': 'clinic', 'برج': 'tower', 'ابراج': 'towers', 'شارع': 'street', 'مطعم': 'restaurant', 'عالم': 'world', 'باص': 'bus', 'باصات': 'bus' };
  // one letter per sound
  var AR = { 'ا': 'a', 'ء': '', 'ئ': 'i', 'ؤ': 'u', 'ب': 'b', 'ت': 't', 'ث': 's', 'ج': 'j', 'ح': 'h', 'خ': 'k', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'x', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'g', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'u', 'ي': 'i' };
  function sound(w) {
    if (/[\u0621-\u064a]/.test(w)) { return w.replace(/[\u0621-\u064a]/g, function (c) { return AR[c] === undefined ? '' : AR[c]; }).replace(/(.)\1+/g, '$1'); }
    return w.replace(/ph/g, 'f').replace(/sh/g, 'x').replace(/ch/g, 'x').replace(/kh|ck|q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/gh/g, 'g').replace(/th/g, 's').replace(/dh/g, 'z').replace(/ee|ea|ie|ey/g, 'i').replace(/oo|ou|ow/g, 'u').replace(/y/g, 'i').replace(/w/g, 'u').replace(/(.)\1+/g, '$1');
  }
  var VOW = { a: 1, e: 1, i: 1, o: 1, u: 1 }, NEAR = {}; 'kg kq gj sz td bp fv zd mn lr sx xj zt ts qg'.split(' ').forEach(function (p) { NEAR[p] = NEAR[p[1] + p[0]] = p === 'lr' || p === 'mn' ? .6 : .35; });
  function drop(c) { return VOW[c] ? .3 : c === 'h' ? .35 : 1; }
  function swap(a, b) { return a === b ? 0 : VOW[a] && VOW[b] ? .22 : NEAR[a + b] || (VOW[a] || VOW[b] ? 1.1 : 1); }
  function weight(s) { for (var i = 0, w = 0; i < s.length; i++) { w += drop(s[i]); } return w; }
  function like(a, b) {   // 1 = sounds the same, 0 = nothing alike
    if (a === b) { return a ? 1 : 0; } var n = a.length, m = b.length, i, j, p = [0], q, o = null; if (!n || !m) { return 0; } for (j = 1; j <= m; j++) { p[j] = p[j - 1] + drop(b[j - 1]); }
    for (i = 1; i <= n; i++) { q = [p[0] + drop(a[i - 1])]; for (j = 1; j <= m; j++) { q[j] = Math.min(p[j] + drop(a[i - 1]), q[j - 1] + drop(b[j - 1]), p[j - 1] + swap(a[i - 1], b[j - 1])); if (o && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) { q[j] = Math.min(q[j], o[j - 2] + .4); } } o = p; p = q; } return Math.max(0, 1 - p[m] / Math.max(weight(a), weight(b), 1.2));
  }
  var IX = [], DF = {}, N = 1, UW = [], UI = {}, CACHE = {}, CN = 0;
  var GR = { g: 'k', q: 'k', j: 'k', z: 's', x: 's', t: 's', d: 's', p: 'b', v: 'f', n: 'm', l: 'r', h: '' };
  function bits(s) { for (var i = 0, b = 0, c; i < s.length; i++) { c = s[i]; if (VOW[c]) { continue; } if (GR[c] !== undefined) { c = GR[c]; } if (c) { b |= 1 << (c.charCodeAt(0) - 97 & 31); } } return b; }   // which groups of sounds a word has, to skip hopeless comparisons quickly
  function pop(x) { var n = 0; while (x) { x &= x - 1; n++; } return n; }
  function idf(w) { return SOFT.test(w) ? .25 : Math.min(3, Math.max(.6, Math.log(N / (1 + (DF[w] || 0))) / 2.6)); }
  function build(places) {
    IX = []; DF = {}; places.forEach(function (p) {
      var seen = {}; (p.n || [p.name]).concat(p.alt || []).forEach(function (nm, i) { if (!nm) { return; } var c = norm(nm); if (!c || seen[c]) { return; } seen[c] = 1; var t = c.split(' '); IX.push({ p: p, c: c, t: t, s: sound(c.replace(/ /g, '')), alt: i > 1 ? 1 : 0 }); t.forEach(function (w) { DF[w] = (DF[w] || 0) + 1; }); });
    }); N = IX.length; IX.forEach(function (e) { e.w = e.t.map(idf); e.sum = e.w.reduce(function (a, b) { return a + b; }, 0); e.k = e.t.map(sound); e.b = bits(e.s); }); UW = []; UI = {}; CACHE = {}; CN = 0; IX.forEach(function (e) { e.u = e.k.map(function (k) { if (UI[k] === undefined) { UI[k] = UW.length; UW.push([k, bits(k), k.length]); } return UI[k]; }); });
  }
  // how much one heard word sounds like every word in the list; kept, because people repeat themselves
  function row(k) {
    if (CACHE[k]) { return CACHE[k]; } if (CN++ > 60) { CACHE = {}; CN = 0; } var r = new Float32Array(UW.length), b = bits(k), nb = pop(b); for (var i = 0; i < UW.length; i++) { var u = UW[i], c = pop(b & u[1]); if (Math.abs(u[2] - k.length) > 4 || c < .5 * Math.max(nb, pop(u[1])) - .01 && k.length > 2 && c < Math.max(nb, pop(u[1])) - 1) { continue; } r[i] = like(k, u[0]); } return (CACHE[k] = r);
  }
  function score(q, qs, qt, rows, qw, sumq, e, qb, own) {
    if (e.c === q) { return 1.2; } var got = 0, cov = 0, i, j, best, at, v, used = 0, lost = 0;
    for (i = 0; i < qt.length; i++) { best = 0; at = -1; for (j = 0; j < e.t.length; j++) { if (used >> j & 1) { continue; } v = qt[i] === e.t[j] ? 1 : rows[i][e.u[j]] * .96; if (v > best) { best = v; at = j; } } if (best >= .62) { used |= 1 << at; got += qw[i] * best; cov += e.w[at] * best; } else if (own[i]) { lost++; } }
    var words = .74 * got / sumq + .26 * cov / e.sum, whole = 0; if (pop(qb & e.b) >= .5 * pop(qb | e.b) && Math.abs(qs.length - e.s.length) <= .45 * Math.max(qs.length, e.s.length)) { whole = like(qs, e.s); }
    if (lost && whole < .84) { words = Math.min(words, .74); }   // "Dalma Mall" is not just any mall
    return Math.max(whole * .98, words * .97) + (whole > .8 && words > .8 ? .02 : 0);
  }
  /* find('marina mall', { near:{lat,lon}, kind:'M', max:3 }) -> [{ p, s }] best first; same-named branches are merged into the nearest one */
  function find(text, o) {
    o = o || {}; var q = norm(text); if (!q) { return []; } var l = one(q, o), tr = q.split(' ').map(function (w) { return WORD[w] || w; }).join(' '); if (tr !== q) { l = l.concat(one(tr, o)); }
    l.sort(function (a, b) { return b.s - a.s; }); return l.slice(0, 16).filter(function (a, i, z) { return !z.slice(0, i).some(function (b) { return a.p === b.p || dist(a.p, b.p) < 260 && twin(a.p, b.p); }); }).slice(0, o.max || 3);   // the same place under two names, metres apart: keep the better one
  }
  function twin(a, b) { var f = function (p) { return sound(norm(nameOf(p)).replace(/ |abudhabi/g, '')); }; return like(f(a), f(b)) > .8; }
  function rank(p) { return p.top ? 1 : BIG[p.k] || 0; }
  function one(q, o) {
    var qt = q.split(' '), qk = qt.map(sound), qw = qt.map(function (w) { return SOFT.test(w) ? .25 : DF[w] ? idf(w) : 1.6; }), sumq = qw.reduce(function (a, b) { return a + b; }, 0), qs = sound(q.replace(/ /g, '')), qb = bits(qs), rows = qk.map(row), own = qt.map(function (w) { return !SOFT.test(w) && !CLASS.test(w); }), by = {}, road = /(^| )(street|road|st|rd|شارع|طريق)( |$)/.test(q), out = [];
    IX.forEach(function (e) {
      if (o.kind && e.p.k !== o.kind) { return; } var s = score(q, qs, qt, rows, qw, sumq, e, qb, own); if (s < .6) { return; } s += (BIG[e.p.k] || 0) + (e.p.top ? .15 : 0) + (road && e.p.st ? .1 : 0);
      var d = o.near ? dist(o.near, e.p) : 0; if (o.near) { s -= Math.min(.03, d / 1e6); } var k = norm(nameOf(e.p)), x = by[k];
      if (!x) { by[k] = { p: e.p, s: s, d: d, all: [e.p] }; } else { if (x.all.indexOf(e.p) < 0) { x.all.push(e.p); } if (rank(e.p) > rank(x.p) || rank(e.p) === rank(x.p) && o.near && d < x.d) { x.p = e.p; x.d = d; } x.s = Math.max(x.s, s); }   // branches of one shop: the nearest
    }); for (var k in by) { by[k].c = by[k].all.filter(function (p) { return p.k === by[k].p.k; }).length; out.push(by[k]); } return out;
  }
  /* The network marks which words are the name. If the saved list knows a better fit with one word more or less, that wins. r comes from DarbListen.run */
  var CLASS = /^(street|st|road|rd|avenue|mall|park|garden|hospital|clinic|mosque|hotel|towers?|island|university|college|school|beach|city|center|centre|station|terminal|palace|museum|market|souk|souq|supermarket|hypermarket|pharmacy|restaurant|cafe|cinemas?|marina|port|village|club|resort|bridge|library|stadium|house|bank|gate|plaza|square)$/;
  function empty(t) { return t.split(' ').every(function (w) { return SOFT.test(w) || CLASS.test(w) || WORD[norm(w)]; }); }   // "mall" alone is not a name
  function fit(r, key, o) {
    var W = r.words, i = -1, j = -1, best = null; W.forEach(function (w, n) { if (w.k === key) { if (i < 0) { i = n; } j = n; } }); if (i < 0) { return []; }
    var free = function (n) { return n >= 0 && n < W.length && (!W[n].k || W[n].k === 'kind'); }, text = function (a, b) { return W.slice(a, b + 1).map(function (w) { return w.n; }).join(' '); };
    if (free(j + 1) && CLASS.test(W[j + 1].n)) { j++; } if (free(i - 1) && WORD[norm(W[i - 1].n)] && /[\u0621-\u064a]/.test(W[i].n)) { i--; }   // "Hamdan" + "street", "مول" + "الوحدة"
    var tries = [[i, j, 0]], first = 0; if (free(j + 1)) { tries.push([i, j + 1, .03]); if (free(j + 2)) { tries.push([i, j + 2, .05]); } } if (free(i - 1)) { tries.push([i - 1, j, .05]); } if (j > i) { tries.push([i, j - 1, .1], [i + 1, j, .1]); if (j > i + 1) { tries.push([i, j - 2, .2], [i + 2, j, .2]); } }
    for (var n = 0; n < tries.length; n++) { var x = tries[n], q = text(x[0], x[1]); if (n && empty(q)) { continue; } var l = find(q, o), s = l.length ? l[0].s - x[2] : 0; if (!n) { first = s; } if (s > (best ? best.s : 0)) { best = { s: s, l: l, x: x }; } if (first >= 1.1 || n >= 2 && first >= .95) { break; } }
    if (!best) { return []; } W.forEach(function (w, n) { if (w.k === key) { w.k = ''; } if (n >= best.x[0] && n <= best.x[1]) { w.k = key; } }); if (!W.some(function (w) { return w.k === 'kind'; })) { delete r.kind; } return best.x[2] >= .1 && best.l.length ? best.l.map(function (z) { return { p: z.p, s: z.s - best.x[2], d: z.d, c: z.c, all: z.all }; }) : best.l;
  }
  function nameOf(p) { return (p.n ? p.n[0] || p.n[1] : p.name) || ''; }
  function dist(a, b) { return Math.hypot((a.lat - b.lat) * 110540, (a.lon - b.lon) * 101300); }
  // which answers are worth offering: one when it is clear, up to three when it is not, none when nothing sounds right
  var MIN = .79;
  function choose(l) { if (!l.length || l[0].s < MIN) { return []; } var top = l[0].s, gap = top >= 1.1 ? .08 : top > .95 ? .05 : .07; return l.filter(function (x) { return x.s >= top - gap && x.s >= MIN; }); }
  // "pharmacy", "place to pray", "مسجد" -> the kinds of place on the map, and words that must or may be in the name
  var KINDS = [
    [/mosque|masjid|pray|مسجد|جامع|مصلي/, 'W', null, /church|cathedral|temple|كنيس/], [/pharmac|chemist|medicine|صيدلي/, 'P'], [/hospital|emergency room|مستشفي/, 'H'], [/clinic|doctor|dentist|عياد|طبيب|دكتور/, 'L'], [/atm|cash|صراف|bank|بنك/, 'K', /bank|atm|adcb|adib|hsbc|nbd|\bfab\b|citi|بنك|مصرف|صراف/],
    [/toilet|bathroom|washroom|restroom|wc|حمام|دوره مياه/, 'Z'], [/supermarket|grocer|baqala|سوبر|بقال/, 'C', /market|grocer|baqala|carrefour|lulu|spinneys|waitrose|hyper|mart|co ?op|adcoop|choithram|بقال|سوبر|ماركت/], [/\bshop\b|store|متجر|محل/, 'C'], [/park(?!ing)|garden|حديق/, 'G'], [/parking|موقف سيار|مواقف/, 'J'], [/mall|shopping|مول/, 'M'],
    [/cafe|coffee|مقهي|كوفي|قهو/, 'R', /cafe|coffee|starbucks|costa|tim hortons|caribou|caffe|espresso|مقهي|كوفي|قهو/], [/restaurant|eat|food|lunch|dinner|مطعم|اكل/, 'R'], [/bus|باص|حافل/, 'QT'], [/petrol|gas|fuel|بنزين|وقود/, 'F'], [/police|شرط/, 'V', /police|شرط/], [/post office|بريد/, 'V', /post|بريد/], [/hotel|فندق/, 'O'], [/school|مدرس/, 'S'], [/universit|college|جامع/, 'U'], [/beach|شاطي/, 'B', /beach|corniche|شاطي|كورنيش/], [/gym|sport|رياض/, 'Y'], [/museum|متحف/, 'A', /museum|louvre|qasr|متحف|قصر/], [/cinema|movie|سينما/, 'A', /cinema|vox|سينما/], [/bench|seat|sit|rest|مقعد|جلوس|راحه/, 'G']];
  function nearest(kind, near, n) {
    var q = norm(kind), k = KINDS.filter(function (x) { return x[0].test(q); })[0]; if (!k) { return null; } var seen = {}, l = []; IX.forEach(function (e) { if (seen[e.p.id]) { return; } seen[e.p.id] = 1; if (k[1].indexOf(e.p.k) < 0) { return; } var all = norm((e.p.n || [e.p.name]).join(' ')); if (k[2] && !k[2].test(all) || k[3] && k[3].test(all)) { return; } l.push({ p: e.p, d: near ? dist(near, e.p) : 0 }); }); return l.sort(function (a, b) { return a.d - b.d; }).slice(0, n || 1);
  }
  // everyday names for well-known places, added only to places that are on the map
  var NICK = {};
  ("Sheikh Zayed Grand Mosque|grand mosque~sheikh zayed mosque~big mosque~white mosque~zayed mosque~مسجد الشيخ زايد~جامع الشيخ زايد الكبير~المسجد الكبير\nAbu Dhabi Mall|مول ابوظبي~ابوظبي مول\nYas Mall|ياس مول~مول ياس\nFerrari World|عالم فراري~فيراري\nYas Waterworld Abu Dhabi|waterworld~yas water park~ياس ووتر وورلد\nWarner Bros World Abu Dhabi|warner brothers world~warner brothers~warner bros\nSeaWorld Abu Dhabi|sea world~سي وورلد\nZayed International Airport|abu dhabi airport~the airport~airport~abu dhabi international airport~المطار~مطار ابوظبي\nEmirates Palace|the palace hotel~قصر الامارات\nQasr Al Watan|presidential palace~the presidential palace~watan palace~قصر الوطن\nLouvre Abu Dhabi|louvre~louvre museum~the louvre~متحف اللوفر~اللوفر~لوفر ابوظبي\nUmm Al Emarat Park|mushrif park~mother of the nation park~حديقه ام الامارات\nKhalifa Park|حديقه خليفه\nAl Zahiyah|tourist club~tourist club area~tca~الزاهيه~النادي السياحي\nAl Khalidiyah|khalidiya~khalidiyah~الخالديه\nKhalidiyah Mall|khalidiya mall~الخالديه مول\nMushrif Mall|المشرف مول\nAbu Dhabi Main Bus Terminal|main bus station~bus station~central bus station~abu dhabi bus station~محطه الباصات~محطه الباصات الرئيسيه\nCleveland Clinic Abu Dhabi|cleveland clinic~cleveland hospital~كليفلاند كلينك~كليفلاند\nSheikh Khalifa Medical City|skmc~khalifa hospital~مدينه الشيخ خليفه الطبيه\nReem Island Mall|reem mall~الريم مول\nThe Galleria|galleria~galleria mall~الغاليريا~جاليريا\nAl Reem Island|reem island~reem~جزيره الريم\nSaadiyat Island|saadiyat~جزيره السعديات~السعديات\nYas Island|جزيره ياس\nCorniche Beach|the beach~شاطئ الكورنيش\nAbu Dhabi Corniche|corniche~the corniche~الكورنيش~كورنيش ابوظبي\nHeritage Village|القريه التراثيه~قريه التراث\nFounders Memorial|the founders memorial~صرح زايد المؤسس\nEtihad Towers|ابراج الاتحاد\nAbu Dhabi National Exhibition Center (ADNEC)|adnec~exhibition center~national exhibition center~ادنيك~مركز المعارض\nZayed Sports City|sports city~مدينه زايد الرياضيه\nMohamed bin Zayed University of Artificial Intelligence|mbzuai~m b z u a i~ai university~the ai university~university of artificial intelligence~جامعه محمد بن زايد للذكاء الاصطناعي~جامعه الذكاء الاصطناعي\nMasdar City|masdar~مدينه مصدر\nNew York University Abu Dhabi|nyu~nyu abu dhabi~nyuad\nZayed University - Abu Dhabi Campus|zayed university~جامعه زايد\nSorbonne University Abu Dhabi|sorbonne~paris sorbonne\nJubail Mangrove Park|mangrove park~mangroves~the mangroves~حديقه القرم\nZayed National Museum|national museum~متحف زايد الوطني\nAbrahamic Family House|بيت العائله الابراهيميه\nteamLab Phenomena Abu Dhabi|teamlab~team lab\nNatural History Museum Abu Dhabi|natural history museum\nAbu Dhabi Cultural Foundation|cultural foundation~المجمع الثقافي\nThe National Aquarium Abu Dhabi|national aquarium~the aquarium~aquarium\nCinemacity Al Qana|al qana~القناه\nZayed Port|mina zayed~the port~mina~ميناء زايد\nfish market mina|mina fish market~the fish market~سوق السمك\nAl Wahda Mall|wahda mall~al wahda~مول الوحده~الوحده مول\nMarina Mall|مارينا مول~مول المارينا~المارينا\nWorld Trade Center / The Mall|world trade center~world trade center mall~the souk~wtc~wtc mall~central market\nMadinat Zayed Shopping Centre|madinat zayed~gold souk~the gold souk~gold center~مدينه زايد~سوق الذهب\nQasr Al Hosn|al hosn~al hosn fort~the white fort~white fort~hosn palace~قصر الحصن\nCapital Gate|leaning tower\nYas Marina Circuit|formula one track~f1 track~formula 1 track~حلبه ياس").split('\n').forEach(function (l) { var a = l.split('|'); NICK[a[0]] = a[1].split('~'); });
  // the saved list, unpacked
  function unpack(s) {
    return (s || '').split('\n').filter(Boolean).map(function (l, i) { var a = l.split('|'), alt = a[2] ? a[2].split('~').filter(function (x) { return x && !/[\u0400-\u04ff\u3040-\u9fff\uac00-\ud7af]/.test(x); }) : [], en = a[0], ar = en === 'Abu Dhabi Cultural Foundation' ? 'المجمع الثقافي' : a[1], big = NICK[en] && !/[QI]/.test(a[3].replace(en === 'Etihad Towers' || /Cultural/.test(en) ? 'I' : '', '')); if (big) { alt = alt.concat(NICK[en]); } return { n: [en || ar, ar || en], alt: alt, k: a[3], top: big ? 1 : 0, lat: 24 + a[4] / 1e5, lon: 54 + a[5] / 1e5, id: 'o' + i }; });
  }
  var api = { build: build, find: find, fit: fit, choose: choose, nearest: nearest, unpack: unpack, norm: norm, sound: sound, like: like, dist: dist, get size() { return IX.length; } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } root.DarbFind = api;
})(typeof window !== 'undefined' ? window : globalThis);
