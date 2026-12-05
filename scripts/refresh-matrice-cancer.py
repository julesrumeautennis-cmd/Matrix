"""Rebuild public SEER first-diagnosis risks. Requires Python 3 and openpyxl."""
import hashlib
import io
import json
from pathlib import Path
from urllib.request import urlopen

from openpyxl import load_workbook

URL = "https://seer.cancer.gov/archive/seer_explorer/Nov2024/Risk%20of%20Diagnosis%2C%20November%202024.xlsx"
SHA256 = "a8ac45f69dc00fb7fc2b820b445024decf9a29795997e288f166d46c4eb98ea7"
ROOT = Path(__file__).resolve().parents[1]
with urlopen(URL, timeout=45) as response:
    raw = response.read()
if hashlib.sha256(raw).hexdigest() != SHA256:
    raise ValueError("The pinned NCI workbook changed.")
book = load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
sheet = book["All Cancer Sites Combined"]
rows = sheet.iter_rows(min_row=5, values_only=True)
if list(next(rows))[2:7] != ["Starting Age", "Risk Interval", "Sex", "Race / Ethnicity", "Risk of Being Diagnosed (%)"]:
    raise ValueError("Unexpected SEER column definitions.")
groups = {"Both Sexes": "total", "Female": "female", "Male": "male"}
risks = {ref: {} for ref in groups.values()}
for site, kind, label, window, sex, race, percent, low, high in rows:
    if (site, kind, window, race) != ("All Cancer Sites Combined", "Being Diagnosed with Cancer (2019,2021-2022)",
                                     "Next 5 Years", "All Races / Ethnicities"):
        continue
    age = int(label.removeprefix("Age "))
    if 15 <= age <= 80:
        assert low <= percent <= high and 0 < percent < 100
        group = risks[groups[sex]]
        assert age not in group
        group[age] = percent
for group in risks.values():
    assert sorted(group) == list(range(15, 85, 5))
data = {"source": URL, "sha256": SHA256, "fromAge": 15, "endAge": 85, "interval": 5,
        "fiveYearPercent": {key: [group[age] for age in sorted(group)] for key, group in risks.items()}}
(ROOT / "packages/shared/src/matrice/cancer-risk.json").write_text(json.dumps(data, indent=2) + "\n")
