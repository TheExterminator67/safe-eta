# Safe ETA, version 0.1

Heat-aware routing for people who move outdoors in Abu Dhabi. One idea: navigation optimises time and ignores the body.

- **Riders tab:** delivery riders. Compares a speed-first promise and route with a safer, heat-aware one.
- **Walkers tab:** older people, people with reduced mobility, children, anyone on foot. Uses the sun's position and the shadows of buildings, trees and covered walkways to find a slightly longer, shadier route with places to rest, set to the person's age and heat sensitivity.

## Run it (needs Python 3.8 or newer, nothing to install)

Windows: double-click `run.bat`. Mac: double-click `run.command` (first time: right-click, Open). Linux: `./run.sh`.
Or in a terminal: `python server.py`. Your browser opens at http://127.0.0.1:8765.

## Before the pitch (on the laptop you will present from, with internet)

1. `python check_live.py` tests every live source and prints PASS or FAIL for each.
2. `python check_live.py --warm` also saves the restricted-road map, the 2025 weather and routes between the demo places, so the demo still works if the venue Wi-Fi fails.
3. Open the app, check the data chip at the top right says "Live data", and click each example scenario once.
4. Record a backup video of the demo.

Live data was not testable where this was built, so step 1 matters. If a source fails, the app tells you on screen and falls back (typical monthly weather, saved routes, or the built-in simulation).

## What is real and what is not

- Real: walking routes and the buildings, trees and rest places around them (OpenStreetMap), the sun's position (computed), routes (OSRM on OpenStreetMap), weather (Open-Meteo), 120 km/h roads (OpenStreetMap `maxspeed` tags), a year of 2025 heat data.
- Modelled: the risk score. Its weights (heat 0.30, fatigue 0.20, road exposure 0.25, deadline pressure 0.25) are placeholders, not trained on accident data. Say so when asked.
- Walking data quality: OpenStreetMap does not have a height for every building (assumed 12 m when missing), and trees and benches are incomplete. The Walkers tab shows how much data it found. Step-free access and kerbs are not in the model except in the invented demo district.
- Not done: nobody on the platform side has seen this, and no rider has checked it. The Arabic, Urdu and Hindi rider messages are drafts for a native speaker to check.
- The test bench runs on a schematic network, not on real roads.

## Evidence tab

- Heat 2025: your own dataset analysis (needs live mode or `--warm`). `heat_analysis.py` does the same thing as a standalone script.
- Interview notes (Evidence tab): talk to one older person or someone who walks outside, for example a relative, using the six questions. This counts as your own evidence in the brief.
- Customer survey: enter only real answers from real people. Ten or more are needed by the brief. In live mode answers are saved to `data/survey.csv`.

## Files

`server.py` local server and API. `check_live.py` source check and offline warm-up. `web/` the app. `data/` caches and the landmark list.
No simulation values or test answers are saved in this folder.

## Website and live mode

The `web/` folder is a static site. On GitHub Pages it runs in **simulation mode**: an invented district with the real sun position, so it always works and is safe to share.
**Live mode** (real Abu Dhabi map, real routes, live weather) needs the small local server because browsers cannot call every data service directly:

    python3 server.py        # then open http://127.0.0.1:8765
    python3 check_live.py    # checks each data service (add --warm to pre-cache)

To publish the website: push this repo to GitHub, then Settings > Pages > Source: GitHub Actions. The included workflow deploys `web/` on every push to `main`.
