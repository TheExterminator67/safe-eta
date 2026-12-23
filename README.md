# Darb (درب)

The shortest walk is not always the safe one. Darb finds the walk in Abu Dhabi with more shade, places to rest and no stairs, for People of Determination and anyone who feels the heat first.

**Website:** https://theexterminator67.github.io/safe-eta/

## How it works

1. **Reads the city.** Streets, footpaths, crossings, buildings, trees and rest places from OpenStreetMap.
2. **Casts the shadows.** The sun's position for that place, day and hour (NOAA formula), and the shadow of every building.
3. **Weighs the walk for the person.** Darb's own route finder (`web/streets.js`) builds a walking graph and trades a little distance for a lot of shade, using the person's pace, rests, stairs and sensitivity to heat.

Everything runs in the browser. There is no server and no account, and nothing about the person is uploaded.

## Does it work?

600 simulated walks: 200 real trips in central Abu Dhabi, in July, at 10 am, 2 pm and 4 pm, for someone who walks slowly. The results and the full table are on the website (`data/real-walks.json`, `data/real-walks.csv`) and are made by `tools/real-walks.js`. These are simulations on the real map, not tests with people.

## What is real and what is not

- **Real:** streets, buildings, trees, rest places, weather.
- **Calculated:** the sun's position and the shade on each part of a route.
- **Estimated:** building heights missing from the map (12 m is assumed), walking speeds, and the heat strain score. Its weights (heat 0.35, sun 0.35, gap between rests 0.15, duration 0.15) are placeholders.
- **Not yet:** kerbs, ramps and some stairs are not mapped, so Darb avoids every staircase on the map but cannot promise a step-free walk.
- The Arabic, Urdu and Hindi messages need a check by native speakers. The sample health documents are fictional.

## Files

| File | What it does |
|---|---|
| `web/index.html`, `landing.css`, `landing.js` | Front page |
| `web/app.html`, `style.css`, `app.js` | The app |
| `web/streets.js` | Route finder and map reader |
| `web/walk.js`, `web/logic.js` | Sun, shadows, heat |
| `web/sw.js` | Works without internet |
| `tools/build-data.js` | Saves the walking map of central Abu Dhabi during publishing |
| `tools/real-walks.js` | Makes the 600-walk dataset |

Every push to `main` publishes `web/` through `.github/workflows/pages.yml`. To run it locally: `python3 server.py`, then open http://127.0.0.1:8765.

Map data © OpenStreetMap contributors (ODbL). Fonts: Alexandria and Atkinson Hyperlegible (SIL OFL). Maps: Leaflet.
