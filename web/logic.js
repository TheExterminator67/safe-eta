/* Safe ETA model. Pure functions, no DOM.
   Two engines feed one scoring step (compare): a schematic network (simulation) and real routes from the server. */
(function (root) {
  'use strict';

  // ---------- schematic network (simulation engine) ----------
  var NODES = {
    ADI:  { name: 'Corniche, Abu Dhabi Island', short: 'Corniche',     x: 120, y: 200, lx: 0,  ly: 26,  a: 'middle' },
    REEM: { name: 'Al Reem Island',             short: 'Al Reem',      x: 250, y: 120, lx: 0,  ly: -14, a: 'middle' },
    SAAD: { name: 'Saadiyat Island',            short: 'Saadiyat',     x: 380, y: 70,  lx: 0,  ly: -14, a: 'middle' },
    RAHA: { name: 'Al Raha',                    short: 'Al Raha',      x: 470, y: 175, lx: 0,  ly: 26,  a: 'middle' },
    YAS:  { name: 'Yas Island',                 short: 'Yas Island',   x: 590, y: 120, lx: 0,  ly: -14, a: 'middle' },
    MASD: { name: 'Masdar City',                short: 'Masdar City',  x: 670, y: 240, lx: 14, ly: 5,   a: 'start' },
    AIR:  { name: 'Airport',                    short: 'Airport',      x: 790, y: 170, lx: 0,  ly: -14, a: 'middle' },
    KHAL: { name: 'Khalifa City',               short: 'Khalifa City', x: 560, y: 310, lx: 0,  ly: 26,  a: 'middle' },
    MBZ:  { name: 'Mohamed bin Zayed City',     short: 'MBZ City',     x: 400, y: 400, lx: 0,  ly: 26,  a: 'middle' },
    MUSS: { name: 'Mussafah',                   short: 'Mussafah',     x: 200, y: 410, lx: 0,  ly: 26,  a: 'middle' }
  };
  // cls: H = 120 km/h highway (barred to delivery bikes), A = 80 km/h arterial, L = 60 km/h local
  var EDGES = [
    { a: 'ADI',  b: 'REEM', cls: 'A', km: 4 },  { a: 'REEM', b: 'SAAD', cls: 'A', km: 9 },
    { a: 'REEM', b: 'RAHA', cls: 'A', km: 12 }, { a: 'SAAD', b: 'RAHA', cls: 'A', km: 10 },
    { a: 'RAHA', b: 'YAS',  cls: 'A', km: 8 },  { a: 'YAS',  b: 'MASD', cls: 'A', km: 11 },
    { a: 'MASD', b: 'AIR',  cls: 'A', km: 7 },  { a: 'RAHA', b: 'KHAL', cls: 'A', km: 11 },
    { a: 'KHAL', b: 'MASD', cls: 'A', km: 9 },  { a: 'KHAL', b: 'MBZ',  cls: 'L', km: 12 },
    { a: 'MUSS', b: 'MBZ',  cls: 'A', km: 14 }, { a: 'ADI',  b: 'RAHA', cls: 'H', km: 15 },
    { a: 'ADI',  b: 'MUSS', cls: 'H', km: 13 }, { a: 'YAS',  b: 'AIR',  cls: 'H', km: 13 },
    { a: 'YAS',  b: 'KHAL', cls: 'H', km: 15 }, { a: 'RAHA', b: 'MBZ',  cls: 'H', km: 18 },
    { a: 'ADI',  b: 'MUSS', cls: 'A', km: 17, bend: 34 },
    { a: 'ADI',  b: 'RAHA', cls: 'L', km: 17, bend: -40 },
    { a: 'RAHA', b: 'YAS',  cls: 'L', km: 9,  bend: 26 }
  ];

  var LIMIT = { H: 120, A: 80, L: 60 };
  var ROAD_RISK = { H: 1.0, A: 0.45, L: 0.30 };          // exposure weights for a delivery motorcycle (placeholders)
  var WEIGHTS = { heat: 0.30, fatigue: 0.20, road: 0.25, pressure: 0.25 };
  var RIDER_FACTOR = 0.8;                                 // share of the limit a rider realistically averages
  var HANDLING_MIN = 6;                                   // pickup wait plus handover
  var CAR_TO_BIKE = 0.85;                                 // live routes: routing-engine car time to a bike's realistic pace

  var MONTHS = {
    Jan: { tmin: 17, tmax: 25, rhmax: 78, rhmin: 48 }, Mar: { tmin: 22, tmax: 31, rhmax: 75, rhmin: 40 },
    May: { tmin: 29, tmax: 40, rhmax: 70, rhmin: 30 }, Jul: { tmin: 32, tmax: 43, rhmax: 80, rhmin: 40 },
    Oct: { tmin: 26, tmax: 37, rhmax: 75, rhmin: 38 }, Dec: { tmin: 18, tmax: 26, rhmax: 78, rhmin: 48 }
  };
  // months without their own figures sit between their neighbours; August is as hot as July, and September is closer to it
  function between(a, b, f) { a = MONTHS[a]; b = MONTHS[b]; var o = {}; Object.keys(a).forEach(function (k) { o[k] = Math.round(a[k] + (b[k] - a[k]) * f); }); return o; }
  var FILL = { Feb: between('Jan', 'Mar', .5), Apr: between('Mar', 'May', .5), Jun: between('May', 'Jul', .5), Aug: between('Jul', 'Oct', 0), Sep: between('Jul', 'Oct', .35), Nov: between('Oct', 'Dec', .5) };
  var MONTH_NAMES = { Jan: 'January', Mar: 'March', May: 'May', Jul: 'July', Oct: 'October', Dec: 'December' };

  var BANDS = [
    { min: 51, label: 'Extreme danger' }, { min: 39, label: 'Danger' }, { min: 32, label: 'Extreme caution' },
    { min: 27, label: 'Caution' }, { min: -100, label: 'Comfortable' }
  ];

  // Rider-facing prompts. Arabic, Urdu and Hindi drafts: have a native speaker check before real use.
  var PROMPTS = {
    low: {
      en: 'No break needed right now.',
      ar: 'لا حاجة إلى استراحة الآن.',
      ur: 'ابھی وقفے کی ضرورت نہیں۔',
      hi: 'अभी ब्रेक की ज़रूरत नहीं है।'
    },
    moderate: {
      en: 'You have worked a long shift. Take a 15-minute break after this delivery.',
      ar: 'ساعات عملك طويلة. خذ استراحة مدتها 15 دقيقة بعد هذا التوصيل.',
      ur: 'آپ کی شفٹ لمبی ہو چکی ہے۔ اس ڈیلیوری کے بعد 15 منٹ کا وقفہ لیں۔',
      hi: 'आपकी शिफ़्ट लंबी हो चुकी है। इस डिलीवरी के बाद 15 मिनट का ब्रेक लें।'
    },
    high: {
      en: 'Dangerous heat. Take a break in the shade and drink water before and after this delivery.',
      ar: 'الحرارة خطيرة. استرح في الظل واشرب الماء قبل هذا التوصيل وبعده.',
      ur: 'گرمی خطرناک ہے۔ سائے میں آرام کریں اور اس ڈیلیوری سے پہلے اور بعد میں پانی پئیں۔',
      hi: 'गर्मी ख़तरनाक है। छाँव में आराम करें और इस डिलीवरी से पहले और बाद में पानी पिएँ।'
    },
    severe: {
      en: 'Extreme heat. Stop taking new orders and rest in the shade for 15 minutes, with water, before your next delivery.',
      ar: 'حرارة شديدة جدًا. توقف عن قبول طلبات جديدة واسترح في الظل 15 دقيقة مع شرب الماء قبل التوصيل التالي.',
      ur: 'شدید گرمی ہے۔ نئے آرڈر لینا بند کریں اور اگلی ڈیلیوری سے پہلے 15 منٹ سائے میں پانی کے ساتھ آرام کریں۔',
      hi: 'भीषण गर्मी है। नए ऑर्डर लेना बंद करें और अगली डिलीवरी से पहले 15 मिनट छाँव में पानी के साथ आराम करें।'
    }
  };

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  // US National Weather Service (Rothfusz) heat index. Input and output in deg C. Defined for shade.
  function heatIndexC(tc, rh) {
    var t = tc * 9 / 5 + 32;
    if (t < 80) { return tc; }
    var hi = -42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh
      - 0.00683783 * t * t - 0.05481717 * rh * rh + 0.00122874 * t * t * rh
      + 0.00085282 * t * rh * rh - 0.00000199 * t * t * rh * rh;
    if (rh < 13 && t >= 80 && t <= 112) { hi -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(t - 95)) / 17); }
    else if (rh > 85 && t >= 80 && t <= 87) { hi += ((rh - 85) / 10) * ((87 - t) / 5); }
    return (hi - 32) * 5 / 9;
  }
  function bandFor(hi) {
    for (var i = 0; i < BANDS.length; i++) { if (hi >= BANDS[i].min) { return BANDS[i].label; } }
    return 'Comfortable';
  }
  function envFrom(temp, rh, source) {
    var hi = heatIndexC(temp, rh);
    return { temp: temp, rh: rh, hi: hi, band: bandFor(hi), source: source || 'profile' };
  }
  function climate(hour, month) {
    var m = MONTHS[month] || FILL[month], d = Math.abs(hour - 15);
    var bump = d <= 12 ? 0.5 * (1 + Math.cos(d / 12 * Math.PI)) : 0;
    return envFrom(m.tmin + (m.tmax - m.tmin) * bump, m.rhmax - (m.rhmax - m.rhmin) * bump, 'profile');
  }
  function trafficFactor(hour) {
    if ((hour >= 12 && hour < 14) || (hour >= 18 && hour < 21)) { return 0.8; }
    if (hour >= 22 || hour < 7) { return 1.0; }
    return 0.95;
  }

  // ---------- schematic routing ----------
  function edgeMinutes(e, factor) { return e.km / (LIMIT[e.cls] * factor * RIDER_FACTOR) * 60; }

  function shortestPath(from, to, opts) {
    var ids = Object.keys(NODES), dist = {}, prev = {}, done = {}, i, k;
    for (i = 0; i < ids.length; i++) { dist[ids[i]] = Infinity; }
    dist[from] = 0;
    while (true) {
      var u = null, best = Infinity;
      for (i = 0; i < ids.length; i++) { if (!done[ids[i]] && dist[ids[i]] < best) { u = ids[i]; best = dist[ids[i]]; } }
      if (u === null || u === to) { break; }
      done[u] = true;
      for (k = 0; k < EDGES.length; k++) {
        var e = EDGES[k];
        if (e.a !== u && e.b !== u) { continue; }
        if (e.cls === 'H' && !opts.allowH) { continue; }
        var v = e.a === u ? e.b : e.a;
        var w = edgeMinutes(e, opts.factor) + opts.lambda * e.km * ROAD_RISK[e.cls];
        if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = { node: u, edge: e }; }
      }
    }
    if (dist[to] === Infinity) { return null; }
    var nodes = [to], edges = [], cur = to;
    while (cur !== from) { edges.unshift(prev[cur].edge); cur = prev[cur].node; nodes.unshift(cur); }
    return { nodes: nodes, edges: edges };
  }
  function simStats(route, factor) {
    var km = 0, min = 0, hw = 0, exposure = 0;
    for (var i = 0; i < route.edges.length; i++) {
      var e = route.edges[i];
      km += e.km; min += edgeMinutes(e, factor); exposure += e.km * ROAD_RISK[e.cls];
      if (e.cls === 'H') { hw += e.km; }
    }
    return { km: km, travelMin: min, hwKm: hw, exposure: km > 0 ? exposure / km : 0 };
  }

  // ---------- real routes (live engine) ----------
  // r: { distance_km, duration_min, intersections, restricted_km }. Returns the same stats shape as simStats.
  function liveStats(r, factor) {
    var km = r.distance_km, hw = Math.min(km, r.restricted_km || 0), other = Math.max(0, km - hw);
    var perKm = km > 0 ? r.intersections / km : 0;
    var otherExposure = 0.30 + 0.30 * clamp(perKm / 8, 0, 1);       // more junctions per km, more conflict points
    var exposure = km > 0 ? (hw * ROAD_RISK.H + other * otherExposure) / km : 0;
    return { km: Math.round(km * 10) / 10, travelMin: r.duration_min / (factor * CAR_TO_BIKE), hwKm: Math.round(hw * 10) / 10, exposure: exposure };
  }
  function liveCost(stats, weight) { return stats.travelMin + (weight / 40) * stats.km * stats.exposure; }

  // ---------- scoring ----------
  function riskScore(p) { return 100 * (WEIGHTS.heat * p.heat + WEIGHTS.fatigue * p.fatigue + WEIGHTS.road * p.road + WEIGHTS.pressure * p.pressure); }
  function riskLabel(r) { return r >= 75 ? 'Severe' : (r >= 50 ? 'High' : (r >= 25 ? 'Moderate' : 'Low')); }
  function fmtTime(h) { return (h < 10 ? '0' : '') + h + ':00'; }

  // fs = speed-first route stats, ss = safe route stats. Same maths for both engines.
  function compare(env, factor, fs, ss, inp) {
    var heatH = clamp((env.hi - 27) / 27, 0, 1), fatigue = clamp(inp.hours / 10, 0, 1);
    var fastETA = fs.travelMin + HANDLING_MIN;
    var target = Math.max(10, Math.round(fastETA * inp.pressure / 100));
    var ratio = fs.travelMin / Math.max(1, target - HANDLING_MIN);
    var press = clamp((ratio - 0.85) / 0.5, 0, 1);
    var requiredSpeed = fs.km / (Math.max(1, target - HANDLING_MIN) / 60);
    var nominalSpeed = fs.travelMin > 0 ? fs.km / (fs.travelMin / 60) : 0;
    var fastExp = 0.5 + 0.5 * Math.min(1, fs.travelMin / 30), safeExp = 0.5 + 0.5 * Math.min(1, ss.travelMin / 30);
    var baseRisk = riskScore({ heat: heatH * fastExp, fatigue: fatigue, road: fs.exposure, pressure: press });
    var safeRisk = riskScore({ heat: heatH * safeExp, fatigue: fatigue, road: ss.exposure, pressure: 0 });
    var buffer = env.hi >= 51 ? 8 : (env.hi >= 39 ? 4 : 0);
    var safeETA = Math.ceil(ss.travelMin * (1 + 0.15 * heatH) + HANDLING_MIN + buffer);

    var level = env.hi >= 51 ? 'severe' : (env.hi >= 39 ? 'high' : (inp.hours >= 8 ? 'moderate' : 'low'));
    var reasons = [];
    reasons.push('Heat index is ' + Math.round(env.hi) + '\u00B0C (' + env.band.toLowerCase() + ') at ' + fmtTime(inp.hour) +
      (heatH > 0 ? ': Safe ETA adds ' + Math.round(heatH * 15) + '% travel time' + (buffer ? ' and a ' + buffer + ' min cooling stop.' : '.') : '.'));
    if (fs.hwKm > 0.1) {
      reasons.push('The speed-first route uses ' + fs.hwKm + ' km of 120 km/h roads that delivery bikes are barred from. Safe ETA avoids them' +
        (ss.hwKm > 0.1 ? ', but no fully legal route was found, so it uses the least.' : '.'));
    } else if (Math.abs(ss.km - fs.km) > 0.2 || ss.travelMin > fs.travelMin + 0.5) {
      reasons.push('Safe ETA takes a ' + (ss.km >= fs.km ? (Math.round((ss.km - fs.km) * 10) / 10) + ' km longer' : (Math.round((fs.km - ss.km) * 10) / 10) + ' km shorter') +
        ' route that trades ' + Math.max(0, Math.round(ss.travelMin - fs.travelMin)) + ' min for lower road exposure.');
    } else {
      reasons.push('Both routes follow the same roads here. The difference is the time promised and the heat and fatigue checks.');
    }
    if (press > 0) {
      reasons.push('A ' + target + ' min target needs an average of ' + Math.round(requiredSpeed) + ' km/h, ' +
        Math.round((requiredSpeed / nominalSpeed - 1) * 100) + '% above a realistic pace on that route.');
    }
    if (inp.hours >= 8) { reasons.push(inp.hours + ' hours already worked: fatigue raises the risk of every delivery.'); }

    return {
      env: env, factor: factor,
      fast: { km: fs.km, hwKm: fs.hwKm, target: target, risk: baseRisk, riskLabel: riskLabel(baseRisk), requiredSpeed: requiredSpeed,
        nominalSpeed: nominalSpeed, travelMin: fs.travelMin, pressure: press },
      safe: { km: ss.km, hwKm: ss.hwKm, eta: safeETA, risk: safeRisk, riskLabel: riskLabel(safeRisk), travelMin: ss.travelMin },
      extraWait: Math.max(0, safeETA - target),
      riskCut: baseRisk > 0 ? Math.round((baseRisk - safeRisk) / baseRisk * 100) : 0,
      restLevel: level, reasons: reasons
    };
  }

  // Simulation engine entry point.
  function evaluate(inp) {
    if (inp.from === inp.to) { return null; }
    var env = climate(inp.hour, inp.month), factor = trafficFactor(inp.hour);
    var fast = shortestPath(inp.from, inp.to, { allowH: !!inp.ignoreBan, lambda: 0, factor: factor });
    var safe = shortestPath(inp.from, inp.to, { allowH: false, lambda: inp.weight / 40, factor: factor });
    var r = compare(env, factor, simStats(fast, factor), simStats(safe, factor), inp);
    r.fast.route = fast; r.safe.route = safe;
    return r;
  }

  // Test bench: many scenarios, simulation engine. Returns summary numbers and risk samples.
  function testBench(pressure, weight) {
    var ids = Object.keys(NODES), months = Object.keys(MONTHS), hoursList = [10, 13, 16, 19, 21], shifts = [3, 8];
    var n = 0, base = [], safe = [], extra = 0, dangerHours = 0, restPrompts = 0, oldRouteBarred = 0, oldRouteN = 0, cuts = 0;
    for (var a = 0; a < ids.length; a++) { for (var b = 0; b < ids.length; b++) {
      if (a === b) { continue; }
      for (var m = 0; m < months.length; m++) { for (var h = 0; h < hoursList.length; h++) { for (var s = 0; s < shifts.length; s++) {
        var inp = { from: ids[a], to: ids[b], month: months[m], hour: hoursList[h], hours: shifts[s], pressure: pressure, weight: weight, ignoreBan: false };
        var r = evaluate(inp);
        n++; base.push(r.fast.risk); safe.push(r.safe.risk); extra += r.extraWait; cuts += r.riskCut;
        if (r.env.hi >= 39) { dangerHours++; }
        if (r.restLevel !== 'low') { restPrompts++; }
        inp.ignoreBan = true;
        var old = evaluate(inp); oldRouteN++; if (old.fast.hwKm > 0) { oldRouteBarred++; }
      } } }
    } }
    function mean(x) { var t = 0; for (var i = 0; i < x.length; i++) { t += x[i]; } return t / x.length; }
    return { n: n, baseMean: mean(base), safeMean: mean(safe), meanExtra: extra / n, meanCut: cuts / n,
      dangerShare: dangerHours / n, restShare: restPrompts / n, oldBarredShare: oldRouteBarred / oldRouteN, base: base, safe: safe };
  }

  // ---------- SVG path helpers for the schematic map ----------
  function segment(e, fromId) {
    var A = NODES[e.a], B = NODES[e.b], t = fromId === e.a ? B : A;
    if (!e.bend) { return 'L ' + t.x + ' ' + t.y; }
    var dx = B.x - A.x, dy = B.y - A.y, len = Math.sqrt(dx * dx + dy * dy);
    return 'Q ' + ((A.x + B.x) / 2 + (-dy / len) * e.bend) + ' ' + ((A.y + B.y) / 2 + (dx / len) * e.bend) + ' ' + t.x + ' ' + t.y;
  }
  function edgePath(e) { return 'M ' + NODES[e.a].x + ' ' + NODES[e.a].y + ' ' + segment(e, e.a); }
  function routePath(route) {
    var d = 'M ' + NODES[route.nodes[0]].x + ' ' + NODES[route.nodes[0]].y;
    for (var i = 0; i < route.edges.length; i++) { d += ' ' + segment(route.edges[i], route.nodes[i]); }
    return d;
  }

  var api = {
    NODES: NODES, EDGES: EDGES, MONTHS: MONTHS, MONTH_NAMES: MONTH_NAMES, WEIGHTS: WEIGHTS, ROAD_RISK: ROAD_RISK, LIMIT: LIMIT,
    HANDLING_MIN: HANDLING_MIN, PROMPTS: PROMPTS, BANDS: BANDS, heatIndexC: heatIndexC, bandFor: bandFor, envFrom: envFrom,
    climate: climate, trafficFactor: trafficFactor, evaluate: evaluate, compare: compare, liveStats: liveStats, liveCost: liveCost,
    testBench: testBench, fmtTime: fmtTime, segment: segment, edgePath: edgePath, routePath: routePath, clamp: clamp
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.SafeETA = api; }
})(typeof self !== 'undefined' ? self : this);
