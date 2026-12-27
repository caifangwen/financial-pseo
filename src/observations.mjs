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

// Use only components from one filing. Never infer liabilities as assets minus parent equity.
for(const period of ['financials','quarterly']){
  for(const series of Object.values(snapshot[period])){
    for(const [key,left,right,sign] of [
      ['liabilities','current-liabilities','noncurrent-liabilities',1],
      ['equity','consolidated-equity','minority-interest',-1]
    ]){
      for(const row of series[left]??[]){
        if(!row.accession||series[key]?.some(r=>r.end===row.end))continue;
        const other=series[right]?.find(r=>r.end===row.end&&r.accession===row.accession);
        if(!other)continue;
        const value=row.value+sign*other.value;
        if(!Number.isFinite(value)||key==='liabilities'&&(row.value<0||other.value<0))continue;
        (series[key]??=[]).push({end:row.end,filed:row.filed,accession:row.accession,value,components:[left,right]});
      }
    }
  }
}
