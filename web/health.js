/* Safe ETA: reads a health document on this device and suggests walking needs.
   Nothing is uploaded or stored. Rule-based: each suggestion shows the words it was based on, and the person confirms it. */
(function () {
  'use strict';
  var NEG = /\b(no|not|denies|denied|without|negative for|nil|none)\b[^.;\n]{0,25}$/i;

  // Each rule: what to look for, what it suggests, and a plain label.
  var RULES = [
    // how the person gets around (first match by priority wins)
    { re: /\bwhite cane\b|\bguide dog\b|\bno light perception\b|\btotal(ly)? blind|\bregistered blind\b|\blegally blind\b|\bblindness\b/i, set: { vision: 2 }, label: 'Blind or severe sight loss: spoken step-by-step directions' },
    { re: /\blow vision\b|\bvisual(ly)? impair|\bpartially sighted\b|\bmacular degeneration\b|\bglaucoma\b|\bretinitis\b|\bvisual acuity 6\/(18|24|36|60)\b/i, set: { vision: 1 }, label: 'Low vision: large text, high contrast, read aloud' },
    { re: /\bwheel ?chair\b|\bparaplegi|\btetraplegi|\bquadriplegi|\bspina bifida\b/i, set: { age: 'wheelchair' }, label: 'Uses a wheelchair: step-free routes only' },
    { re: /\bspinal cord injur/i, set: { age: 'wheelchair', sens: 2 }, label: 'Spinal cord injury: step-free routes; the body cools itself less well, so heat counts a lot' },
    { re: /\b(rollator|zimmer frame|walking frame|walking stick|walking aid|crutch(es)?|walker)\b|(?<!white )\bcane\b/i, set: { age: 'walker' }, label: 'Uses a cane or walker: avoid steps, rest often' },
    { re: /\bhip (replacement|fracture)\b|\bknee replacement\b|\bparkinson|\bhistory of falls\b|\bfalls? risk\b|\bgait (instability|impairment|disturbance)\b/i, set: { age: 'walker' }, label: 'Unsteady walking: avoid steps and kerbs, rest often' },
    // heat
    { re: /\bmultiple sclerosis\b|\bheat intolerance\b|\banhidrosis\b|\bimpaired sweating\b|\bheart failure\b|\bheat sensitiv/i, set: { sens: 2 }, label: 'Heat affects you a lot' },
    { re: /\b(furosemide|hydrochlorothiazide|diuretic|bisoprolol|metoprolol|atenolol|beta[- ]?blocker|oxybutynin|anticholinergic|lithium|antipsychotic)\b|\bCOPD\b|\bchronic kidney disease\b|\bdiabetes\b|\bhypertension\b/i, set: { sens: 1 }, label: 'Heat affects you more than most (condition or medicine)' },
    // rest
    { re: /\bwalks? (up to|less than|no more than|about) \d{2,4} ?(m|metres|meters)\b|\blimited walking (distance|tolerance)\b|\bshortness of breath\b|\bdyspno?ea\b|\bfatigue\b|\bangina\b|\bheart failure\b|\bCOPD\b/i, set: { restOften: true }, label: 'Needs to rest often: rest places closer together' },
    // hearing
    { re: /\bdeaf\b|\bhard of hearing\b|\bhearing (loss|impairment)\b|\bhearing aids?\b|\bcochlear\b|\bsign language\b/i, set: { hearing: true }, label: 'Deaf or hard of hearing: visual and vibration alerts, no sound needed' },
    // calm, simple routes
    { re: /\bautis|\bASD\b|\bADHD\b|\bintellectual disabilit|\blearning disabilit|\bdown syndrome\b|\bdementia\b|\balzheimer|\bcognitive impairment\b|\bsensory (processing|sensitivit)/i, set: { calm: true }, label: 'Simple, calm route: fewer turns, plain words, one step at a time' },
    // motion
    { re: /\bepilep|\bseizures?\b|\bphotosensitiv|\bvestibular\b|\bvertigo\b|\bmigraine/i, set: { motion: true }, label: 'Reduce motion: no animation on screen' }
  ];

  function snippet(text, i, len) {
    var a = Math.max(0, text.lastIndexOf('\n', i) + 1, i - 50), b = text.indexOf('\n', i + len); if (b < 0 || b > i + len + 50) { b = Math.min(text.length, i + len + 50); }
    return (a > 0 ? '\u2026' : '') + text.slice(a, b).replace(/\s+/g, ' ').trim() + (b < text.length ? '\u2026' : '');
  }

  function read(text) {
    text = String(text || '');
    var out = [], seen = {}, merged = {};
    RULES.forEach(function (r) {
      var re = new RegExp(r.re.source, 'gi'), m;
      while ((m = re.exec(text))) {
        var before = text.slice(Math.max(0, m.index - 40), m.index);
        if (NEG.test(before)) { continue; }
        var key = r.label; if (seen[key]) { break; } seen[key] = 1;
        out.push({ set: r.set, label: r.label, quote: snippet(text, m.index, m[0].length) });
        break;
      }
    });
    // age 65+ means a slower pace, unless a mobility aid was already found
    var ag = /\b(age|aged)\s*[:\-]?\s*(\d{2,3})\b|\b(\d{2,3})[- ]?(year|yr)s?[- ]old\b/i.exec(text), age = ag ? +(ag[2] || ag[3]) : null;
    if (age && age >= 65 && age < 120 && !out.some(function (o) { return o.set.age; })) { out.unshift({ set: { age: 'older' }, label: 'Older adult: slower pace, more shade', quote: snippet(text, ag.index, ag[0].length) }); }
    // walking distance limit gives the gap between rest places
    var wd = /\bwalks? (?:up to|less than|no more than|about) (\d{2,4}) ?(?:m|metres|meters)\b/i.exec(text);
    out.forEach(function (o) { if (o.set.restOften && wd) { o.set = { restOften: true, restGap: Math.max(80, Math.min(600, +wd[1])) }; o.label = 'Needs to rest about every ' + wd[1] + ' m'; } });
    // combined profile: strongest value wins
    out.forEach(function (o) { Object.keys(o.set).forEach(function (k) {
      var v = o.set[k];
      if (k === 'age') { var rank = { adult: 0, child: 0, older: 1, walker: 2, wheelchair: 3 }; if (merged.age === undefined || rank[v] > rank[merged.age]) { merged.age = v; } }
      else if (typeof v === 'number') { merged[k] = Math.max(merged[k] || 0, v); }
      else { merged[k] = merged[k] || v; }
    }); });
    return { found: out, profile: merged, age: age, chars: text.length };
  }

  // Text from a file: PDF (pdf.js, loaded only when needed), plain text, Markdown or JSON.
  var pdfLoading = null;
  function loadPdf() {
    if (window.pdfjsLib) { return Promise.resolve(window.pdfjsLib); }
    if (pdfLoading) { return pdfLoading; }
    pdfLoading = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'vendor/pdf.min.js';
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; res(window.pdfjsLib); };
      s.onerror = function () { pdfLoading = null; rej(new Error('PDF reader could not load')); };
      document.head.appendChild(s);
    });
    return pdfLoading;
  }
  function pdfText(buf) {
    return loadPdf().then(function (lib) {
      return lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true }).promise.then(function (doc) {
        var pages = [], n = Math.min(doc.numPages, 20), k;
        for (k = 1; k <= n; k++) { pages.push(doc.getPage(k).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
          var lines = [], last = null; tc.items.forEach(function (it) { var y = it.transform ? Math.round(it.transform[5]) : 0; if (last !== null && Math.abs(y - last) > 2) { lines.push('\n'); } lines.push(it.str); last = y; }); return lines.join(' ').replace(/ \n /g, '\n');
        })); }
        return Promise.all(pages).then(function (t) { return t.join('\n'); });
      });
    });
  }
  function fileText(file) {
    var name = (file.name || '').toLowerCase();
    if (file.size > 15 * 1024 * 1024) { return Promise.reject(new Error('The file is larger than 15 MB.')); }
    var isPdf = name.slice(-4) === '.pdf' || file.type === 'application/pdf';
    return (file.arrayBuffer ? file.arrayBuffer() : new Response(file).arrayBuffer()).then(function (buf) {
      if (isPdf) { return pdfText(buf); }
      if (/\.(txt|md|json|csv)$/.test(name) || /^text\//.test(file.type) || file.type === 'application/json') {
        var t = new TextDecoder().decode(buf); if (name.slice(-5) === '.json') { try { t = JSON.stringify(JSON.parse(t), null, 1).replace(/[{}\[\]",]/g, ' '); } catch (e) { /* keep raw */ } } return t;
      }
      throw new Error('Use a PDF, TXT, Markdown or JSON file. Photos and Word files are not read yet.');
    });
  }

  window.SafeHealth = { read: read, fileText: fileText, RULES: RULES };
})();
