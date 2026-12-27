#!/usr/bin/env python3
"""Extract fund-level data from issuer-published annual shareholder reports."""
import concurrent.futures
import datetime
import io
import json
import pathlib
import re
import subprocess
import shutil
import tempfile
from pypdf import PdfReader

ROOT = pathlib.Path(__file__).resolve().parents[1]
fields = {
    'netAssets': r'Net Assets[ .·…]*\$?\s*([\d,]+)',
    'holdings': r'Number of Portfolio Holdings[ .·…]*([\d,]+)',
    'advisoryFees': r'Net Investment Advisory Fees[ .·…]*\$?\s*([\d,]+)',
    'turnoverPercent': r'Portfolio Turnover Rate[ .·…]*([\d,.]+)\s*%',
}
def normalize(value):
    return re.sub(r'[^a-z0-9]','',value.casefold())

def parse_report(fund, first, text):
    if normalize(fund['name']) not in normalize(first):
        raise ValueError('Report identity does not match '+fund['name'])
    date = re.search(r'Annual Shareholder Report\s*[—–-]?\s*([A-Za-z]+ \d{1,2}, \d{4})',text)
    if not date:
        raise ValueError('Unable to identify reporting date')
    period = datetime.datetime.strptime(date.group(1),'%B %d, %Y').date().isoformat()
    result = {'period':period,'source':fund['report']}
    for key, pattern in fields.items():
        match = re.search(pattern,text)
        if match:
            result[key] = float(match.group(1).replace(',','')) if key=='turnoverPercent' else int(match.group(1).replace(',',''))
    if result.get('netAssets',0)<=0 or not 0<result.get('holdings',0)<100000:
        raise ValueError('Missing or invalid fund statistics')
    return result

def ocr_report(file, directory, fund):
    if not shutil.which('pdftoppm') or not shutil.which('tesseract'):
        raise ValueError('Report has no usable text layer; OCR tools unavailable')
    prefix=directory/'page'
    subprocess.run(['pdftoppm','-f','1','-l','3','-r','200','-png',str(file),str(prefix)],check=True,timeout=45)
    pages=sorted(directory.glob('page-*.png'))
    results=[]
    for mode in ['3','6']:
        texts=[subprocess.check_output(['tesseract',str(page),'stdout','--psm',mode],text=True,stderr=subprocess.DEVNULL,timeout=45) for page in pages]
        results.append(parse_report(fund,texts[0],'\n'.join(texts)))
    if any(results[0].get(field)!=results[1].get(field) for field in ['period','netAssets','holdings']):
        raise ValueError('Independent OCR passes disagree on required report figures')
    return {key:value for key,value in results[0].items() if results[1].get(key)==value}

def read_report(fund):
    with tempfile.TemporaryDirectory() as temp:
        directory=pathlib.Path(temp)
        file = directory / 'report.pdf'
        subprocess.run(['curl','--fail','--silent','--show-error','--location','--max-time','45',
                        '--output',str(file),fund['report']],check=True)
        if file.stat().st_size > 10_000_000:
            raise ValueError('Report exceeds 10 MB')
        reader = PdfReader(io.BytesIO(file.read_bytes()))
        first = reader.pages[0].extract_text(extraction_mode='layout')
        text = '\n'.join(page.extract_text(extraction_mode='layout') for page in reader.pages[:3])
        try:
            result=parse_report(fund,first,text)
        except ValueError:
            result=ocr_report(file,directory,fund)
        return fund['id'],result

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
