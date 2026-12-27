import {readFile,writeFile,rename} from 'node:fs/promises';
import {currencies} from '../data/catalog.mjs';

const file=new URL('../data/fx-history.json',import.meta.url);
const history=JSON.parse(await readFile(file,'utf8'));
const today=new Date();
const start=new Date(today.getTime()-365*86400000).toISOString().slice(0,10);
const end=today.toISOString().slice(0,10);
const target=currencies.filter(c=>c.code!=='EUR').map(c=>c.code).join(',');
const url='https://api.frankfurter.dev/v1/'+start+'..'+end+'?base=EUR&symbols='+target;
const response=await fetch(url,{signal:AbortSignal.timeout(45000)});
if(!response.ok)throw Error('Historical FX source returned '+response.status);
const body=await response.json();
if(body.base!=='EUR'||!body.rates||typeof body.rates!=='object')throw Error('Invalid FX history response');
let imported=0;
for(const [date,rates] of Object.entries(body.rates)){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<start||date>end)continue;
  if(!currencies.every(c=>c.code==='EUR'||Number.isFinite(rates[c.code])&&rates[c.code]>0))continue;
  history.observations[date]={EUR:1,...rates};
  imported++;
}
if(imported<5)throw Error('Insufficient valid historical FX observations');
history.observations=Object.fromEntries(Object.entries(history.observations).sort(([a],[b])=>a.localeCompare(b)).slice(-300));
const temporary=new URL('../data/fx-history.tmp',import.meta.url);
await writeFile(temporary,JSON.stringify(history,null,2)+'\n');
await rename(temporary,file);
console.log('FX history imported:',imported,'reference dates.');
