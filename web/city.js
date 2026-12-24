/* DARB, city page. Everything shown comes from city-data.js, made by tools/city/city-needs.js. */
(function () {
  'use strict';
  var C = window.DARB_CITY, $ = function (i) { return document.getElementById(i); }, root = document.documentElement, lang = 0, view = 'shade', STEP = { shade: [10, 20, 40, 100], seats: [0, 20, 40], drones: [10, 20, 40] };
  try { lang = JSON.parse(localStorage.getItem('darb-lang') || '0') ? 1 : 0; } catch (e) { /* none */ }
  var T = {
    open: ['Open the app', 'افتح التطبيق'], h1: ['Where Abu Dhabi needs shade and seats first', 'أين تحتاج أبوظبي إلى الظل والمقاعد أولاً'],
    lead: ['DARB walked {t} simulated trips in central Abu Dhabi, at 2 pm in July, as someone who walks slowly. This is what was missing even on the best route it could find.', 'مشى درب {t} رحلة محاكاة في وسط أبوظبي، الساعة 2 ظهراً في يوليو، كشخص يمشي ببطء. هذا ما كان ناقصاً حتى في أفضل طريق وجده.'],
    pick: ['What to show', 'ماذا نعرض'], shade: ['Shade', 'الظل'], seats: ['Seats', 'المقاعد'], drones: ['Drones', 'الطائرات'], dTag: ['Idea for 2056. Not real yet.', 'فكرة لعام 2056. غير حقيقية بعد.'], dB: ['Shade drones for the {n} sunniest stretches', 'طائرات ظل لأكثر {n} مقطعًا مشمسًا'], dS: ['Where shade can’t be built, a drone could meet people, hold a shade over them and cool them with light mist. These are the stretches where walkers would need one most. AI would send each drone to the person who tires most in the heat.', 'حيث لا يمكن بناء الظل، يمكن لطائرة صغيرة أن تلتقي بالناس وتحمل فوقهم مظلة وتبرّدهم برذاذ خفيف. هذه هي المقاطع التي يحتاجها المشاة أكثر. ويرسل الذكاء الاصطناعي كل طائرة إلى الشخص الأكثر تعبًا في الحر.'], dL: ['Drone stands', 'مواقف الطائرات'],
    sB: ['{p}% less sun from about {k} km of shade', 'شمس أقل بنسبة {p}٪ بظل طوله نحو {k} كم'],
    sS: ['These {n} stretches, about 50 m each, stay sunny on both sides of the street. Shading them would remove {p}% of the sun still left on these walks.', 'هذه المقاطع ({n})، طول كل منها نحو 50 م، تبقى مشمسة على جانبي الشارع. تظليلها يزيل {p}٪ من الشمس المتبقية في هذه الرحلات.'],
    s100: ['The map shows the first 40.', 'تعرض الخريطة أول 40.'],
    bB0: ['Half of the walks had {m} m or more without a seat', 'نصف الرحلات فيها {m} م أو أكثر دون مقعد'], bB: ['{n} more seats cut that gap from {m0} m to {m} m', '{n} مقعداً إضافياً تخفض المسافة من {m0} م إلى {m} م'],
    bS0: ['Counting every bench and shelter on the map. Only {o}% of walks had a seat at least every 300 m.', 'مع احتساب كل مقعد ومظلة على الخريطة. فقط {o}٪ من الرحلات فيها مقعد كل 300 م على الأقل.'], bS: ['The gap is the longest stretch without a seat on a typical walk. Seats are placed where they help the most walks. {o}% of walks would then have a seat at least every 300 m, up from {o0}%.', 'المسافة هي أطول جزء دون مقعد في رحلة معتادة. توضع المقاعد حيث تفيد أكبر عدد من الرحلات. عندها {o}٪ من الرحلات فيها مقعد كل 300 م على الأقل، بدلاً من {o0}٪.'],
    sL: ['Stretches to shade', 'مقاطع للتظليل'], bL: ['Seats to add', 'مقاعد للإضافة'],
    sT: ['Streets with the most missing shade', 'الشوارع الأكثر حاجة إلى الظل'], bT: ['The first 20 seats', 'أول 20 مقعداً'],
    c1: ['Street, or the nearest named one', 'الشارع أو أقرب شارع له اسم'], c2: ['Stretches in the top 40', 'مقاطع ضمن أول 40'], c3: ['Sun', 'الشمس'], c4: ['Seats', 'مقاعد'], c5: ['Walks helped by the best one', 'رحلات يفيدها أفضلها'],
    map: ['Map of central Abu Dhabi with {n} marked places. The table below lists the streets.', 'خريطة وسط أبوظبي وعليها {n} موقعاً. الجدول أدناه يذكر الشوارع.'],
    goalH: ['Our goal for 2056', 'هدفنا لعام 2056'], goal: ['Every main walk in the city has shade on at least one side, and a seat every 150 metres. The city can start with the streets above, and measure each one after it is built. This is a goal, not a forecast.', 'كل طريق مشي رئيسي في المدينة فيه ظل على جانب واحد على الأقل، ومقعد كل 150 متراً. يمكن للمدينة أن تبدأ بالشوارع أعلاه وتقيس كل شارع بعد تنفيذه. هذا هدف وليس توقعاً.'],
    howH: ['How this was worked out, and its limits', 'كيف حُسب هذا، وحدوده']
  };
  var HOW = [['The trips are random, between real places on the map. They are not counts of real people.', 'الرحلات عشوائية بين أماكن حقيقية على الخريطة، وليست إحصاء لأشخاص حقيقيين.'], ['A seat that is missing from OpenStreetMap looks like a missing seat here. Someone should check on the street first.', 'المقعد غير المسجل في OpenStreetMap يظهر هنا كأنه غير موجود. يجب التحقق في الشارع أولاً.'], ['About two thirds of the buildings have no height on the map, so 12 m is assumed for them. Awnings and most trees are not on the map.', 'نحو ثلثي المباني بلا ارتفاع على الخريطة، فنفترض 12 م. المظلات ومعظم الأشجار غير مسجلة.'], ['Anyone can run it again: tools/city/city-needs.js. Map saved on {d}.', 'يمكن لأي شخص إعادة الحساب: tools/city/city-needs.js. حُفظت الخريطة في {d}.']];
  var DRONE = '<svg class="dsvg" viewBox="0 0 64 64" aria-hidden="true"><path d="M10 10l44 44M54 10L10 54" class="arm"/><rect x="20" y="20" width="24" height="24" rx="6" class="can"/><path d="M28 21v22M36 21v22" class="rib_"/>' + [[10, 10], [54, 10], [10, 54], [54, 54]].map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="10" class="ro"/><g class="bl" style="transform-origin:' + q[0] + 'px ' + q[1] + 'px"><ellipse cx="' + (q[0] - 4.6) + '" cy="' + q[1] + '" rx="4.8" ry="2"/><ellipse cx="' + (q[0] + 4.6) + '" cy="' + q[1] + '" rx="4.8" ry="2"/></g>'; }).join('') + '</svg>';
  function t(k, v) { var s = (T[k] || k)[lang]; for (var q in v || {}) { s = s.split('{' + q + '}').join(v[q]); } return s; }
  var css = function (n) { return getComputedStyle(root).getPropertyValue(n).trim(); }, still = matchMedia('(prefers-reduced-motion:reduce)').matches, map, dots, lines, tiles = false;
  try {
    map = L.map('cmap', { zoomAnimation: !still, fadeAnimation: !still, attributionControl: false, scrollWheelZoom: false, zoomSnap: 0.25 }); map.fitBounds([[24.4845, 54.362], [24.5015, 54.3835]]);
    lines = L.layerGroup().addTo(map); dots = L.layerGroup().addTo(map);
    var tl = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'tiles' }); tl.on('tileload', function () { if (!tiles) { tiles = true; lines.clearLayers(); } }); tl.addTo(map);
  } catch (e) { map = null; $('cmap').hidden = true; }
  function streets() { if (!map || tiles) { return; } lines.clearLayers(); window.DARB_MAIN.split(';').forEach(function (s) { var a = s.split(',').map(Number), p = []; for (var i = 0; i < a.length; i += 2) { p.push([24.47 + a[i] / 1e4, 54.34 + a[i + 1] / 1e4]); } L.polyline(p, { color: css('--line'), weight: 9, interactive: false }).addTo(lines); }); }
  function paint() {
    var i = +$('n').value, n = STEP[view][i], fly = view === 'drones', shade = view === 'shade' || fly, p = C.curve[n], st = n === 0 ? C.before : C['with' + n];
    $('tag').hidden = !fly; $('tag').textContent = t('dTag'); $('big').textContent = fly ? t('dB', { n: n }) : shade ? t('sB', { p: p, k: n * 50 / 1000 }) : n ? t('bB', { n: n, m: st.median, m0: C.before.median }) : t('bB0', { m: st.median });
    $('sub').textContent = fly ? t('dS') : shade ? t('sS', { n: n, p: p }) + (n > 40 ? ' ' + t('s100') : '') : n ? t('bS', { o: st.ok300, o0: C.before.ok300 }) : t('bS0', { o: st.ok300 });
    $('n-l').textContent = t(fly ? 'dL' : shade ? 'sL' : 'bL'); $('n-o').textContent = n; $('n').setAttribute('aria-valuetext', n);
    var l = C[fly ? 'shade' : view].slice(0, n); $('cmap').setAttribute('aria-label', t('map', { n: l.length }));
    if (map) { dots.clearLayers(); l.forEach(function (c, j) { if (fly) { L.marker([c[0], c[1]], { keyboard: false, interactive: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<span class="dr on" style="--dl:-' + (j * 0.37 % 2.6).toFixed(2) + 's">' + DRONE + '</span>' }) }).addTo(dots); return; } L.circleMarker([c[0], c[1]], { radius: shade ? 9 : 8, weight: 3, color: css('--panel'), fillColor: css(shade ? '--sun' : '--green'), fillOpacity: 1, interactive: false }).addTo(dots); }); }
  }
  function table() {
    var shade = view !== 'seats', rows, by = {};
    $('t-h').textContent = t(shade ? 'sT' : 'bT'); $('t-hd').innerHTML = (shade ? ['c1', 'c2', 'c3'] : ['c1', 'c4', 'c5']).map(function (k) { return '<th scope="col">' + t(k) + '</th>'; }).join('');
    if (shade) { rows = C.streets.filter(function (s) { return s[2] > 0; }).slice(0, 6).map(function (s) { return [s[0], s[1], s[2] + '%']; }); }
    else { C.seats.slice(0, 20).forEach(function (s) { var g = by[s[3]] = by[s[3]] || [s[3], 0, 0]; g[1]++; g[2] = Math.max(g[2], s[2]); }); rows = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b[1] - a[1] || b[2] - a[2]; }).slice(0, 8); }
    $('t-b').innerHTML = rows.map(function (r) { return '<tr><td dir="auto">' + String(r[0]).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('');
  }
  function words() {
    root.lang = lang ? 'ar' : 'en'; root.dir = lang ? 'rtl' : 'ltr'; document.querySelectorAll('[data-c]').forEach(function (e) { e.textContent = t(e.dataset.c, { t: C.trips }); });
    $('b-lang').textContent = lang ? 'English' : 'العربية'; $('b-lang').lang = lang ? 'en' : 'ar'; $('how').innerHTML = HOW.map(function (h) { return '<li>' + h[lang].replace('{d}', C.built) + '</li>'; }).join(''); paint(); table();
  }
  $('b-lang').onclick = function () { lang = 1 - lang; try { localStorage.setItem('darb-lang', JSON.stringify(lang)); } catch (e) { /* none */ } words(); };
  document.querySelectorAll('[name=v]').forEach(function (r) { r.onchange = function () { view = r.value; $('n').max = STEP[view].length - 1; $('n').value = view === 'shade' ? 2 : 0; paint(); table(); }; });
  $('n').oninput = paint; streets(); words();
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', function () { streets(); paint(); });
})();
