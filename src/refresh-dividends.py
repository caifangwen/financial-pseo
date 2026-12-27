"""Refresh issuer-declared cash dividends. Retain history if the workbook changes."""
import datetime as dt
import io
import json
from pathlib import Path
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

URL = "https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/Microsofts-Dividend-History"
path = Path(__file__).resolve().parents[1] / "data/dividends.json"


def parse(content):
    with zipfile.ZipFile(io.BytesIO(content)) as book:
        strings = ["".join(item.itertext()) for item in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
    result = []
    for i, row in enumerate(sheet.findall(".//{*}row")):
        cells = row.findall("{*}c")
        if [c.get("r")[0] for c in cells] != list("ABCDEF"):
            raise ValueError("Unexpected column layout")
        values = [c.findtext("{*}v") for c in cells]
        if not i:
            if [strings[int(v)] for v in values] != [
                "Dividend Period", "Amount", "Announcement Date", "Ex-Dividend Date",
                "Record Date", "Payable Date"
            ]:
                raise ValueError("Unexpected workbook headers")
            continue
        period = strings[int(values[0])]
        dates = [(dt.date(1899, 12, 30) + dt.timedelta(days=int(v))).isoformat() for v in values[2:]]
        amount = float(values[1])
        if not 0 < amount < 100 or not dates[0] <= dates[2] <= dates[3] or not dates[0] <= dates[1] <= dates[3]:
            raise ValueError((period, dates, amount))
        result.append(dict(period=period, amount=amount, declared=dates[0], ex=dates[1],
                           record=dates[2], payable=dates[3]))
    return sorted(result, key=lambda r: r["payable"], reverse=True)


if __name__ == "__main__":
    data = json.loads(path.read_text())
    with urllib.request.urlopen(URL, timeout=30) as response:
        rows = parse(response.read())
    periods = {r["period"] for r in rows}
    if not rows or len(periods) != len(rows) or any(r["period"] not in periods for r in data.get("MSFT", [])):
        raise ValueError("Missing or duplicate dividend periods")
    data["MSFT"] = rows
    print(len(rows), rows[0], rows[-1])
    path.write_text(json.dumps(data, indent=2) + "\n")
