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

test('annual outlook separates analyst coverage by metric and excludes past fiscal periods',async()=>{
  const {annualEstimates}=await import('../src/market-data.mjs');
  const future={symbol:'AAPL',date:'2099-09-30',numAnalystsEps:3,epsAvg:-1,epsLow:-2,epsHigh:0,numAnalystsRevenue:7,revenueAvg:100};
  const input=[future,{...future,date:'2000-01-01'}];
  const result=annualEstimates(input,'AAPL','2026-01-01');
  assert.equal(result.length,1);
  assert.deepEqual(result[0].eps,{count:3,mean:-1,low:-2,high:0});
  assert.deepEqual(result[0].revenue,{count:7,mean:100});
  for(const invalid of [{epsLow:1},{numAnalystsEps:-2},{date:'2099-02-30'},{epsAvg:null}]){
    assert.throws(()=>annualEstimates([{...future,...invalid}],'AAPL','2026-01-01'));
  }
  const data=await loadMarkets([{symbol:'AAPL',type:'stocks'},{symbol:'SPY',type:'etfs'}],
    {FMP_API_KEY:'mock-key',FMP_PUBLIC_DATA:'estimates'},async url=>{
      assert.equal(url.searchParams.get('period'),'annual');
      assert.equal(url.searchParams.get('symbol'),'AAPL');
      return {ok:true,json:async()=>input};
    });
  const pages=registry(data);
  const html=render(pages.get('/stocks/nasdaq-aapl/forecast/'),pages,'https://example.com');
  assert.match(html,/Analyst EPS estimates/);
  assert.match(html,/Analyst revenue estimates/);
  assert.doesNotMatch(html,/2000-01-01|mock-key/);
  assert.ok(!registry().get('/stocks/nasdaq-aapl/forecast/').indexable);
});
test('an enabled but empty market feed cannot replace published data',async()=>{
  for(const feed of ['prices','targets','estimates']){
    await assert.rejects(loadMarkets([{symbol:'AAPL',type:'stocks'}],
      {FMP_API_KEY:'fixture',FMP_PUBLIC_DATA:feed},async()=>({ok:true,json:async()=>[]})),/No usable FMP/);
  }
});

test('publication validation rejects sitemap drift, malformed structured data and secrets',async()=>{
  const {verifyBuild}=await import('../src/verify-build.mjs');
  const {mkdtempSync,writeFileSync,rmSync}=await import('node:fs');
  const {pathToFileURL}=await import('node:url');
  const {tmpdir}=await import('node:os');
  const directory=pathToFileURL(mkdtempSync(tmpdir()+'/atlas-validation-')+'/');
  const save=(name,body)=>writeFileSync(new URL(name,directory),body);
  const pages=new Map([['/',{path:'/',indexable:true,data:{}}]]);
  const verify=()=>verifyBuild(directory,'https://example.com',pages,'private-fixture-value');
  try{
    for(const name of ['app.js','prices.js','style.css','robots.txt','404.html','securities.json'])save(name,'');
    save('sitemap.xml','<loc>https://example.com/sitemap-home-1.xml</loc>');
    const html='<meta name="robots" content="index,follow"><link rel="canonical" href="https://example.com/">';
    save('index.html',html);
    save('sitemap-home-1.xml','');
    assert.throws(verify,/Invalid indexing/);
    save('sitemap-home-1.xml','<loc>https://example.com/</loc>');
    assert.equal(verify(),1);
    save('index.html',html+'<script type="application/ld+json">{</script>');
    assert.throws(verify,SyntaxError);
    save('index.html',html+'private-fixture-value');
    assert.throws(verify,/Private key/);
  }finally{rmSync(directory,{recursive:true,force:true})}
});
