"""Rebuild the February 2026 New York Fed Outcomes by Major release (2024 ACS)."""
import csv
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

url = "https://www.newyorkfed.org/medialibrary/research/interactives/data/college-labor-market/college-labor-outcomes-by-major-data.csv"
expected = "f3eedbdbdb7683bff6caad9d8c2d9772250626378e47b44f01801994b4666495"
with urlopen(url, timeout=60) as response:
    raw = response.read()
if hashlib.sha256(raw).hexdigest() != expected:
    raise ValueError("The Fed has updated this series. Review the new release and its cohort first.")
rows = {}
for item in csv.DictReader(raw.decode("utf-8-sig").splitlines()):
    major = item["Major"]
    if major != "Overall":
        rows[major] = {
            "early": int(item["Median Wage Early Career"]),
            "mid": int(item["Median Wage Mid-Career"]),
            "unemployment": round(float(item["Unemployment Rate"]), 1),
            "underemployment": round(float(item["Underemployment Rate"]), 1),
        }
assert len(rows) == 73
path = Path(__file__).resolve().parents[1] / "packages/shared/src/matrice/majors.json"
path.write_text(json.dumps(dict(sorted(rows.items())), indent=2) + "\n")

