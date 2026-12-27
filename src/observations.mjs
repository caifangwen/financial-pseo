import { readFileSync } from 'node:fs';
import { slug } from '../data/catalog.mjs';

export const snapshot=JSON.parse(readFileSync(new URL('../data/snapshot.json',import.meta.url)));
export const stockPath=s=>'/'+s.type+'/'+slug(s)+'/';
export const records=(s,m,period='financials')=>(snapshot[period]?.[s.id]?.[m.id]??[])
  .filter(r=>Number.isFinite(r.value)&&r.end&&r.filed)
  .sort((a,b)=>a.end.localeCompare(b.end));
export const fundReport=s=>snapshot.fundReports?.[s.id];
