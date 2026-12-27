#!/usr/bin/env python3
"""Import reported SEC facts from the attributed, public FY2025 bulk-data sample."""
import argparse
import csv
import datetime
import json
import math
import pathlib
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATASET = 'https://huggingface.co/datasets/rowshelf/us-company-financials'
CSV_URL = DATASET + '/resolve/main/package/csv/fundamentals_FY2025_long.csv'
METRICS = {
    'revenue':'revenue', 'net_income':'net-income', 'operating_income':'operating-income',
    'operating_cash_flow':'operating-cash-flow', 'total_assets':'assets',
    'total_liabilities':'liabilities','stockholders_equity':'equity',
    'eps_diluted':'eps','capex':'capex','cash_and_equivalents':'cash'
}
def valid_date(value):
    try:
        datetime.date.fromisoformat(value)
        return True
    except (TypeError, ValueError):
        return False

def import_rows(input_file, snapshot):
    securities=json.loads(subprocess.check_output([
        'node','--input-type=module','-e',
        "import {securities} from './data/catalog.mjs'; console.log(JSON.stringify(securities));"
    ],cwd=ROOT))
    identities={int(s['cik']):s['id'] for s in securities if s.get('cik')}
    imported = set()
    with open(input_file,encoding='utf-8',newline='') as source:
        for row in csv.DictReader(source):
            if row.get('cik') is None or not row['cik'].isdigit():
                continue
            security=identities.get(int(row['cik']))
            metric=METRICS.get(row.get('metric'))
            if not security or not metric or row.get('period_type')!='FY':
                continue
            if row.get('unit')!=('USD/shares' if metric=='eps' else 'USD') or row.get('value_type')!='reported' or row.get('source_taxonomy')!='us-gaap':
                continue
            if row.get('form_latest') not in ('10-K','10-K/A') or not valid_date(row.get('filed_latest')) or not valid_date(row.get('period_end')):
                continue
            try:
                value=float(row['value'])
            except (ValueError,TypeError):
                continue
            if not math.isfinite(value):
                continue
            observations=snapshot.setdefault('financials',{}).setdefault(security,{}).setdefault(metric,[])
            if any(item['end']==row['period_end'] and item['filed']>=row['filed_latest'] for item in observations):
                continue
            record={'end':row['period_end'],'filed':row['filed_latest'],'value':value,
                    'accession':row['accession_latest'],'dataset':DATASET,'sourceTag':row['source_tag']}
            updated=[item for item in observations if item['end']!=record['end']]+[record]
            snapshot['financials'][security][metric]=sorted(updated,key=lambda item:item['end'])[-8:]
            imported.add(security)
    return imported

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--input',type=pathlib.Path,help='Already downloaded CSV sample')
    args=parser.parse_args()
    file=ROOT/'data/snapshot.json'
    snapshot=json.loads(file.read_text())
    with tempfile.TemporaryDirectory() as directory:
        input_file=args.input
        if input_file is None:
            input_file=pathlib.Path(directory)/'facts.csv'
            subprocess.run(['curl','--fail','--silent','--show-error','--location','--retry','2',
                            '--max-time','180','--output',str(input_file),CSV_URL],check=True)
        imported=import_rows(input_file,snapshot)
    temporary=file.with_suffix('.tmp')
    temporary.write_text(json.dumps(snapshot,indent=2,ensure_ascii=False)+'\n')
    temporary.replace(file)
    print(f'Added attributed FY2025 observations for {len(imported)} issuers.')

if __name__=='__main__':
    main()
