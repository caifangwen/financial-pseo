"""Import first-column GAAP results and dividend declarations from Apple Newsroom."""
import datetime as dt
import html
import io
import json
import re
import urllib.error
import urllib.request
from pathlib import Path

from pypdf import PdfReader

DATA = Path(__file__).resolve().parents[1] / 'data'
BASE = 'https://www.apple.com'
WORDS = ['first','second','third','fourth']


def read(url):
    with urllib.request.urlopen(url,timeout=25) as response:
        return response.read()


def day(text):
    return dt.datetime.strptime(text,'%B %d, %Y').date()


def dividend(raw, declared):
    text=' '.join(html.unescape(re.sub('<[^>]+>', ' ', raw)).split())
    amount=float(re.search(r'cash dividend of \$([\d.]+) per share',text,re.I)[1])
    dates=re.search(r'dividend is payable on ([A-Z][a-z]+ \d+, \d{4}).{1,110}?record.{1,65}?on ([A-Z][a-z]+ \d+, \d{4})',text,re.I)
    payable,record=map(day,dates.groups())
    if not (0<amount<10 and declared<=record<=payable<=declared+dt.timedelta(days=90)):
        raise ValueError('Invalid Apple dividend')
    return dict(declared=str(declared),record=str(record),payable=str(payable),amount=amount)


def statement(text,year,q,issued):
    clean=' '.join(text.split()).replace('/dollarsign', '$')
    if 'Apple Inc.' not in clean or 'Three Months Ended' not in clean or 'In millions' not in clean:
        raise ValueError('Missing statement heading')
    end=day(re.search(r'Three Months Ended.{0,60}?([A-Z][a-z]+ \d+, \d{4})',clean)[1])
    expected=dt.date(year-1 if q==1 else year,[12,3,6,9][q-1],28)
    if abs((end-expected).days)>8 or not 0<(issued-end).days<65:
        raise ValueError('Unexpected fiscal end')
    compact=clean.replace(' ','').replace(',','')
    def number(label):
        # Preserve whitespace between financial columns.
        match=re.search(label+r'\s*\$?\s*([\d,]+)',clean)
        return int(match[1].replace(',',''))
    sales=number(r'Total\s+net\s+sal\s*es(?:\s*\(1\))?')
    operating=number('Operating income')
    income=number('Net income')
    eps=float(re.search(r'Diluted\$(\d+\.\d\d)',compact)[1])
    shares=number('Shares used in computing earnings per share:.{1,150}?Diluted')
    if (sales!=number('Gross margin')+number(r'Total cost of sal\s*es')
            or abs(income*1000/shares-eps)>.0051 or not sales>operating>0):
        raise ValueError('Apple financial reconciliation failed')
    return str(end),{'revenue':sales*1000000,'net-income':income*1000000,
                     'operating-income':operating*1000000,'eps':eps}


def refresh():
    snapshot=json.loads((DATA/'snapshot.json').read_text())
    reports=snapshot['quarterly'].setdefault('us-apple',{})
    events=json.loads((DATA/'dividends.json').read_text())
    today=dt.date.today()
    failed=[]
    for year in range(max(2024,today.year-2),today.year+1):
        for q,word in enumerate(WORDS,1):
            month=1+(q-1)*3
            if today<dt.date(year,month,15):
                continue
            if any(f'/newsroom/{year}/' in r.get('source','') and f'-{word}-quarter-' in r['source'] for r in events['AAPL']):
                continue
            try:
                for m in [month,month+1]:
                    if dt.date(year,m,1)>today:
                        continue
                    url=f'{BASE}/newsroom/{year}/{m:02d}/apple-reports-{word}-quarter-results/'
                    try:
                        raw=read(url).decode()
                        break
                    except urllib.error.HTTPError as error:
                        if error.code!=404:
                            raise
                else:
                    if (today-dt.date(year,month,1)).days>50:
                        raise ValueError('Release unavailable')
                    continue
                issued=dt.date.fromisoformat(re.search(r'"datePublished":\s*"(\d{4}-\d\d-\d\d)',raw)[1])
                source=BASE+re.search(r'href="(/newsroom/pdfs/[^"]+Financial_Statements.pdf)"',raw,re.I)[1]
                page=PdfReader(io.BytesIO(read(source))).pages[0]
                end,values=statement(page.extract_text(),year,q,issued)
                event=dividend(raw,issued)
                old=next((r for r in events['AAPL'] if r['declared']==str(issued)),None)
                if old and any(old[k]!=v for k,v in event.items()):
                    raise ValueError('Dividend conflicts with Apple history')
                for metric,value in values.items():
                    rows=reports.setdefault(metric,[])
                    if not any(r['end']==end for r in rows):
                        rows.append(dict(end=end,filed=str(issued),value=value,source=source,release=url))
                        rows.sort(key=lambda r:r['end'])
                if not old:
                    events['AAPL'].append(event)
                (old or event)['source']=url
                print(end,values['eps'],event['amount'])
            except Exception as exc:
                failed.append((year,q,repr(exc)))
    events['AAPL'].sort(key=lambda r:r['declared'],reverse=True)
    for name,data in [('snapshot',snapshot),('dividends',events)]:
        temp=DATA/(name+'.tmp')
        temp.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
        temp.replace(DATA/(name+'.json'))
    if failed:
        raise SystemExit(str(failed))


if __name__=='__main__':
    refresh()
