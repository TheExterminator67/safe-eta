"""Abu Dhabi delivery-hour heat analysis (own-dataset evidence).

Run on your laptop (needs internet):  python heat_analysis.py
Source: Open-Meteo historical archive (free, no key). Cite it on the slide.
"""
import json
import sys
import urllib.request

URL = (
    "https://archive-api.open-meteo.com/v1/archive?latitude=24.4539&longitude=54.3773"
    "&start_date=2025-01-01&end_date=2025-12-31"
    "&hourly=temperature_2m,relative_humidity_2m&timezone=Asia%2FDubai"
)

def heat_index_c(temp_c, rh):
    """NWS Rothfusz heat index. Returns deg C. Below ~27 C it is just the air temp."""
    t = temp_c * 9 / 5 + 32
    if t < 80:
        return temp_c
    hi = (-42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh
          - 0.00683783 * t * t - 0.05481717 * rh * rh + 0.00122874 * t * t * rh
          + 0.00085282 * t * rh * rh - 0.00000199 * t * t * rh * rh)
    if rh < 13 and 80 <= t <= 112:
        hi -= ((13 - rh) / 4) * (((17 - abs(t - 95)) / 17) ** 0.5)
    elif rh > 85 and 80 <= t <= 87:
        hi += ((rh - 85) / 10) * ((87 - t) / 5)
    return (hi - 32) * 5 / 9

def main(path=None):
    if path:
        data = json.load(open(path))
    else:
        data = json.load(urllib.request.urlopen(URL, timeout=60))
    times = data["hourly"]["time"]
    temps = data["hourly"]["temperature_2m"]
    hums = data["hourly"]["relative_humidity_2m"]

    # NWS heat-index bands (deg C): caution 27, extreme caution 32, danger 39, extreme danger 51
    bands = [("extreme danger (51C+)", 51), ("danger (39C+)", 39),
             ("extreme caution (32C+)", 32), ("caution (27C+)", 27)]
    total_hours = 0                 # delivery hours = 11:00 to 21:59 local
    counts = {}
    for name, _ in bands:
        counts[name] = 0
    midday = 0                      # 12:00-15:59 hours at danger or worse
    for i in range(len(times)):
        if temps[i] is None or hums[i] is None:
            continue
        hour = int(times[i][11:13])
        if hour < 11 or hour > 21:
            continue
        total_hours += 1
        hi = heat_index_c(temps[i], hums[i])
        for name, limit in bands:
            if hi >= limit:
                counts[name] += 1
                break
        if 12 <= hour <= 15 and hi >= 39:
            midday += 1
    print("Delivery hours analysed (11:00-21:59, 2025):", total_hours)
    for name, _ in bands:
        share = 100 * counts[name] / total_hours
        print(f"  {name}: {counts[name]} h ({share:.1f}%)")
    print("Hours 12:00-15:59 at 'danger' or worse:", midday)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else None)
