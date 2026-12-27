import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePrices,dailyPrices} from '../public/prices.js';
import {loadMarkets,consensus} from '../src/market-data.mjs';
import {registry} from '../src/model.mjs';
import {render} from '../src/render.mjs';
const input='Date,Open,High,Low,Close,Volume,Symbol\n2025-02-02,11,13,10,12,55,AAPL\n2025-02-01,10,12,9,10,60,AAPL';
test('local prices use validated, sorted daily candles',()=>{
  const data=parsePrices(input,'AAPL');
  assert.deepEqual(data.map(r=>r.close),[10,12]);
  for(const bad of ['2025-02-01','2025-02-30','bad'])assert.throws(()=>parsePrices(input.replace('2025-02-02',bad),'AAPL'));
  assert.throws(()=>parsePrices(input,'SPY'));
  assert.throws(()=>parsePrices(input.replace(',55,',',,'),'AAPL'));
  assert.throws(()=>dailyPrices([...data,{...data[0],date:'2025-03-02',high:1}],'AAPL'));
});
test('public build is opt-in, restricts provider calls and keeps keys out of pages',async()=>{
  const list=[{symbol:'AAPL',type:'stocks'},{symbol:'SPY',type:'etfs'}];
  const env={FMP_PUBLIC_DATA:'prices,targets',FMP_API_KEY:'mock-secret'};
  let calls=0;
  const request=async url=>{
    calls++;
    const symbol=url.searchParams.get('symbol');
    return {ok:true,json:async()=>url.pathname.endsWith('full')?parsePrices(input,'AAPL').map(r=>({...r,symbol})):[{symbol,targetLow:10,targetHigh:20,targetMedian:14,targetConsensus:15}]};
  };
  await loadMarkets(list,{},request);assert.equal(calls,0);
  const data=await loadMarkets(list,env,request);
  assert.equal(calls,3);
  const pages=registry(data);
  for(const [path,marker] of [['/stocks/nasdaq-aapl/history/','Daily closes'],['/stocks/nasdaq-aapl/forecast/','Analyst price targets'],['/etfs/nysearca-spy/history/','Daily closes']]){
    const page=pages.get(path);
    assert.ok(page.indexable);
    const html=render(page,pages,'https://example.com');
    assert.ok(html.includes(marker)&&!html.includes(env.FMP_API_KEY));
  }
  assert.throws(()=>consensus([{symbol:'AAPL',targetLow:100,targetHigh:1,targetMedian:3,targetConsensus:2}],'AAPL'));
  await assert.rejects(loadMarkets(list,env,async()=>{throw Error(env.FMP_API_KEY)}),e=>!e.message.includes(env.FMP_API_KEY));
});
