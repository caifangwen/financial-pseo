"""Import Microsoft quarterly GAAP columns and dated balance sheets."""
import datetime as dt
import html
import json
import re
import urllib.request
from pathlib import Path

PATH = Path(__file__).resolve().parents[1] / 'data/snapshot.json'


def clean(raw):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', raw)).split()).replace('’', "'")


def parse(raw, end):
    date = re.search(r'REDMOND, Wash\. . ([A-Za-z]+ \d+, \d{4})', clean(raw), re.I)
    filed = dt.datetime.strptime(date[1], '%B %d, %Y').date()
    if not 0 < (filed-end).days <= 65:
        raise ValueError('Invalid release date')
    tables = [clean(t) for t in re.findall('<table.*?</table>', raw, re.S | re.I)]
    income = next(t for t in tables if 'Earnings per share:' in t and 'Gross margin' in t)
    balance = next(t for t in tables if 'Total assets' in t and 'Total liabilities' in t)
    cash = next(t for t in tables if 'Net cash from operations' in t and 'Additions to property' in t)
    month = end.strftime('%B %d,')
    for table in [income, cash]:
        if not re.search(f'Three Months Ended {month}[^0-9]*?(?:[A-Za-z]+ Months Ended {month} )?{end.year} {end.year-1}', table[:240], re.I):
            raise ValueError(table[:215])
    if f'{month} {end.year}' not in balance[:120]:
        raise ValueError(balance[:120])

    def number(table, label):
        match = re.search(re.escape(label)+r' \$?\s*\(?([\d,]+(?:\.\d+)?)', table, re.I)
        if not match:
            raise ValueError(label)
        if '(' in match[0][len(label):] and label != 'Additions to property and equipment':
            raise ValueError('Unexpected negative value for '+label)
        return int(match[1].replace(',', '')) * 1000000 if label != 'Diluted' else float(match[1])

    values = {
        'revenue': number(income, 'Total revenue'),
        'operating-income': number(income, 'Operating income'),
        'net-income': number(income, 'Net income'),
        'eps': number(income.split('Earnings per share:')[1].split('Weighted')[0], 'Diluted'),
        'operating-cash-flow': number(cash, 'Net cash from operations'),
        'capex': number(cash, 'Additions to property and equipment'),
        'cash': number(balance, 'Cash and cash equivalents'),
        'assets': number(balance, 'Total assets'),
        'equity': number(balance, "Total stockholders' equity"),
        'liabilities': number(balance, 'Total liabilities'),
    }
    if (values['assets'] != values['equity'] + values['liabilities']
            or values['net-income'] != number(cash, 'Net income')
            or values['revenue'] != number(income, 'Gross margin') + number(income, 'Total cost of revenue')
            or not 0 < values['eps'] < 100):
        raise ValueError('Accounting checks failed')
    return filed.isoformat(), values


def refresh():
    data = json.loads(PATH.read_text())
    company = data.setdefault('quarterly', {}).setdefault('us-microsoft', {})
    today = dt.date.today()
    failures = []
    for offset in range(1, 14):
        year, index = divmod(today.year*4 + (today.month-1)//3 - offset, 4)
        end = dt.date(year, 3*(index+1), [31,30,30,31][index])
        if end < dt.date(2023,12,31) or (today-end).days < 15:
            continue
        fy = year + int(index >= 2)
        period = f'{fy}-q{(index+2)%4+1}'
        url = f'https://www.microsoft.com/en-us/investor/earnings/fy-{period}/press-release-webcast'
        if len(company) >= 10 and all(any(r['end'] == str(end) for r in rows) for rows in company.values()):
            continue
        try:
            with urllib.request.urlopen(url, timeout=25) as response:
                raw = response.read().decode()
            filed, values = parse(raw, end)
            for metric, value in values.items():
                rows = company.setdefault(metric, [])
                if not any(r['end'] == str(end) for r in rows):
                    rows.append(dict(end=str(end), filed=filed, source=url, value=value))
                    rows.sort(key=lambda r: r['end'])
            print(period, end, values['revenue'])
        except Exception as exc:
            failures.append((period, repr(exc)))
    PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')
    if failures:
        raise SystemExit(str(failures))


if __name__ == '__main__':
    refresh()
