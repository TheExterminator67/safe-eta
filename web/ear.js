/* The microphone. Chrome turns speech into text; this file decides when to start, when the person has really finished, and what to throw away.
   - uses Chrome's own on-device recogniser when it is installed, so the voice stays on this device, and tells it which place names to expect
   - "Listening" is only said once sound is really being recorded, so the first word is not lost
   - waits for a real pause, and longer after "to", "from", "the"
   - ignores the end of DARB's own sentence, and restarts quietly if Chrome gives up early */
(function (root) {
  'use strict';
  var R = root.SpeechRecognition || root.webkitSpeechRecognition, LOCAL = {}, NOPHRASE = false, NOTRACK = false, phone = /Android|iPhone|iPad/i.test(navigator.userAgent || '');
  var MORE = /(^| )(to|from|the|at|in|near|and|al|el|of|for|my|a|sheikh|bin|abu|um|uh|umm|because|then|is|am|i|want|go|take|me|nearest|closest|الى|إلى|من|في|عند|و|الشيخ|بن|ابو|أبو|اقرب|أقرب|اريد|أريد|مول|مسجد|شارع)$/i;
  function ms(n) { return root.__quick ? Math.min(n, 40) : n; }   // the tests do not wait for real pauses
  function api() { return root.SpeechRecognition || root.webkitSpeechRecognition; }
  // is the on-device language pack there? asked once per language, ahead of time
  function prep(lang) {
    if (LOCAL[lang]) { return LOCAL[lang]; } var C = api(), tries = lang.slice(0, 2) === 'en' ? ['en-US', 'en-GB', 'en-IN'] : [lang];
    LOCAL[lang] = !C || typeof C.available !== 'function' ? Promise.resolve('') : tries.reduce(function (p, l) { return p.then(function (g) { return g || C.available({ langs: [l], processLocally: true }).then(function (a) { return a === 'available' ? l : ''; }, function () { return ''; }); }); }, Promise.resolve('')); return LOCAL[lang];
  }
  function words(s) { return s.toLowerCase().replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').trim().split(' ').filter(Boolean); }
  // cut DARB's own words off the front, when the microphone caught the end of its sentence
  function unEcho(h, said) {
    var a = words(h), b = ' ' + words(said || '').join(' ') + ' ', n; for (n = Math.min(a.length, 14); n >= 3; n--) { if (b.indexOf(' ' + a.slice(0, n).join(' ') + ' ') >= 0) { if (n === a.length) { return ''; } var k = 0, out = h; while (k < n) { out = out.replace(/^\s*\S+/, ''); k = a.length - words(out).length; if (!out) { break; } } return out.trim(); } } return h;
  }
  // Chrome on Android sends "take", "take me", "take me to" as three results: keep the longest, do not add them up
  function join(list) { var o = ''; list.forEach(function (x) { x = x.trim(); if (!x) { return; } var a = words(o).join(' '), b = words(x).join(' '); if (!a || b.indexOf(a) === 0) { o = x; } else if (a.slice(-b.length) === b && b) { /* said once, sent twice */ } else { o += ' ' + x; } }); return o; }
  // "go to go to go to the mall" -> "go to the mall"
  function unStutter(s) { var w = s.trim().split(/\s+/), n, i; for (n = 5; n >= 1; n--) { for (i = 0; i + 2 * n <= w.length;) { var a = w.slice(i, i + n).join(' ').toLowerCase(), b = w.slice(i + n, i + 2 * n).join(' ').toLowerCase(); if (a === b && !/^\d+$/.test(a)) { w.splice(i, n); } else { i++; } } } return w.join(' '); }
  /* listen({ lang, hints, said, short, onready(), onlive(text), onlevel(0..1), ondone([texts]), onfail(why), track }) -> { finish(), cancel() }
     why: 'silent' | 'denied' | 'none' | 'network' */
  function listen(o) {
    var C = api(), dead = false, over = false, rec = null, tm = 0, cap = 0, wake = 0, tries = 0, ready = false, t0 = 0, best = [], live = '', kept = [], stream = null, meter = 0, local = '', heardAt = 0, usePhrases = !!(o.hints && o.hints.length);
    if (!C) { setTimeout(function () { if (!dead) { over = true; o.onfail('none'); } }, 0); return { finish: function () {}, cancel: function () { dead = true; } }; }
    function clear() { clearTimeout(tm); clearTimeout(cap); clearTimeout(wake); clearInterval(meter); if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
    function kill() { if (rec) { var r = rec; rec = null; r.onresult = r.onerror = r.onend = r.onaudiostart = null; try { r.abort(); } catch (e) { /* already stopped */ } } }
    function end(why) { if (dead || over) { return; } over = true; clear(); kill(); var l = all(); if (l.length) { o.ondone(l); } else { o.onfail(why || 'silent'); } }
    function all() { var seen = {}, l = best.length ? best : live ? [live] : []; return l.map(function (x) { return unStutter(ready && heardAt - t0 < 1500 ? unEcho(x, o.said) : x); }).filter(function (x) { var k = words(x).join(' '); return k && !seen[k] && (seen[k] = 1); }).slice(0, 4); }
    function settle() {   // the person has stopped when nothing new arrives for this long
      clearTimeout(tm); if (!live) { return; } var n = words(live).length; tm = setTimeout(function () { end(); }, ms(MORE.test(live.trim()) ? 3200 : o.short && n <= 2 ? 800 : n <= 2 ? 1500 : 1300));
    }
    function begin() {
      if (dead || over) { return; } var r; try { r = rec = new C(); } catch (e) { over = true; return o.onfail('none'); }
      r.lang = local || o.lang; r.maxAlternatives = 4; r.interimResults = true; r.continuous = !phone; if (local) { r.processLocally = true; }
      if (local && usePhrases && !NOPHRASE && root.SpeechRecognitionPhrase && 'phrases' in r) { try { r.phrases = o.hints.map(function (h) { return new root.SpeechRecognitionPhrase(h[0], h[1]); }); } catch (e) { NOPHRASE = true; } }
      r.onaudiostart = function () { if (r !== rec || ready) { return; } ready = true; t0 = Date.now(); clearTimeout(wake); o.onready && o.onready(!!local); cap = setTimeout(function () { end('silent'); }, 9000); };
      r.onresult = function (e) {
        if (r !== rec) { return; } if (!ready) { r.onaudiostart(); } var i, k, L = [], res = e.results; for (k = 0; k < 4; k++) { L.push([]); } for (i = 0; i < res.length; i++) { for (k = 0; k < 4; k++) { L[k].push((res[i][k] || res[i][0]).transcript || ''); } }
        best = L.map(function (x) { return join(kept.concat(x)); }); if (!live) { heardAt = Date.now(); } var was = live; live = best[0]; if (live !== was) { clearTimeout(cap); cap = setTimeout(function () { end(); }, 20000); o.onlive && o.onlive(unStutter(live)); settle(); }
      };
      r.onerror = function (e) {
        if (r !== rec) { return; } var k = e.error; if (k === 'no-speech' || k === 'aborted') { return; }
        if (k === 'phrases-not-supported') { NOPHRASE = true; return again(); } if ((k === 'language-not-supported' || k === 'service-not-allowed') && local) { local = ''; LOCAL[o.lang] = Promise.resolve(''); return again(); }
        over = true; clear(); kill(); o.onfail(k === 'network' ? 'network' : k === 'not-allowed' || k === 'service-not-allowed' ? 'denied' : 'none');
      };
      r.onend = function () { if (r !== rec) { return; } rec = null; if (live) { if (phone) { return end(); } kept = [live]; return tries++ < 4 ? setTimeout(begin, 30) : end(); } if (tries++ < 3 && (!ready || Date.now() - t0 < 6500)) { return setTimeout(begin, ms(120)); } end('silent'); };
      try { if (stream && !NOTRACK) { r.start(stream.getAudioTracks()[0]); } else if (o.track) { r.start(o.track); } else { r.start(); } } catch (e) { if (stream && !NOTRACK) { NOTRACK = true; return again(); } over = true; clear(); return o.onfail('none'); }
      clearTimeout(wake); wake = setTimeout(function () { if (!ready && !over && !dead) { if (stream && !NOTRACK) { NOTRACK = true; again(); } } }, 2500);
    }
    function again() { kill(); setTimeout(begin, 60); }
    // a cleaner recording on a computer: echo and noise removed, quiet voices lifted. If anything is refused, plain listening is used.
    function clean() {
      var md = navigator.mediaDevices; if (phone || o.track || NOTRACK || !local || !md || !md.getUserMedia) { return Promise.resolve(); }
      return md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }).then(function (s) { if (dead || over) { s.getTracks().forEach(function (t) { t.stop(); }); return; } stream = s; level(s); }, function () { NOTRACK = true; });
    }
    function level(s) { if (!o.onlevel) { return; } try { var ac = root.__darbAC = root.__darbAC || new (root.AudioContext || root.webkitAudioContext)(), a = ac.createAnalyser(), b = new Uint8Array(256); a.fftSize = 256; ac.createMediaStreamSource(s).connect(a); meter = setInterval(function () { a.getByteTimeDomainData(b); for (var i = 0, m = 0; i < 256; i++) { m = Math.max(m, Math.abs(b[i] - 128)); } o.onlevel(Math.min(1, m / 60)); }, 80); } catch (e) { /* no meter */ } }
    prep(o.lang).then(function (l) { local = l; return clean(); }).then(begin, begin);
    return { finish: function () { if (live) { return end(); } if (ready && Date.now() - t0 > 350) { end('silent'); } }, cancel: function () { dead = true; clear(); kill(); } };
  }
  root.DarbEar = { listen: listen, prep: prep, unEcho: unEcho, unStutter: unStutter, join: join, get supported() { return !!api(); } };
})(window);
