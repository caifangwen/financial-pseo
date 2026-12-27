import { readFileSync } from 'node:fs';
import { slug } from '../data/catalog.mjs';

export const snapshot=JSON.parse(readFileSync(new URL('../data/snapshot.json',import.meta.url)));
const bulk=JSON.parse(readFileSync(new URL('../data/xbrl.json',import.meta.url)));
export const bulkSource='https://huggingface.co/datasets/japan-opendata/us-sec-edgar-company-facts-xbrl/tree/'+bulk.revision;
for(const period of ['financials','quarterly']){
  for(const [company,series] of Object.entries(bulk[period])){
    const target=snapshot[period][company]??={};
    for(const [key,rows] of Object.entries(series)){
      const merged=new Map(rows.map(r=>[r.end,r]));
      for(const row of target[key]??[]){
        const current=merged.get(row.end);
        if(!current||row.source||(!row.dataset && row.filed>=current.filed))merged.set(row.end,row);
      }
      target[key]=[...merged.values()].sort((a,b)=>a.end.localeCompare(b.end));
    }
  }
}
export const stockPath=s=>'/'+s.type+'/'+slug(s)+'/';
export const records=(s,m,period='financials')=>(snapshot[period]?.[s.id]?.[m.id]??[])
  .filter(r=>Number.isFinite(r.value)&&r.end&&r.filed)
  .sort((a,b)=>a.end.localeCompare(b.end));
export const fundReport=s=>snapshot.fundReports?.[s.id];
