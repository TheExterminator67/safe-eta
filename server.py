#!/usr/bin/env python3
"""Safe ETA local server. Standard library only.

Serves the web app and a small API that brings in live data:
  /api/health      what is cached, so the page knows what to expect
  /api/weather     Open-Meteo hourly forecast for today (temperature, humidity)
  /api/geocode     place search (Nominatim, plus a built-in list of Abu Dhabi landmarks)
  /api/route       OSRM routes with alternatives, plus roads delivery bikes are barred from
  /api/walk        walking routes plus the buildings, trees and rest places around them
  /api/heat2025    a year of Abu Dhabi hourly weather turned into heat-index counts
  /api/survey      customer survey answers, saved to data/survey.csv

Every live call is cached to data/. If the network drops, the cache answers, and the page
falls back to its built-in simulation for anything that was never cached.
"""
import csv
import json
import math
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(ROOT, "web")
DATA = os.path.join(ROOT, "data")
UA = "SafeETA-school-demo/0.1 (student project; contact via school)"
BBOX = (24.15, 54.15, 24.70, 54.85)  # south, west, north, east: Abu Dhabi city region
LOCK = threading.Lock()
OFFLINE = "--offline" in sys.argv or os.environ.get("SAFE_ETA_OFFLINE") == "1"

# ---------------------------------------------------------------- helpers

def path(name):
    return os.path.join(DATA, name)

def read_json(name, default=None):
    try:
        with open(path(name), "r", encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default

def write_json(name, obj):
    os.makedirs(DATA, exist_ok=True)
    tmp = path(name + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f)
    os.replace(tmp, path(name))

def fetch(url, data=None, timeout=15):
    if OFFLINE:
        raise OSError("offline mode")
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
            "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]

def overpass(q, timeout=60):
    """Try each public Overpass server in turn (they often return 502/504 when busy), twice around."""
    last = None
    data = urllib.parse.urlencode({"data": q}).encode()
    for rnd in range(2):
        for url in OVERPASS:
            try:
                return fetch(url, data=data, timeout=timeout)
            except Exception as exc:  # noqa: BLE001
                last = exc
        time.sleep(1.5)
    raise RuntimeError("all Overpass servers failed (%s)" % last)

def haversine_m(lat1, lon1, lat2, lon2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))

# ---------------------------------------------------------------- heat index (same formula as the web app)

def heat_index_c(tc, rh):
    t = tc * 9 / 5 + 32
    if t < 80:
        return tc
    hi = (-42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh
          - 0.00683783 * t * t - 0.05481717 * rh * rh + 0.00122874 * t * t * rh
          + 0.00085282 * t * rh * rh - 0.00000199 * t * t * rh * rh)
    if rh < 13 and 80 <= t <= 112:
        hi -= ((13 - rh) / 4) * math.sqrt((17 - abs(t - 95)) / 17)
    elif rh > 85 and 80 <= t <= 87:
        hi += ((rh - 85) / 10) * ((87 - t) / 5)
    return (hi - 32) * 5 / 9

# ---------------------------------------------------------------- weather

def api_weather(q):
    lat = float(q.get("lat", ["24.4539"])[0])
    lon = float(q.get("lon", ["54.3773"])[0])
    hour = int(q.get("hour", ["13"])[0])
    key = "weather_%.2f_%.2f" % (lat, lon)
    cache = read_json("weather_cache.json", {})
    entry = cache.get(key)
    today = time.strftime("%Y-%m-%d", time.gmtime(time.time() + 4 * 3600))  # Asia/Dubai is UTC+4
    if not entry or entry.get("fetched_at", 0) < time.time() - 900 or entry.get("date") != today:
        url = ("https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f"
               "&hourly=temperature_2m,relative_humidity_2m&timezone=Asia%%2FDubai&forecast_days=1" % (lat, lon))
        try:
            j = fetch(url)
            entry = {"fetched_at": time.time(), "date": today,
                     "temp": j["hourly"]["temperature_2m"], "rh": j["hourly"]["relative_humidity_2m"]}
            with LOCK:
                cache[key] = entry
                write_json("weather_cache.json", cache)
        except Exception as exc:  # noqa: BLE001
            if not entry:
                raise RuntimeError("weather unavailable: %s" % exc)
            entry = dict(entry, stale=True)
    h = max(0, min(23, hour))
    return {"temp": entry["temp"][h], "rh": entry["rh"][h], "source": "open-meteo",
            "date": entry.get("date"), "stale": bool(entry.get("stale"))}

# ---------------------------------------------------------------- geocoding

def gazetteer():
    return read_json("gazetteer.json", [])

