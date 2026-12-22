#!/usr/bin/env python3
"""Run this on the laptop you will present from, with internet, before the pitch.

  python check_live.py          tests every live source and prints PASS or FAIL for each
  python check_live.py --warm   also downloads and caches everything the demo needs offline:
                                restricted roads, a year of heat data, and routes between the demo landmarks
"""
import itertools
import sys
import time

import server

WARM = "--warm" in sys.argv

def check(name, fn):
    t0 = time.time()
    try:
        out = fn()
        print("PASS  %-26s %4.1fs  %s" % (name, time.time() - t0, out))
        return True
    except Exception as exc:  # noqa: BLE001
        print("FAIL  %-26s %4.1fs  %s" % (name, time.time() - t0, exc))
        return False

def weather():
    w = server.api_weather({"lat": ["24.4539"], "lon": ["54.3773"], "hour": ["13"]})
    return "%.1f C, %.0f%% humidity at 13:00 today" % (w["temp"], w["rh"])

def geocode():
    g = server.api_geocode({"q": ["Yas Mall"]})
    return "%d results, source %s" % (len(g["results"]), g["source"])

def route():
    r = server.api_route({"from": ["24.4885,54.6075"], "to": ["24.4756,54.3320"]})
    return "%d routes, best %.1f km, %.0f min (restricted from: %s)" % (
        len(r["routes"]), r["routes"][0]["distance_km"], r["routes"][0]["duration_min"], r["routes"][0]["restricted_source"])

def restricted():
    ways = server.fetch_restricted()
    server._RESTRICTED["loaded"] = False
    return "%d ways tagged 120 km/h or more cached" % len(ways)

def walk():
    w = server.api_walk({"from": ["24.4760,54.3226"], "to": ["24.4756,54.3320"]})
    q = w["quality"]
    return "%d routes, %d buildings (%d with a height tag), %d trees, %d places to rest" % (len(w["routes"]), q["buildings"], q["with_height"], q["trees"], q["rest_places"])

def heat():
    h = server.api_heat2025({})
    return "%d of %d delivery hours at heat index danger or worse" % (h["danger_plus"], h["delivery_hours"])

def main():
    results = [check("weather (Open-Meteo)", weather), check("place search (Nominatim)", geocode),
               check("restricted roads (Overpass)", restricted), check("routing (OSRM)", route), check("walking data (foot + OSM)", walk)]
    if WARM:
        results.append(check("2025 heat data (archive)", heat))
        pts = [g for g in server.gazetteer() if g["name"] in (
            "Yas Mall", "Corniche, Abu Dhabi", "Al Reem Island", "Khalifa City", "Saadiyat Island (Louvre Abu Dhabi)",
            "Mussafah", "Masdar City", "MBZUAI, Masdar City")]
        n = 0
        for a, b in itertools.permutations(pts, 2):
            try:
                server.api_route({"from": ["%f,%f" % (a["lat"], a["lon"])], "to": ["%f,%f" % (b["lat"], b["lon"])]})
                n += 1
            except Exception:  # noqa: BLE001
                pass
            time.sleep(0.4)
        print("INFO  cached %d demo routes for offline use" % n)
        try:
            server.api_walk({"from": ["24.4760,54.3226"], "to": ["24.4756,54.3320"]})
            print("INFO  cached the walking demo (Marina Mall to the Corniche)")
        except Exception as exc:  # noqa: BLE001
            print("WARN  could not cache the walking demo: %s" % exc)
    print()
    if all(results):
        print("Everything works. Start the app with: python server.py")
    else:
        print("Some sources failed. The app still runs: anything that fails falls back to its simulation, and says so on screen.")

if __name__ == "__main__":
    main()
