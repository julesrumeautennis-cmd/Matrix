"""Rebuild the offline US institution search from the pinned College Scorecard release."""
import csv
import hashlib
import io
import json
from pathlib import Path
import sys
import urllib.request
import zipfile

url = 'https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Institution_11022026.zip'
digest = '4c31be45bb6defc17a972a8084a88d3d7ba4a4044884ea9529c03c7570a7305d'
if len(sys.argv) > 1:
    raw = Path(sys.argv[1]).read_bytes()
else:
    with urllib.request.urlopen(url, timeout=90) as response:
        raw = response.read()
if hashlib.sha256(raw).hexdigest() != digest:
    raise ValueError('College Scorecard archive has changed')
with zipfile.ZipFile(io.BytesIO(raw)) as archive:
    with archive.open('Most-Recent-Cohorts-Institution.csv') as file:
        rows = [dict(id=r['UNITID'], name=r['INSTNM'], city=r['CITY'], state=r['STABBR'], median=int(r['MD_EARN_WNE_P10']))
                for r in csv.DictReader(io.TextIOWrapper(file, encoding='utf-8-sig')) if r['MD_EARN_WNE_P10'].isdigit()]
rows.sort(key=lambda row: (row['name'].casefold(), row['id']))
assert len(rows) == len({r['id'] for r in rows}) == 5289
out = Path(__file__).resolve().parents[1] / 'packages/shared/src/matrice/college-scorecard.json'
out.write_text('[\n' + ',\n'.join(json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in rows) + '\n]\n', encoding='utf-8')
