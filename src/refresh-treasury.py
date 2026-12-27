#!/usr/bin/env python3
"""Refresh official US Treasury daily constant maturity par yields."""
import argparse
import csv
import datetime
import json
import pathlib
import subprocess
import tempfile

ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCE='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/'
COLUMNS={'1 Mo':'1-month','1.5 Month':'6-weeks','2 Mo':'2-month','3 Mo':'3-month','4 Mo':'4-month',
         '6 Mo':'6-month','1 Yr':'1-year','2 Yr':'2-year','3 Yr':'3-year','5 Yr':'5-year',
         '7 Yr':'7-year','10 Yr':'10-year','20 Yr':'20-year','30 Yr':'30-year'}
def import_file(path,observations):
    count=0
    with open(path,encoding='utf-8-sig',newline='') as source:
        for row in csv.DictReader(source):
            try:
                date=datetime.datetime.strptime(row['Date'],'%m/%d/%Y').date().isoformat()
            except (KeyError,ValueError):
                continue
            values={}
            for column,key in COLUMNS.items():
                try:
                    value=float(row[column])
                    if -10<=value<=50: values[key]=value
                except (KeyError,ValueError,TypeError):
                    continue
            if len(values)>=10:
                observations[date]=values
                count+=1
    return count

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--input',type=pathlib.Path)
    args=parser.parse_args()
    file=ROOT/'data/treasury.json'
    data=json.loads(file.read_text())
    today=datetime.date.today()
    observations=data.setdefault('observations',{})
    count=0
    with tempfile.TemporaryDirectory() as directory:
        if args.input:
            count=import_file(args.input,observations)
        else:
            for year in [today.year-1,today.year]:
                path=pathlib.Path(directory)/f'{year}.csv'
                url=SOURCE+f'daily-treasury-rates.csv/{year}/all?type=daily_treasury_yield_curve&field_tdr_date_value={year}&page&_format=csv'
                try:
                    subprocess.run(['curl','--fail','--silent','--show-error','--location','--max-time','45','--output',str(path),url],check=True)
                    count+=import_file(path,observations)
                except subprocess.SubprocessError as exc:
                    print('Treasury source unavailable:',year,exc)
    if count<1:
        raise RuntimeError('No valid Treasury observations returned')
    data['observations']=dict(sorted(observations.items())[-520:])
    temporary=file.with_suffix('.tmp')
    temporary.write_text(json.dumps(data,indent=2)+'\n')
    temporary.replace(file)
    print('Treasury dates imported:',count)

if __name__=='__main__':
    main()
