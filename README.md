# DARB (درب, "path")

DARB plans walks in Abu Dhabi around shade, places to rest, stairs and the person walking. It is for People of Determination, older adults and anyone the heat hits first.

**Website:** https://theexterminator67.github.io/safe-eta/ (`main` publishes there automatically)

## What it does

1. **Choose what helps you** on the first screen: wheelchair, cane or walker, blind, low vision, colour blind, deaf or hard of hearing, simple directions, tires easily in heat. Each choice changes the route or the screen, and can be undone.
2. **Say or type where to go.** DARB shows at most two walks: DARB (less sun) and Fastest.
3. **Set limits if you want:** most minutes in direct sun, longest gap between rests, longest walk. They are checked before anything is ranked. A walk that breaks one can be viewed but not started, and DARB never loosens a limit by itself.
4. **If nothing fits, it says so** and offers one next step first, such as a later start.
5. **Walk** with spoken, written, vibrating or flashing turns, by GPS or as a preview.

## Files

| File | What it does |
|---|---|
| `web/index.html`, `landing.css`, `landing.js` | Front page |
| `web/app.html`, `planner.css`, `planner.js`, `words.js` | The app, and every sentence in English and Arabic |
| `web/plan.js` | Limits planner: measures each walk as a range, then fits / over / cannot verify |
| `web/streets.js`, `walk.js`, `logic.js` | Street graph and route finder, sun and shadows, heat |
| `web/needs.js`, `needs-model.js` | Reads "tell DARB in your own words" on the device |
| `web/crop.js` | One bundled neighbourhood, so the demo works with no internet |
| `web/classic.html`, `app.js`, `style.css`, `health.js` | The earlier version, unchanged except for the logo |
| `ml/` | Training data, training script, simple baseline, held-out test and results for the needs reader |
| `brand/` | Logo files |
| `tools/` | Saves the street map while publishing, and makes the 600-walk dataset. `tools/city/` works out the City 2056 page |

Everything runs in the browser. There is no server, no account and no key needed. What a person types, says or uploads about their needs is not sent anywhere by DARB. The browser's own speech service may send audio to its maker. Searching for a place outside the built-in list sends that search to OpenStreetMap Nominatim.

## Tests

- `node tests/plan.test.js`: the planner.
- `python3 -m http.server -d web 8771`, then `python3 tests/ui.test.py path/to/axe.min.js`: the app in a real browser.
- `python3 ml/train.py`: trains and scores the needs reader. `node ml/baseline.js`: the keyword rules it is compared with.

## What is real and what is not

- **Real:** streets, buildings, trees, rest places and the forecast.
- **Calculated:** the sun's position and the shade along each walk. Shown as a range.
- **Assumed:** 12 m for buildings with no height on the map (about two thirds of them), walking speeds, and the heat strain weights.
- **Not on the map:** most kerbs and ramps, and most sidewalks. DARB avoids mapped stairs and says it cannot confirm a step-free walk.
- **Not tested yet:** with disabled people, outdoors with GPS, or with VoiceOver and TalkBack. The Arabic, Urdu and Hindi need a check by native speakers.
- The needs reader was trained on made-up sentences. Its score is on 87 other made-up sentences, not on real users.
- The health documents in `web/samples` are fictional.

Map data © OpenStreetMap contributors (ODbL). Weather: Open-Meteo. Fonts: Alexandria and Atkinson Hyperlegible (SIL OFL). Maps: Leaflet.
## Offline before a demo

Open the examples once from `run.command` while online. The streets and map pictures you saw are then kept on that computer and still open with no internet.
