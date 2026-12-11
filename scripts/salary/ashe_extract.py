#!/usr/bin/env python3
"""
Extracts UK ONS ASHE Table 14.7a (annual gross pay, full-time, by 4-digit SOC 2020) for the
occupations in src/lib/salary/data/families.json and writes src/lib/salary/data/ashe.json.

1. Download the "Occupation (4-digit SOC): ASHE Table 14" zip (latest *revised* edition) from
   https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/occupation4digitsoc2010ashetable14
2. Unzip it and run (needs `pip install openpyxl`, ideally in a virtualenv):
     python3 -I scripts/salary/ashe_extract.py "<unzipped>/Occupation SOC20 (4) Table 14.7a   Annual pay - Gross 2025.xlsx" 2025 revised
3. Review the diff and commit by pull request.

Suppressed cells ("x": CV over 20%, ".." disclosive) are stored as null and shown as not available.
"""
import datetime
import json
import os
import sys

import openpyxl

if len(sys.argv) != 4:
    sys.exit(__doc__)
xlsx, year, edition = sys.argv[1], sys.argv[2], sys.argv[3]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'lib', 'salary', 'data')
families = json.load(open(os.path.join(root, 'families.json')))['families']
wanted = {f['uk'] for f in families if f['uk']}

ws = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)['Full-Time']
rows = list(ws.iter_rows(values_only=True))
header = next(r for r in rows if r and r[0] == 'Description')
col = {h: i for i, h in enumerate(header) if h is not None}

def num(v):
    return round(float(v)) if isinstance(v, (int, float)) else None

occupations = {}
for r in rows:
    code = str(r[1] or '').strip().lstrip("'")
    if code in wanted:
        occupations[code] = {
            'title': str(r[0]).strip(),
            'p10': num(r[col[10]]), 'p25': num(r[col[25]]), 'median': num(r[col['Median']]),
            'p75': num(r[col[75]]), 'p90': num(r[col[90]]),
        }
missing = wanted - occupations.keys()
if missing:
    sys.exit(f'Not found in the spreadsheet: {sorted(missing)}')

out = {
    'source': f'Office for National Statistics, Annual Survey of Hours and Earnings (ASHE) {year} {edition}, Table 14.7a',
    'url': 'https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/occupation4digitsoc2010ashetable14',
    'licence': 'Open Government Licence v3.0; contains public sector information licensed under the OGL.',
    'geography': 'United Kingdom (national)',
    'period': f'Tax year ending 5 April {year}',
    'referenceDate': f'{year}-04-05',
    'retrievedAt': datetime.date.today().isoformat(),
    'currency': 'GBP',
    'payPeriod': 'annual',
    'basis': 'gross',
    'population': 'Full-time employee jobs on adult rates, in the same job for more than a year; excludes self-employed.',
    'note': 'Percentiles with a coefficient of variation above 20% are suppressed by ONS and shown as not available.',
    'occupations': dict(sorted(occupations.items())),
}
with open(os.path.join(root, 'ashe.json'), 'w') as f:
    json.dump(out, f, indent=1)
    f.write('\n')
print(f'wrote ashe.json ({len(occupations)} occupations)')
