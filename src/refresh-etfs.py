#!/usr/bin/env python3
"""Extract fund-level data from issuer-published annual shareholder reports."""
import concurrent.futures
import argparse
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

def parse_vanguard_report(fund,first,text):
    if normalize(fund['name']) not in normalize(first) or not re.search(r'Ticker symbol[ \t]+'+re.escape(fund['symbol'])+r'\b',first):
        raise ValueError('Fact sheet identity does not match '+fund['symbol'])
    date=re.search(r'As of ([A-Za-z]+ \d{1,2}, \d{4})',first)
    net_assets=re.search(r'ETF total net assets[ \t]+\$([\d,.]+)[ \t]+million',first)
    holdings=re.search(r'Number of (?:stocks|bonds|holdings)[ \t]+([\d,]+)',text)
    expenses=re.search(r'Expense ratio(?:[ \t]*\d{1,2})?[ \t]+([\d.]+)%',first)
    turnover=re.search(r'Turnover rate(?:[ \t]+\d{1,2})?[ \t]+([\d.]+)%?',text)
    if not (date and net_assets and holdings and expenses):
        raise ValueError('Missing fact sheet fields')
    result={'period':datetime.datetime.strptime(date.group(1),'%B %d, %Y').date().isoformat(),
            'source':fund['report'],'kind':'fact-sheet','netAssets':float(net_assets.group(1).replace(',',''))*1_000_000,
            'holdings':int(holdings.group(1).replace(',','')),'expenseRatio':float(expenses.group(1))}
    if turnover: result['turnoverPercent']=float(turnover.group(1))
    if not (result['netAssets']>0 and 0<result['holdings']<100000 and 0<=result['expenseRatio']<5):
        raise ValueError('Invalid fact sheet fields')
    return result

def parse_ishares_fact_sheet(fund,first):
    if normalize(fund['name']) not in normalize(first) or not re.search(r'\b'+re.escape(fund['symbol'])+r'\b',first[:350]):
        raise ValueError('Fact sheet identity does not match '+fund['symbol'])
    date=re.search(r'Fact Sheet as of ([A-Za-z]+ \d{1,2}, \d{4})',first)
    assets=re.search(r'Net Assets of Fund \(M\)\s*:\s*\$([\d,.]+)',first)
    holdings=re.search(r'Number of Holdings\s*:\s*([\d,]+)',first)
    expense=re.search(r'Expense Ratio[ \t]+([\d.]+)%',first)
    if not (date and assets and holdings and expense):
        raise ValueError('Missing iShares fact sheet fields')
    result={'period':datetime.datetime.strptime(date.group(1),'%B %d, %Y').date().isoformat(),
            'source':fund['report'],'kind':'fact-sheet','netAssets':float(assets.group(1).replace(',',''))*1_000_000,
            'holdings':int(holdings.group(1).replace(',','')),'expenseRatio':float(expense.group(1))}
    if not (result['netAssets']>0 and 0<result['holdings']<100000 and 0<=result['expenseRatio']<5):
        raise ValueError('Invalid iShares fact sheet fields')
    return result

def parse_statistics(fund, first, text):
    if fund.get('reportKind')=='ishares-fact-sheet':
        return parse_ishares_fact_sheet(fund,first)
    if fund.get('reportKind')=='fact-sheet':
        return parse_vanguard_report(fund,first,text)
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

def parse_report(fund, first, text):
    result=parse_statistics(fund,first,text)
    flat=' '.join(text.replace('−','-').split())
    kind=fund.get('reportKind')
    number=r'(-?\d+\.\d+)'
    if kind=='fact-sheet':
        match=re.search(r'1 year 3 years 5 years 10 years inception.{0,120}?Net asset value \(NAV\) return \d+ '+(number+'% ')*6+number+'%',flat)
        if match:
            values=[float(match[i]) for i in (3,5,6)]
    elif kind=='ishares-fact-sheet':
        match=re.search(r'ANNUALIZED PERFORMANCE \(%\).{0,140}?1y 3y 5y 10y.{0,160}? NAV '+(number+' ')*4+number+r'\b',flat)
        if match:
            values=[float(match[i]) for i in (1,3,4)]
    else:
        cost=re.search(r'Costs paid as a percentage.{0,180}?\$(\d+) (\d+\.\d+)% How did the Fund perform',flat)
        if cost and 0<=float(cost[2])<5:
            result.update(costPerTenThousand=int(cost[1]),annualCostPercent=float(cost[2]))
        cell=r'(\(?\d+\.\d+\)?)%'
        match=re.search(r'1 Year 5 Years 10 Years.{0,100}?Fund NAV[. ]+'+(cell+' ')*2+cell,flat)
        if match:
            values=[float(v.replace('(','-').replace(')','')) for v in match.groups()]
            stated=re.search(r'For the reporting period ended ([A-Za-z]+ \d+, \d+), the Fund returned (-?\d+\.\d+)%',flat)
            if stated and (float(stated[2])!=values[0] or datetime.datetime.strptime(stated[1],'%B %d, %Y').date().isoformat()!=result['period']):
                raise ValueError('Inconsistent NAV performance')
    if match and all(-100<=v<1000 for v in values):
        result['navReturns']=dict(zip(['1','5','10'],values))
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
    parser=argparse.ArgumentParser()
    parser.add_argument('--symbols',nargs='+',help='Optional ticker list to refresh')
    args=parser.parse_args()
    file = ROOT/'data/snapshot.json'
    snapshot = json.loads(file.read_text())
    funds = json.loads(subprocess.check_output(['node',str(ROOT/'src/etf-catalog.mjs')]))
    if args.symbols:
        wanted=set(args.symbols)
        funds=[fund for fund in funds if fund['symbol'] in wanted]
    reports = snapshot.setdefault('fundReports',{})
    failures = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for fund, future in [(f,pool.submit(read_report,f)) for f in funds]:
            try:
                key, result = future.result()
                prior = reports.get(key)
                if not prior or result['period'] >= prior['period']:
                    if prior and prior.get('navReturns') and not result.get('navReturns'):
                        raise ValueError('Historical NAV performance unavailable')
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
