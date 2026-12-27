#!/usr/bin/env python3
"""Extract fund-level data from issuer-published annual shareholder reports."""
import concurrent.futures
import datetime
import io
import json
import pathlib
import re
import subprocess
import tempfile
from pypdf import PdfReader

ROOT = pathlib.Path(__file__).resolve().parents[1]
fields = {
    'netAssets': r'Net Assets\s*\.{2,}\s*\$?([\d,]+)',
    'holdings': r'Number of Portfolio Holdings\s*\.{2,}\s*([\d,]+)',
    'advisoryFees': r'Net Investment Advisory Fees\s*\.{2,}\s*\$?([\d,]+)',
    'turnoverPercent': r'Portfolio Turnover Rate\s*\.{2,}\s*([\d,.]+)\s*%',
}
def read_report(fund):
    with tempfile.TemporaryDirectory() as temp:
        file = pathlib.Path(temp) / 'report.pdf'
        subprocess.run(['curl','--fail','--silent','--show-error','--location','--max-time','45',
                        '--output',str(file),fund['report']],check=True)
        if file.stat().st_size > 10_000_000:
            raise ValueError('Report exceeds 10 MB')
        reader = PdfReader(io.BytesIO(file.read_bytes()))
        first = reader.pages[0].extract_text(extraction_mode='layout')
        text = '\n'.join(page.extract_text(extraction_mode='layout') for page in reader.pages[:3])
        if fund['name'].casefold() not in ' '.join(first.split()).casefold():
            raise ValueError('Report identity does not match '+fund['name'])
        date = re.search(r'Annual Shareholder Report\s*[—–-]\s*([A-Za-z]+ \d{1,2}, \d{4})',text)
        if not date:
            raise ValueError('Unable to identify reporting date')
        period = datetime.datetime.strptime(date.group(1),'%B %d, %Y').date().isoformat()
        result = {'period':period,'source':fund['report']}
        for key, pattern in fields.items():
            match = re.search(pattern,text)
            if match:
                result[key] = float(match.group(1).replace(',','')) if key=='turnoverPercent' else int(match.group(1).replace(',',''))
        if 'netAssets' not in result or 'holdings' not in result:
            raise ValueError('Missing fund statistics')
        return fund['id'], result

def main():
    file = ROOT/'data/snapshot.json'
    snapshot = json.loads(file.read_text())
    funds = json.loads(subprocess.check_output(['node',str(ROOT/'src/etf-catalog.mjs')]))
    reports = snapshot.setdefault('fundReports',{})
    failures = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for fund, future in [(f,pool.submit(read_report,f)) for f in funds]:
            try:
                key, result = future.result()
                prior = reports.get(key)
                if not prior or result['period'] >= prior['period']:
                    reports[key] = result
                print(f"ETF {fund['symbol']}: {result['period']}")
            except Exception as exc:
                print(f"ETF {fund['symbol']}: {exc}")
                failures += 1
    temporary = file.with_suffix('.tmp')
    temporary.write_text(json.dumps(snapshot,indent=2,ensure_ascii=False)+'\n')
    temporary.replace(file)
    print(f"Fund reports: {len(reports)} available, {failures} source failures")
    return 1 if failures else 0

if __name__ == '__main__':
    raise SystemExit(main())