def api_geocode(q):
    text = (q.get("q", [""])[0] or "").strip()
    if not text:
        return {"results": gazetteer()[:8], "source": "landmarks"}
    low = text.lower()
    out = [dict(g, source="landmarks") for g in gazetteer() if low in g["name"].lower()]
    try:
        url = ("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=ae"
               "&viewbox=%f,%f,%f,%f&bounded=1&q=%s" % (BBOX[1], BBOX[2], BBOX[3], BBOX[0], urllib.parse.quote(text)))
        for item in fetch(url, timeout=8):
            out.append({"name": item.get("display_name", text).split(", United Arab Emirates")[0],
                        "lat": float(item["lat"]), "lon": float(item["lon"]), "source": "nominatim"})
    except Exception:  # noqa: BLE001
        pass
    return {"results": out[:8], "source": "nominatim" if any(o["source"] == "nominatim" for o in out) else "landmarks"}

# ---------------------------------------------------------------- restricted roads (120 km/h and above)

_RESTRICTED = {"grid": None, "loaded": False}
CELL = 0.0005  # about 55 m

def _densify(coords, step_m=20.0):
    out = []
    for i in range(len(coords) - 1):
        (la1, lo1), (la2, lo2) = coords[i], coords[i + 1]
        d = haversine_m(la1, lo1, la2, lo2)
        n = max(1, int(d // step_m))
        for k in range(n):
            f = k / n
            out.append((la1 + (la2 - la1) * f, lo1 + (lo2 - lo1) * f))
    out.append(coords[-1])
    return out

def _build_grid(ways):
    grid = {}
    for way in ways:
        for la, lo in _densify([tuple(p) for p in way]):
            grid.setdefault((int(la / CELL), int(lo / CELL)), []).append((la, lo))
    return grid

def fetch_restricted():
    """Ways tagged 120 km/h or more, from OpenStreetMap through the Overpass API. Cached to data/restricted.json."""
    q = ('[out:json][timeout:60];way["highway"~"^(motorway|trunk)$"]["maxspeed"~"^(120|130|140)"](%f,%f,%f,%f);out geom;' % BBOX)
    j = overpass(q, timeout=90)
    ways = []
    for el in j.get("elements", []):
        geom = el.get("geometry")
        if geom and len(geom) > 1:
            ways.append([[p["lat"], p["lon"]] for p in geom])
    write_json("restricted.json", {"fetched_at": time.time(), "ways": ways})
    return ways

def restricted_grid():
    with LOCK:
        if _RESTRICTED["loaded"]:
            return _RESTRICTED["grid"]
        cached = read_json("restricted.json")
        ways = cached["ways"] if cached else None
        if ways is None:
            try:
                ways = fetch_restricted()
            except Exception:  # noqa: BLE001
                ways = None
        _RESTRICTED["grid"] = _build_grid(ways) if ways else None
        _RESTRICTED["loaded"] = ways is not None
        return _RESTRICTED["grid"]

def near_restricted(grid, la, lo, radius_m=25.0):
    cx, cy = int(la / CELL), int(lo / CELL)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for (pa, po) in grid.get((cx + dx, cy + dy), ()):
                if haversine_m(la, lo, pa, po) <= radius_m:
                    return True
    return False

def flag_route(coords, grid):
    """Walk the route; return restricted km and the polylines that lie on restricted roads."""
    spans, cur, total = [], [], 0.0
    for i in range(len(coords) - 1):
        a, b = coords[i], coords[i + 1]
        seg = haversine_m(a[0], a[1], b[0], b[1])
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if near_restricted(grid, mid[0], mid[1]):
            total += seg
            if not cur:
                cur = [a]
            cur.append(b)
        elif cur:
            spans.append(cur)
            cur = []
    if cur:
        spans.append(cur)
    return total / 1000.0, spans

# ---------------------------------------------------------------- routing

OSRM_BASES = ["https://router.project-osrm.org/route/v1/driving/", "https://routing.openstreetmap.de/routed-car/route/v1/driving/"]

def osrm_url(lat1, lon1, lat2, lon2, exclude=None, base=None, alts="true"):
    u = ((base or OSRM_BASES[0]) + "%f,%f;%f,%f" % (lon1, lat1, lon2, lat2)
         + "?alternatives=%s&overview=full&geometries=geojson&steps=true" % alts)
    if exclude:
        u += "&exclude=" + exclude
    return u

def osrm_fetch(lat1, lon1, lat2, lon2, exclude=None):
    """Try each public OSRM server, with and without alternatives; a 400 from one setup is not the end."""
    last = None
    for base in OSRM_BASES:
        for alts in ("true", "false"):
            try:
                j = fetch(osrm_url(lat1, lon1, lat2, lon2, exclude, base, alts), timeout=20)
                if j.get("code") == "Ok":
                    return j
                last = RuntimeError("routing: %s" % j.get("code"))
            except Exception as exc:  # noqa: BLE001
                last = exc
    raise last or RuntimeError("routing failed")

def parse_route(rt):
    coords = [[c[1], c[0]] for c in rt["geometry"]["coordinates"]]
    inter, ref_km, ref_spans = 0, 0.0, []
    for leg in rt.get("legs", []):
        for step in leg.get("steps", []):
            inter += len(step.get("intersections", []))
            if re.match(r"^E\s?\d+", step.get("ref") or ""):
                ref_km += step.get("distance", 0) / 1000.0
                ref_spans.append([[c[1], c[0]] for c in step["geometry"]["coordinates"]])
    return {"distance_km": rt["distance"] / 1000.0, "duration_min": rt["duration"] / 60.0,
            "intersections": inter, "coords": coords, "ref_km": ref_km, "ref_spans": ref_spans}

def api_route(q):
    lat1, lon1 = [float(x) for x in q["from"][0].split(",")]
    lat2, lon2 = [float(x) for x in q["to"][0].split(",")]
    key = "%.4f,%.4f>%.4f,%.4f" % (lat1, lon1, lat2, lon2)
    cache = read_json("route_cache.json", {})
    routes, excluded_ok, stale = [], False, False
    try:
        main = osrm_fetch(lat1, lon1, lat2, lon2)
        routes = [parse_route(r) for r in main["routes"]]
        try:  # many OSRM servers can route without motorways; use it when available
            ex = osrm_fetch(lat1, lon1, lat2, lon2, "motorway")
            if ex.get("code") == "Ok":
                extra = parse_route(ex["routes"][0])
                extra["note"] = "motorway excluded"
                routes.append(extra)
                excluded_ok = True
        except Exception:  # noqa: BLE001
            pass
        grid = restricted_grid()
        for r in routes:
            if grid:
                r["restricted_km"], r["restricted_spans"] = flag_route(r["coords"], grid)
                r["restricted_source"] = "OpenStreetMap maxspeed tags"
            else:
                r["restricted_km"], r["restricted_spans"] = r["ref_km"], r["ref_spans"]
                r["restricted_source"] = "estimate from E-road numbers"
            r.pop("ref_km", None)
            r.pop("ref_spans", None)
        with LOCK:
            cache = read_json("route_cache.json", {})
            cache[key] = {"routes": routes, "excluded_ok": excluded_ok}
            write_json("route_cache.json", cache)
    except Exception as exc:  # noqa: BLE001
        hit = cache.get(key)
        if not hit:
            raise RuntimeError("routing unavailable: %s" % exc)
        routes, excluded_ok, stale = hit["routes"], hit["excluded_ok"], True
    return {"routes": routes, "source": "osrm", "stale": stale, "motorway_excluded_route": excluded_ok}


# ---------------------------------------------------------------- walking: foot routes plus what is around them (buildings, trees, places to rest)

FOOT = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/"
MAX_WALK_KM = 4.0

def _num(v):
    m = re.match(r"\s*([0-9]+(?:\.[0-9]+)?)", v or "")
    return float(m.group(1)) if m else None

def _foot_routes(pts, alternatives=False):
    coord = ";".join("%f,%f" % (lo, la) for la, lo in pts)
    url = FOOT + coord + "?overview=full&geometries=geojson&alternatives=%s" % ("true" if alternatives else "false")
    j, last = None, None
    for attempt in range(3):
        try:
            j = fetch(url, timeout=20)
            break
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.0 + attempt)
    if j is None:
        raise RuntimeError("foot routing unavailable: %s" % last)
    if j.get("code") != "Ok":
        raise RuntimeError("foot routing: %s" % j.get("code"))
    return [{"coords": [[c[1], c[0]] for c in r["geometry"]["coordinates"]], "distance_km": r["distance"] / 1000.0,
             "duration_min": r["duration"] / 60.0} for r in j["routes"]]

def _candidates(a, b):
    """Shortest foot route, its alternatives, and routes bent through a point to each side of the straight line."""
    out = _foot_routes([a, b], True)
    base = min(r["distance_km"] for r in out)
    dla, dlo = b[0] - a[0], b[1] - a[1]
    kx = math.cos(math.radians(a[0]))
    ln = math.hypot(dla, dlo * kx) or 1e-9
    nla, nlo = -dlo * kx / ln, dla / ln / kx          # unit vector at right angles, in degrees
    for f, off in ((0.5, 0.0025), (0.5, -0.0025), (0.33, 0.0035), (0.67, -0.0035)):
        via = (a[0] + dla * f + nla * off, a[1] + dlo * f + nlo * off)
        try:
            for r in _foot_routes([a, via, b]):
                if r["distance_km"] <= base * 1.6 and all(abs(r["distance_km"] - o["distance_km"]) > 0.02 for o in out):
                    out.append(r)
        except Exception:  # noqa: BLE001
            pass
        time.sleep(0.25)
    return out[:7]

def _features(bbox):
    s, w, n, e = bbox
    bb = "(%f,%f,%f,%f)" % (s, w, n, e)
    q = ('[out:json][timeout:60];('
         'way["building"]%s;way["covered"="yes"]%s;way["tunnel"="building_passage"]%s;way["highway"]["covered"]%s;way["building:part"]%s;'
         'node["natural"="tree"]%s;way["natural"="tree_row"]%s;'
         'node["amenity"~"^(bench|shelter|cafe|restaurant|fast_food|drinking_water|library|place_of_worship)$"]%s;'
         'node["shop"~"^(mall|supermarket|convenience)$"]%s;way["shop"="mall"]%s;way["leisure"="park"]%s;'
         ');out geom tags;') % ((bb,) * 11)
    j = overpass(q, timeout=90)
    bld, cov, trees, ref, with_h = [], [], [], [], 0
    for el in j.get("elements", []):
        t = el.get("tags", {})
        geom = el.get("geometry")
        pts = [[round(p["lat"], 5), round(p["lon"], 5)] for p in geom] if geom else None
        if el["type"] == "way" and pts and len(pts) > 1:
            if "building" in t or "building:part" in t:
                h = _num(t.get("height"))
                if h is None and _num(t.get("building:levels")):
                    h = _num(t.get("building:levels")) * 3.2
                real = h is not None
                with_h += 1 if real else 0
                if len(pts) >= 4:
                    bld.append({"h": round(h if real else 12.0, 1), "p": pts[:-1], "real": real})
                if t.get("shop") == "mall":
                    ref.append({"lat": pts[0][0], "lon": pts[0][1], "type": "mall"})
            elif t.get("covered") == "yes" or t.get("tunnel") == "building_passage":
                cov.append(pts)
            elif t.get("natural") == "tree_row":
                trees.extend(pts)
            elif t.get("leisure") == "park":
                ref.append({"lat": pts[0][0], "lon": pts[0][1], "type": "park"})
        elif el["type"] == "node":
            la, lo = round(el["lat"], 5), round(el["lon"], 5)
            if t.get("natural") == "tree":
                trees.append([la, lo])
            else:
                kind = t.get("amenity") or t.get("shop") or "place"
                ref.append({"lat": la, "lon": lo, "type": "bench" if kind == "bench" else ("shelter" if kind == "shelter" else ("water" if kind == "drinking_water" else "cool")) })
    return {"buildings": bld, "covered": cov, "trees": trees, "refuges": ref, "buildings_with_height": with_h}

def api_walk(q):
    la1, lo1 = [float(x) for x in q["from"][0].split(",")]
    la2, lo2 = [float(x) for x in q["to"][0].split(",")]
    if haversine_m(la1, lo1, la2, lo2) > MAX_WALK_KM * 1000:
        raise RuntimeError("walking mode is for trips under %d km" % MAX_WALK_KM)
    key = "%.4f,%.4f>%.4f,%.4f" % (la1, lo1, la2, lo2)
    cache = read_json("walk_cache.json", {})
    stale = False
    try:
        routes = _candidates((la1, lo1), (la2, lo2))
        lats = [c[0] for r in routes for c in r["coords"]]
        lons = [c[1] for r in routes for c in r["coords"]]
        pad = 0.0013  # about 140 m: enough for long shadows at low sun
        degraded = None
        try:
            feats = _features((min(lats) - pad, min(lons) - pad, max(lats) + pad, max(lons) + pad))
            if len(feats["buildings"]) > 6000:
                feats["buildings"] = feats["buildings"][:6000]
        except Exception as exc:  # noqa: BLE001
            feats = {"buildings": [], "covered": [], "trees": [], "refuges": [], "buildings_with_height": 0}
            degraded = "Shade and rest-place data could not be loaded (%s). The routes are real, but shade is unknown." % exc
        out = {"routes": routes, "features": feats}
        if not degraded:
            with LOCK:
                cache = read_json("walk_cache.json", {})
                cache[key] = out
                write_json("walk_cache.json", cache)
    except Exception as exc:  # noqa: BLE001
        out = cache.get(key)
        if not out:
            raise RuntimeError("walking data unavailable: %s" % exc)
        stale = True
        degraded = None
    f = out["features"]
    nb = len(f["buildings"])
    quality = {"buildings": nb, "with_height": f.get("buildings_with_height", 0), "trees": len(f["trees"]), "rest_places": len(f["refuges"]), "covered": len(f["covered"])}
    return {"routes": out["routes"], "features": f, "quality": quality, "stale": stale, "degraded": degraded}

# ---------------------------------------------------------------- a year of heat (own dataset)

def api_heat2025(_q):
    cached = read_json("heat2025.json")
    if cached:
        return cached
    url = ("https://archive-api.open-meteo.com/v1/archive?latitude=24.4539&longitude=54.3773"
           "&start_date=2025-01-01&end_date=2025-12-31&hourly=temperature_2m,relative_humidity_2m&timezone=Asia%2FDubai")
    j = fetch(url, timeout=60)
    times, temps, hums = j["hourly"]["time"], j["hourly"]["temperature_2m"], j["hourly"]["relative_humidity_2m"]
    months = [{"month": m + 1, "hours": 0, "danger_plus": 0, "extreme": 0} for m in range(12)]
    total = danger = extreme = 0
    for t, te, rh in zip(times, temps, hums):
        if te is None or rh is None:
            continue
        hour = int(t[11:13])
        if hour < 11 or hour > 21:
            continue
        m = months[int(t[5:7]) - 1]
        hi = heat_index_c(te, rh)
        m["hours"] += 1
        total += 1
        if hi >= 39:
            m["danger_plus"] += 1
            danger += 1
        if hi >= 51:
            m["extreme"] += 1
            extreme += 1
    out = {"year": 2025, "delivery_hours": total, "danger_plus": danger, "extreme": extreme, "months": months,
           "source": "Open-Meteo historical archive, Abu Dhabi city point, hours 11:00 to 21:59", "fetched_at": time.time()}
    write_json("heat2025.json", out)
    return out

# ---------------------------------------------------------------- survey

SURVEY_FIELDS = ["time", "frequency", "concern", "wait_minutes"]

def api_survey_get():
    rows = []
    try:
        with open(path("survey.csv"), newline="", encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
    except OSError:
        pass
    return {"rows": rows}

def api_survey_post(body):
    row = {"time": time.strftime("%Y-%m-%d %H:%M", time.gmtime(time.time() + 4 * 3600)),
           "frequency": str(body.get("frequency", ""))[:20], "concern": str(body.get("concern", ""))[:20],
           "wait_minutes": str(body.get("wait_minutes", ""))[:5]}
    os.makedirs(DATA, exist_ok=True)
    new = not os.path.exists(path("survey.csv"))
    with LOCK:
        with open(path("survey.csv"), "a", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=SURVEY_FIELDS)
            if new:
                w.writeheader()
            w.writerow(row)
    return api_survey_get()

# ---------------------------------------------------------------- http

def api_health(_q):
    return {"ok": True, "offline_mode": OFFLINE,
            "cached": {"restricted_roads": os.path.exists(path("restricted.json")),
                       "heat2025": os.path.exists(path("heat2025.json")),
                       "routes": len(read_json("route_cache.json", {}))}}

GET_ROUTES = {"/api/health": api_health, "/api/weather": api_weather, "/api/geocode": api_geocode,
              "/api/route": api_route, "/api/heat2025": api_heat2025, "/api/walk": api_walk}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=WEB, **k)

    def _json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == "/api/survey":
            return self._json(200, api_survey_get())
        fn = GET_ROUTES.get(u.path)
        if fn:
            try:
                return self._json(200, fn(urllib.parse.parse_qs(u.query)))
            except Exception as exc:  # noqa: BLE001
                return self._json(502, {"error": str(exc)})
        return super().do_GET()

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if u.path != "/api/survey":
            return self._json(404, {"error": "not found"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            return self._json(200, api_survey_post(json.loads(self.rfile.read(n) or b"{}")))
        except Exception as exc:  # noqa: BLE001
            return self._json(400, {"error": str(exc)})

    def log_message(self, fmt, *args):
        try:
            if "/api/" in str(args[0] if args else ""):
                sys.stderr.write("  %s\n" % (fmt % args))
        except Exception:  # noqa: BLE001
            pass

def main():
    port = int(os.environ.get("PORT", "8765"))
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    url = "http://127.0.0.1:%d/" % port
    print("Safe ETA is running at " + url + ("  (offline mode)" if OFFLINE else ""))
    print("Press Ctrl+C to stop.")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")

if __name__ == "__main__":
    main()
