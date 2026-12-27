"""Import SEC Company Facts from the CC0 Japan Open Data Lab mirror."""
import datetime as dt
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from collections import defaultdict
from pathlib import Path
from urllib.request import urlopen

import duckdb

ROOT = Path(__file__).resolve().parents[1]
REPO = 'japan-opendata/us-sec-edgar-company-facts-xbrl'
OUTPUT = ROOT / 'data/xbrl.json'
CATALOG = """import {securities,metrics} from './data/catalog.mjs';
console.log(JSON.stringify([securities.filter(s=>s.cik),metrics]))"""
stocks, metrics = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e', CATALOG], cwd=ROOT))
by_cik = {s['cik']: s['id'] for s in stocks}
next(m for m in metrics if m['id']=='revenue')['tags'].append('RegulatedAndUnregulatedOperatingRevenue')
metrics.append(dict(id='paid', tags=['CommonStockDividendsPerShareCashPaid'], unit='USD/shares'))
metrics.append(dict(id='declared', tags=['CommonStockDividendsPerShareDeclared'], unit='USD/shares'))
for key, tag in [('noncurrent-liabilities','LiabilitiesNoncurrent'),
                 ('consolidated-equity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'),
                 ('minority-interest','MinorityInterest')]:
    metrics.append(dict(id=key, tags=[tag], instant=True))
tags = {tag: (m, i) for m in metrics for i, tag in enumerate(m['tags'])}


def download(cache, revision):
    base = f'https://huggingface.co/datasets/{REPO}/resolve/{revision}/'
    checks = urlopen(base+'SHA256SUMS.txt', timeout=45).read().decode()
    paths = []
    for digest, name in re.findall(r'^([a-f0-9]{64}) +((?:data/)facts_part_\d+\.parquet)$', checks, re.M):
        target = cache / name
        target.parent.mkdir(exist_ok=True)
        if not target.exists() or hashlib.sha256(target.read_bytes()).hexdigest() != digest:
            subprocess.run(['curl','-fsSL','--retry','2','--max-time','500',base+name,'-o',str(target)],check=True)
        if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
            raise ValueError('Invalid checksum for '+name)
        paths.append(str(target))
    if not paths:
        raise ValueError('Missing dataset manifest')
    return paths


def extract(paths):
    db = duckdb.connect(config={'threads': 3, 'memory_limit': '1GB'})
    result = db.execute("""
        SELECT cik, tag, unit, val, start_date, end_date, filed_date, accn, form
        FROM read_parquet(?) WHERE taxonomy='us-gaap'
        AND cik IN (SELECT unnest(?)) AND tag IN (SELECT unnest(?))
        AND form IN ('10-K','10-K/A','10-Q','10-Q/A')
        AND end_date >= '2021-01-01' AND isfinite(val)
    """, [paths, list(by_cik), list(tags)])
    grouped = defaultdict(dict)
    for cik, tag, unit, value, start, end, filed, acc, form in result.fetchall():
        metric, rank = tags[tag]
        if unit != metric.get('unit','USD') or bool(start) == metric.get('instant',False):
            continue
        if (dt.date.fromisoformat(filed)-dt.date.fromisoformat(end)).days > 120:
            continue  # Never difference a later comparative restatement against an original filing.
        if not re.fullmatch(r'\d{10}-\d{2}-\d{6}', acc) or not end <= filed:
            continue
        days = (dt.date.fromisoformat(end)-dt.date.fromisoformat(start)).days+1 if start else 0
        if days >= 330 and form not in ('10-K','10-K/A'):
            continue  # Exclude rolling twelve-month disclosures in quarterly reports.
        if not any(lo <= days <= hi for lo, hi in [(0,0),(76,106),(165,200),(250,295),(330,390)]):
            continue
        group = grouped[by_cik[cik], metric['id']]
        key = (start, end, tag)
        if key not in group or filed > group[key]['filed']:
            group[key] = dict(end=end, filed=filed, accession=acc, value=value, tag=tag, days=days)
    return grouped


def summarize(groups, revision):
    out = dict(revision=revision, financials={}, quarterly={})
    for (company, metric), facts in groups.items():
        annual, quarterly = {}, {}
        def put(bucket, row):
            previous = bucket.get(row['end'])
            def priority(r):
                return ('subtract' in r, tags[r['tag']][1], -int(r['filed'].replace('-','')))
            if previous is None or priority(row) < priority(previous):
                bucket[row['end']] = row
        for (start,end,tag), row in facts.items():
            if not start:
                # Point-in-time facts are matched to actual fiscal ends below.
                put(quarterly,row)
                put(annual,row)
            elif row['days'] <= 106:
                put(quarterly,row)
            else:
                if row['days'] >= 330:
                    put(annual,row)
                if metric in ('eps','declared','paid'):
                    continue
                for (base,prior_end,prior_tag), prior in facts.items():
                    if base != start or prior_tag != tag or not 76 <= row['days']-prior['days'] <= 106:
                        continue
                    if prior['filed'] > row['filed']:
                        continue
                    if metric in ('capex','revenue') and row['value'] < prior['value']:
                        continue
                    put(quarterly,dict(row, value=row['value']-prior['value'],
                                       subtract=prior['accession'], priorEnd=prior_end))
        for name, bucket in [('financials',annual),('quarterly',quarterly)]:
            if bucket:
                out[name].setdefault(company,{})[metric] = list(bucket.values())
    for name, limit in [('financials',5),('quarterly',12)]:
        for company, series in out[name].items():
            ends = sorted({r['end'] for m in ['revenue','net-income','eps'] for r in series.get(m,[])})[-limit:]
            for metric, rows in list(series.items()):
                series[metric] = sorted([r for r in rows if r['end'] in ends],key=lambda r:r['end'])
                if not series[metric]:
                    del series[metric]
    return out


def main(cache):
    revision = json.load(urlopen('https://huggingface.co/api/datasets/'+REPO,timeout=45))['sha']
    if not re.fullmatch('[a-f0-9]{40}',revision):
        raise ValueError('Invalid revision')
    old = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    if old.get('revision') == revision and '--force' not in sys.argv:
        return
    data = summarize(extract(download(cache,revision)),revision)
    for name in ['quarterly','financials']:
        for company in by_cik.values():
            rows = data[name].get(company,{}).get('net-income',[])
            previous = old.get(name,{}).get(company,{}).get('net-income',[])
            if previous and (not rows or rows[-1]['end'] < previous[-1]['end']):
                raise ValueError(f'Regressing {name} data for {company}')
    if sum(bool(s.get('net-income')) for s in data['quarterly'].values()) < 80:
        raise ValueError('Unexpected coverage loss')
    temp = OUTPUT.with_suffix('.tmp')
    temp.write_text(json.dumps(data,sort_keys=True,indent=1)+'\n')
    temp.replace(OUTPUT)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        main(Path(sys.argv[1] if len(sys.argv)>1 else tmp))
