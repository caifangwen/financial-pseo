import { readFile, writeFile, rename } from 'node:fs/promises';
import { securities, metrics } from '../data/catalog.mjs';
const file = new URL('../data/snapshot.json',import.meta.url);
const snapshot=JSON.parse(await readFile(file,'utf8'));
const agent=process.env.SEC_USER_AGENT;
const status={attemptedAt:new Date().toISOString(),fx:false,stockReports:0,stockFailures:0};
async function json(url,headers={}) {
  const response=await fetch(url,{headers,signal:AbortSignal.timeout(30000)});
  if(!response.ok){const error=Error(url+' '+response.status);error.status=response.status;throw error}
  return response.json();
}
function collect(facts, metric, annual, original) {
  const byEnd=new Map(original.map(row=>[row.end,row]));
  const forms=annual?['10-K','10-K/A']:['10-Q','10-Q/A'];
  for(const tag of metric.tags){
    for(const row of facts.facts?.['us-gaap']?.[tag]?.units?.[metric.unit??'USD']??[]){
      if(!forms.includes(row.form)||!row.end||!row.filed||!Number.isFinite(row.val)) continue;
      if(!metric.instant){
        if(!row.start) continue;
        const days=(Date.parse(row.end)-Date.parse(row.start))/86400000;
        if(annual?(days<330||days>390):(days<75||days>105)) continue;
      } else if(row.start) continue;
      const previous=byEnd.get(row.end);
      if(!previous||previous.filed<row.filed) byEnd.set(row.end,{end:row.end,filed:row.filed,value:row.val,accession:row.accn});
    }
  }
  return [...byEnd.values()].sort((a,b)=>a.end.localeCompare(b.end)).slice(annual?-8:-12);
}
try {
  const fx=await json('https://api.frankfurter.dev/v1/latest?base=EUR');
  if(!fx.date || !fx.rates || !Object.values(fx.rates).every(v=>Number.isFinite(v)&&v>0)) throw Error('Missing or invalid rate data');
  if(!snapshot.fx||fx.date>=snapshot.fx.date) snapshot.fx={date:fx.date,rates:{EUR:1,...fx.rates}};
  status.fx=true;
  console.log('FX updated',fx.date);
}catch(e){console.error(e.message);}
snapshot.quarterly??={};
if(agent) {
  let blocked=0;
  const stocks=securities.filter(s=>s.cik);
  for(const s of stocks){
    try {
      const facts=await json('https://data.sec.gov/api/xbrl/companyfacts/CIK'+s.cik+'.json',{'User-Agent':agent});
      if(Number(facts.cik)!==Number(s.cik)||!facts.facts?.['us-gaap']) throw Error('Invalid filing identity');
      for(const [key,annual] of [['financials',true],['quarterly',false]]){
        const original=snapshot[key][s.id]??{};
        const result=Object.fromEntries(metrics.map(m=>[m.id,collect(facts,m,annual,original[m.id]??[])]));
        if(Object.values(result).some(rows=>rows.length)) snapshot[key][s.id]=result;
      }
      blocked=0;
      status.stockReports++;
      console.log('SEC updated',s.symbol);
    }catch(e){
      console.error(e.message);status.stockFailures++;
      blocked=[403,429].includes(e.status)?blocked+1:0;
      if(blocked>=3){status.stockSkipped=stocks.length-status.stockReports-status.stockFailures;console.error('SEC repeatedly denied or throttled access; remaining requests deferred to the next refresh.');break;}
    }
    await new Promise(resolve=>setTimeout(resolve,250));
  }
}else console.log('Set SEC_USER_AGENT to refresh financial statements.');
snapshot.refreshStatus=status;
const temp=new URL('../data/snapshot.tmp',import.meta.url);
await writeFile(temp,JSON.stringify(snapshot,null,2)+'\n');
await rename(temp,file);
if(!status.fx||status.stockFailures) process.exitCode=1;
