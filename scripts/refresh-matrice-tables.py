"""Regenerate national US 2024 q(x) from NCHS NVSR 75(5), tables 1–3."""
import hashlib
import io
import json
from pathlib import Path
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
tables = {}
for number, category, label in [(1, 'total', 'total'), (2, 'male', 'males'), (3, 'female', 'females')]:
    url = f'https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/NVSR/75-05/Table{number:02}.xlsx'
    with urllib.request.urlopen(url, timeout=45) as source:
        raw = source.read()
    with zipfile.ZipFile(io.BytesIO(raw)) as book:
        strings = [''.join(item.itertext()) for item in ET.fromstring(book.read('xl/sharedStrings.xml'))]
        sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
        def cell(address):
            c = sheet.find(f'.//{NS}c[@r="{address}"]')
            val = c.findtext(NS + 'v')
            return strings[int(val)] if c.get('t') == 's' else float(val)
        title = cell('A1').lower()
        assert label in title and '2024' in title and cell('B3') == 'qx', title
        qx = []
        for age in range(101):
            row = age + 4
            age_label = cell(f'A{row}').replace('–', '-').lower()
            assert age_label == (f'{age}-{age+1}' if age < 100 else '100 and over'), age_label
            probability = cell(f'B{row}')
            assert 0 < probability <= 1
            qx.append(round(probability, 10))
        tables[category] = {'source': url, 'sha256': hashlib.sha256(raw).hexdigest(), 'qx': qx}
(ROOT / 'packages/shared/src/matrice/life-tables.json').write_text(json.dumps(tables, indent=2) + '\n')
