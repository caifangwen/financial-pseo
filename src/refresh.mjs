import { readFile, writeFile, rename } from 'node:fs/promises';
import { securities, metrics } from '../data/catalog.mjs';
const file = new URL('../data/snapshot.json',import.meta.url);
const snapshot=JSON.parse(await readFile(file,'utf8'));
const agent=process.env.SEC_USER_AGENT;
async function json(url,headers={}) {
  const response=await fetch(url,{headers,signal:AbortSignal.timeout(30000)});
  if(!response.ok) throw Error(url+' '+response.status);
  return response.json();
}
let failures=0;
try {
  const fx=await json('https://api.frankfurter.dev/v1/latest?base=EUR');
  if(!fx.date || !fx.rates) throw Error('Missing rate data');
  snapshot.fx={date:fx.date,rates:{EUR:1,...fx.rates}};
  console.log('FX updated',fx.date);
}catch(e){console.error(e.message);failures++;}
if(agent) {
  for(const s of securities.filter(s=>s.cik)){
    try {
      const facts=await json('https://data.sec.gov/api/xbrl/companyfacts/CIK'+s.cik+'.json',{'User-Agent':agent});
      const result={};
      for(const m of metrics){
        const byEnd=new Map();
        for(const tag of m.tags){
          for(const row of facts.facts?.['us-gaap']?.[tag]?.units?.USD??[]){
            if(row.fp!=='FY'||!['10-K','10-K/A'].includes(row.form)||!row.end||!row.filed||!Number.isFinite(row.val)) continue;
            if(m.id!=='assets'){
              if(!row.start) continue;
              const days=(Date.parse(row.end)-Date.parse(row.start))/86400000;
              if(days<330||days>390) continue;
            }
            const previous=byEnd.get(row.end);
            if(!previous||previous.filed<row.filed) byEnd.set(row.end,{end:row.end,filed:row.filed,value:row.val,accession:row.accn});
          }
        }
        result[m.id]=[...byEnd.values()].sort((a,b)=>a.end.localeCompare(b.end)).slice(-8);
      }
      snapshot.financials[s.id]=result;
      console.log('SEC updated',s.symbol);
    }catch(e){console.error(e.message);failures++;}
    await new Promise(resolve=>setTimeout(resolve,200));
  }
}else console.log('Set SEC_USER_AGENT to refresh financial statements.');
const temp=new URL('../data/snapshot.tmp',import.meta.url);
await writeFile(temp,JSON.stringify(snapshot,null,2)+'\n');
await rename(temp,file);
if(failures) process.exitCode=1;
