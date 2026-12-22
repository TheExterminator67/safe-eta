# Safe ETA

A walking planner for Abu Dhabi. Navigation optimises time and ignores the body, so the shortest walk can be the one in full sun. Safe ETA follows the sun, the shadows of buildings, trees and covered walkways, and the places to rest, then picks a slightly longer route that fits the person walking (older adult, reduced mobility, child, adult).

**Website:** https://theexterminator67.github.io/safe-eta/

## How it works

The whole app runs in the browser. It asks public services directly:

| What | Source |
|---|---|
| Map | OpenStreetMap, CARTO tiles, Leaflet |
| Walking routes | routing.openstreetmap.de (foot profile) |
| Buildings, trees, benches, shelters | OpenStreetMap via the Overpass API |
| Weather | Open-Meteo (or a typical monthly profile) |
| Sun position | NOAA algorithm, computed in the browser |
| Place search | Nominatim, plus a short list of landmarks |

If the live services cannot be reached, the **Demo district** example works with no internet (invented buildings, real sun). Walks you have planned once are saved in the browser, so they reload offline.

## Run it locally (optional)

Needs Python 3.8 or newer. Windows: `run.bat`. Mac: `run.command`. Linux: `./run.sh`. Or `python3 server.py`, then open http://127.0.0.1:8765.

## Before the pitch

1. On the laptop you will present from, open the site while online and click each example once.
2. Check the chip at the top right says "Live map data".
3. Record a backup video of the demo.

## What is real and what is not

- Real: routes, buildings, trees, benches, weather, sun position.
- Estimated: the strain score. Its weights (heat 0.35, sun 0.35, gap between rest places 0.15, duration 0.15), the walking paces and the sun's added heat are placeholders.
- OpenStreetMap often has no building height (12 m is assumed) and rarely records steps, so live routes cannot promise step-free. The app shows how much data it found.
- The Arabic, Urdu and Hindi messages are drafts for a native speaker to check.
- The Evidence page test bench runs on an invented district.

## Files

`web/` is the app (`index.html`, `style.css`, `app.js`, `logic.js`, `walk.js`, `vendor/leaflet`). `server.py` is a tiny static server. `.github/workflows/pages.yml` publishes `web/` to GitHub Pages on every push to `main`.
