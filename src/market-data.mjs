import {dailyPrices} from '../public/prices.js';

export function consensus(input,symbol){
  if(!Array.isArray(input)||input.length!==1||input[0]?.symbol!==symbol)throw Error('Unexpected symbol');
  const {targetHigh:high,targetLow:low,targetConsensus:mean,targetMedian:median}=input[0];
  if(![high,low,mean,median].every(v=>Number.isFinite(v)&&v>0)||low>Math.min(mean,median)||high<Math.max(mean,median))throw Error('Invalid target range');
  return {low,mean,median,high};
}

// Only run on an explicitly enabled build. Provider material stays out of Git.
export async function loadMarkets(securities,env=process.env,request=fetch){
  const enabled=new Set((env.FMP_PUBLIC_DATA||'').split(',').filter(Boolean));
  const data=new Map();
  if(!enabled.size)return data;
  if(!env.FMP_API_KEY||[...enabled].some(k=>!['prices','targets','estimates'].includes(k)))throw Error('Check FMP settings');
  const date=new Date().toISOString().slice(0,10);
  for(const {symbol,type} of securities){
    const result={date};
    for(const kind of enabled){
      if(kind!=='prices'&&type!=='stocks')continue;
      const endpoint=kind==='prices'?'historical-price-eod/full':kind==='targets'?'price-target-consensus':'analyst-estimates';
      try{
        const url=new URL('https://financialmodelingprep.com/stable/'+endpoint);
        url.searchParams.set('symbol',symbol);
        if(kind==='estimates'){
          url.searchParams.set('period','annual');
          url.searchParams.set('page','0');
          url.searchParams.set('limit','10');
        }
        url.searchParams.set('apikey',env.FMP_API_KEY);
        const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
        if(!response.ok)throw Error();
        const rows=await response.json();
        if(Array.isArray(rows)&&!rows.length)continue;
        if(!Array.isArray(rows)||rows.some(row=>row?.symbol!==symbol))throw Error('Unexpected symbol');
        if(kind==='estimates'){
          result.estimates=annualEstimates(rows,symbol,date);
          continue;
        }
        result[kind]=kind==='prices'?dailyPrices(rows,symbol).slice(-260):consensus(rows,symbol);
      }catch{
        throw Error('FMP '+kind+' unavailable or invalid for '+symbol+'. Build stopped before publication.');
      }
    }
    data.set(symbol,result);
  }
  for(const kind of enabled){
    if(![...data.values()].some(r=>kind==='targets'?r.targets:r[kind]?.length)){
      throw Error('No usable FMP '+kind+' returned. Retaining the previous deployment.');
    }
  }
  return data;
}

export function annualEstimates(rows,symbol,asOf){
  const dates=new Set();
  const results=[];
  for(const row of rows){
    const {date}=row;
    if(row.symbol!==symbol||typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||
       !Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||dates.has(date)){
      throw Error('Invalid forecast period');
    }
    dates.add(date);
    if(date<=asOf)continue;
    const period={date};
    for(const key of ['eps','revenue']){
      const count=row[key==='eps'?'numAnalystsEps':'numAnalystsRevenue'];
      if(count==null||count===0)continue;
      const [low,mean,high]=['Low','Avg','High'].map(suffix=>row[key+suffix]);
      if(!Number.isSafeInteger(count)||count<1||!Number.isFinite(mean))throw Error('Invalid consensus');
      const result={mean,count};
      if(low!=null&&high!=null){
        if(!Number.isFinite(low)||!Number.isFinite(high)||low>mean||mean>high)throw Error('Invalid range');
        Object.assign(result,{low,high});
      }
      period[key]=result;
    }
    if(period.eps||period.revenue)results.push(period);
  }
  return results.sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
}
