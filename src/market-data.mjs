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
  if(!env.FMP_API_KEY||[...enabled].some(k=>!['prices','targets'].includes(k)))throw Error('Check FMP settings');
  const date=new Date().toISOString().slice(0,10);
  for(const {symbol,type} of securities){
    const result={date};
    for(const kind of enabled){
      if(kind==='targets'&&type!=='stocks')continue;
      const endpoint=kind==='prices'?'historical-price-eod/full':'price-target-consensus';
      try{
        const url=new URL('https://financialmodelingprep.com/stable/'+endpoint);
        url.searchParams.set('symbol',symbol);
        url.searchParams.set('apikey',env.FMP_API_KEY);
        const response=await request(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
        if(!response.ok)throw Error();
        const rows=await response.json();
        if(Array.isArray(rows)&&!rows.length)continue;
        if(!Array.isArray(rows)||rows.some(row=>row?.symbol!==symbol))throw Error('Unexpected symbol');
        result[kind]=kind==='prices'?dailyPrices(rows,symbol).slice(-260):consensus(rows,symbol);
      }catch{
        throw Error('FMP '+kind+' unavailable or invalid for '+symbol+'. Build stopped before publication.');
      }
    }
    data.set(symbol,result);
  }
  return data;
}
