import {readFileSync} from 'node:fs';
export const treasury=JSON.parse(readFileSync(new URL('../data/treasury.json',import.meta.url)));
export const maturities=[
 ['1-month','1 month'],['6-weeks','6 weeks'],['2-month','2 months'],['3-month','3 months'],
 ['4-month','4 months'],['6-month','6 months'],['1-year','1 year'],['2-year','2 years'],
 ['3-year','3 years'],['5-year','5 years'],['7-year','7 years'],['10-year','10 years'],['20-year','20 years'],['30-year','30 years']
];
export const treasurySeries=id=>Object.entries(treasury.observations).sort(([a],[b])=>a.localeCompare(b)).flatMap(([date,values])=>Number.isFinite(values[id])?[{date,value:values[id]}]:[]);
export const treasuryLatest=()=>Object.entries(treasury.observations).sort(([a],[b])=>a.localeCompare(b)).at(-1);
