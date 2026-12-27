import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry,rate,pairHistory} from '../src/model.mjs';
import {render} from '../src/render.mjs';
import {currencies} from '../data/catalog.mjs';
const pages=registry();
const origin='https://example.com';
test('all internal links resolve to registered URLs and each page has a canonical',()=>{
  for(const page of pages.values()){
    const html=render(page,pages,origin);
    assert.ok(html.includes('rel="canonical" href="'+origin+page.path+'"'),page.path);
    for(const [,path] of html.matchAll(/href="(\/[^"]*)"/g)){
      if(path==='/style.css') continue;
      assert.ok(pages.has(path),page.path+' links to '+path);
    }
  }
});
test('route registry includes all four architecture patterns',()=>{
  for(const path of ['/stocks/nasdaq-aapl/','/stocks/nasdaq-aapl/metrics/revenue/','/convert/usd-to-eur/','/mortgages/fixed-rate/']) assert.ok(pages.has(path),path);
  assert.ok(!pages.has('/convert/usd-to-usd/'));
  assert.ok(!pages.has('/etfs/nasdaq-qqq/financials/'));
  assert.ok(!pages.has('/compare/nasdaq-msft-vs-nasdaq-aapl/'));
});
test('reference rates are reciprocal and dated',()=>{
  const a=currencies.find(c=>c.code==='USD'), b=currencies.find(c=>c.code==='EUR');
  const ab=rate(a,b),ba=rate(b,a);
  if(ab!==null) assert.ok(Math.abs(ab*ba-1)<1e-12);
  assert.equal(pages.get('/convert/usd-to-eur/').indexable,ab!==null);
});

test('portal routes render functional research entry points',()=>{
  for(const [path,marker] of [
    ['/','Market overview'],['/screener/','screen-rows'],['/etf-screener/','screen-rows'],
    ['/watchlist/','watchlist-items'],['/tools/compound-interest/','investment-form'],
    ['/stocks/nasdaq-aapl/history/','embed-widget-advanced-chart.js'],
    ['/stocks/nasdaq-aapl/income-statement/','Annual reporting periods'],
    ['/markets/movers/','embed-widget-hotlists.js'],
    ['/markets/sector-performance/','US sector ETFs'],['/markets/heatmap/','tv-heatmap']
  ]){
    assert.ok(pages.has(path),path);
    assert.ok(render(pages.get(path),pages,origin).includes(marker),path);
  }
});

test('historical FX is reciprocal and has an indexable route when populated',()=>{
  const a=currencies.find(c=>c.code==='USD'),b=currencies.find(c=>c.code==='EUR');
  const forward=pairHistory(a,b),reverse=pairHistory(b,a);
  assert.equal(forward.length,reverse.length);
  for(let i=0;i<forward.length;i++){
    assert.equal(forward[i].date,reverse[i].date);
    assert.ok(Math.abs(forward[i].value*reverse[i].value-1)<1e-12);
  }
  if(forward.length>=5) assert.ok(pages.get('/convert/usd-to-eur/history/').indexable);
});

test('Treasury research links to available maturity histories',()=>{
  const home=pages.get('/treasury/');
  if(!home)return;
  const tenYear=pages.get('/treasury/10-year/');
  assert.ok(tenYear?.data.history.length>=5);
  assert.ok(render(home,pages,origin).includes('/treasury/10-year/'));
  assert.ok(render(tenYear,pages,origin).includes('Daily yields'));
});
test('screeners supply numeric inputs and preserve missing observations',()=>{
  for(const [path,keys] of [['/screener/',['revenue','income','margin']],['/etf-screener/',['assets','holdings','fee']]]){
    const html=render(pages.get(path),pages,origin);
    const rows=html.match(/<tr data-name="[^>]+>/g);
    assert.ok(rows.length);
    for(const key of keys){
      assert.ok(html.includes('data-limit="'+key+'"'));
      for(const row of rows){
        const raw=row.match(new RegExp('data-'+key+'="([^"]*)"'))?.[1];
        assert.ok(raw===''||Number.isFinite(Number(raw)));
      }
    }
  }
});
test('issuer dividends have ordered dates, matching charts and independent indexing',()=>{
  for(const ticker of ['aapl','msft','adbe']){
    const page=pages.get('/stocks/nasdaq-'+ticker+'/dividends/');
    const events=page.data.events;
    assert.equal(page.indexable,!!(events?.length||page.data.declared.length||page.data.quarterlyDeclared.length||page.data.paid.length||page.data.quarterlyPaid.length));
    if(!events)continue;
    const html=render(page,pages,origin);
    assert.match(html,/data-chart-unit="dividend"/);
    assert.ok(events.length>=24);
    events.forEach((event,i)=>{
      assert.ok(event.amount>0 && event.declared<=event.record && event.record<=event.payable);
      assert.ok(!i||event.payable<events[i-1].payable);
      assert.ok(html.includes(event.payable));
    });
    if(ticker==='aapl')assert.ok(events.some(e=>e.payable==='2026-11-16'&&e.amount===0.27));
  }
});
test('Microsoft quarterly disclosures contain reconciled single-quarter data',async()=>{
  const {snapshot}=await import('../src/observations.mjs');
  const reports=snapshot.quarterly['us-microsoft'];
  assert.ok(reports.revenue.length>=12);
  for(const {end,source} of reports.revenue){
    if(!source?.includes('microsoft.com'))continue;
    const value=key=>reports[key].find(r=>r.end===end).value;
    assert.equal(value('assets'),value('liabilities')+value('equity'));
    assert.ok(value('eps')>0&&value('eps')<100);
    if(end==='2026-06-30'){
      assert.equal(value('revenue'),90007000000);
      assert.equal(value('operating-cash-flow'),55441000000);
    }
  }
  const html=render(pages.get('/stocks/nasdaq-msft/quarterly/'),pages,origin);
  assert.match(html,/data-chart-unit="quarterly"/);
  assert.match(html,/Report sources/);
});
test('SEC mirror data has distinct fiscal ends, valid filing IDs and traceable differences',async()=>{
  const {readFileSync}=await import('node:fs');
  const data=JSON.parse(readFileSync(new URL('../data/xbrl.json',import.meta.url)));
  const acc=/^\d{10}-\d{2}-\d{6}$/;
  assert.match(data.revision,/^[a-f0-9]{40}$/);
  for(const period of ['financials','quarterly']){
    for(const series of Object.values(data[period])){
      for(const [metric,rows] of Object.entries(series)){
        assert.equal(new Set(rows.map(r=>r.end)).size,rows.length);
        for(const r of rows){
          assert.match(r.accession,acc);
          assert.ok(Number.isFinite(r.value)&&r.filed>=r.end);
          if(r.subtract){
            assert.equal(period,'quarterly');
            assert.match(r.subtract,acc);
            assert.ok(!['eps','declared','paid'].includes(metric));
            const days=(Date.parse(r.end)-Date.parse(r.priorEnd))/86400000;
            assert.ok(days>=76&&days<=106);
          }else if(r.days){
            assert.ok(period==='financials'?r.days>=330&&r.days<=390:r.days>=76&&r.days<=106);
          }
        }
      }
    }
  }
  const quarters=[...pages.values()].filter(p=>p.kind==='quarterly');
  assert.ok(quarters.length>=80);
  assert.ok([...pages.values()].filter(p=>p.kind==='dividends'&&p.indexable).length>=45);
  for(const page of quarters){
    const html=render(page,pages,origin);
    assert.ok(html.includes('Report sources')&&!html.includes('undefined-index.htm'));
  }
});
test('valuation inputs use matching fiscal periods and separate missing data from losses',async()=>{
  const {records}=await import('../src/observations.mjs');
  const valuations=[...pages.values()].filter(p=>p.kind==='valuation');
  assert.equal(valuations.length,[...pages.values()].filter(p=>p.kind==='dividends').length);
  for(const page of valuations){
    const {s,history}=page.data;
    assert.ok(history.length>=2);
    assert.match(render(page,pages,origin),/data-multiple="fcf"/);
    for(const row of history){
      const metric=id=>records(s,{id}).find(r=>r.end===row.end)?.value;
      const cash=metric('operating-cash-flow'),capex=metric('capex');
      assert.equal(row.fcf,Number.isFinite(cash)&&capex>=0?cash-capex:undefined);
      assert.equal(row.eps,metric('eps'));
    }
    if(s.symbol==='AMZN')assert.ok(history.every(r=>r.end.endsWith('-12-31')));
  }
});
test('report coverage ledger lists every security and dated source ranges',async()=>{
  const {securities}=await import('../data/catalog.mjs');
  const html=render(pages.get('/data-status/'),pages,origin);
  for(const type of ['stocks','etfs']){
    const count=securities.filter(s=>s.type===type).length;
    assert.equal(html.split('<tr data-type="'+type+'"').length-1,count);
  }
  assert.match(html,/dates through \d{4}-\d{2}-\d{2}/);
  assert.match(html,/Latest curve \d{4}-\d{2}-\d{2}/);
});
test('Apple fourth-quarter releases reconcile to SEC single-quarter totals',async()=>{
  const {readFileSync}=await import('node:fs');
  const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
  const apple=data('snapshot').quarterly['us-apple'];
  const sec=data('xbrl').quarterly['us-apple'];
  const events=data('dividends').AAPL;
  for(const [end,eps] of [['2024-09-28',0.97],['2025-09-27',1.85],['2026-09-26',2.10]]){
    if(end<apple.eps[0].end)continue;
    const row=apple.eps.find(r=>r.end===end);
    assert.equal(row.value,eps);
    assert.ok(row.source.startsWith('https://www.apple.com/newsroom/pdfs/'));
    assert.ok(events.some(e=>e.source===row.release&&e.declared===row.filed));
  }
  for(const key of ['revenue','net-income','operating-income','eps']){
    for(const r of apple[key]){
      const match=sec[key].find(item=>item.end===r.end);
      if(match)assert.equal(r.value,match.value);
    }
  }
});
test('derived balance sheet values have same-filing inputs and disclosed formulas',async()=>{
  const {snapshot}=await import('../src/observations.mjs');
  const {securities}=await import('../data/catalog.mjs');
  const {stockPath}=await import('../src/model.mjs');
  for(const period of ['quarterly','financials']){
    let count=0;
    for(const s of securities.filter(s=>s.cik)){
      const series=snapshot[period][s.id];
      const path=stockPath(s)+(period==='quarterly'?'quarterly/':'balance-sheet/');
      const html=render(pages.get(path),pages,origin);
      if(html.includes('Short-term liquidity'))count++;
      for(const key of ['equity','liabilities']){
        const rows=series[key]??[];
        assert.equal(new Set(rows.map(r=>r.end)).size,rows.length);
        for(const row of rows.filter(r=>r.components)){
          const [a,b]=row.components.map(id=>series[id].find(t=>t.end===row.end&&t.accession===row.accession).value);
          assert.equal(row.value,key==='equity'?a-b:a+b);
          assert.ok(html.includes('‡ $'));
        }
      }
    }
    assert.ok(count>=70);
  }
});
test('fund performance preserves horizons, sign, reporting dates and cost basis',async()=>{
  const {snapshot}=await import('../src/observations.mjs');
  const funds=Object.values(snapshot.fundReports);
  assert.ok(funds.every(f=>Number.isFinite(f.navReturns?.[1])));
  assert.ok(funds.filter(f=>Number.isFinite(f.navReturns[10])).length===funds.length);
  for(const f of funds){
    for(const n of Object.values(f.navReturns))assert.ok(Number.isFinite(n)&&n>=-100);
    if(f.annualCostPercent!=null)assert.ok(Number.isFinite(f.costPerTenThousand));
  }
  const tlt=snapshot.fundReports['us-tlt'];
  if(tlt.period==='2026-02-28')assert.equal(tlt.navReturns[5],-5.76);
  const pair=render(pages.get('/compare/nasdaq-qqq-vs-nysearca-spy/'),pages,origin);
  assert.match(pair,/10Y NAV total return/);
  const stocks=render(pages.get('/compare/nasdaq-aapl-vs-nasdaq-msft/'),pages,origin);
  assert.match(stocks,/Latest quarter/);
  assert.match(stocks,/Latest fiscal year/);
});
test('GLD compounds contiguous annual returns and rejects gaps or mismatched dates',async()=>{
  const {annualizedNav,snapshot}=await import('../src/observations.mjs');
  const fund=snapshot.fundReports['us-gld'];
  const rows=fund.annualNavHistory;
  assert.equal(annualizedNav(rows,'2026-09-30',5).toFixed(2),'18.63');
  assert.equal(annualizedNav(rows,'2026-09-30',10).toFixed(2),'11.74');
  assert.equal(annualizedNav(rows.filter(r=>r.date!=='2024-09-30'),'2026-09-30',5),null);
  assert.equal(annualizedNav(rows,'2026-12-31',5),null);
  assert.ok(Math.abs(annualizedNav([{date:'2024-09-30',value:25},{date:'2025-09-30',value:-20}],'2025-09-30',2))<1e-9);
});
test('native market maps cover each security with dated metrics and internal research links',async()=>{
  const {securities}=await import('../data/catalog.mjs');
  const {stockPath}=await import('../src/model.mjs');
  for(const [path,type,layers] of [['/markets/heatmap/','stocks',2],['/markets/etf-heatmap/','etfs',3]]){
    const html=render(pages.get(path),pages,origin);
    const items=securities.filter(s=>s.type===type);
    assert.equal(html.split('data-layer=').length-1,items.length*layers);
    for(const s of items){
      assert.ok(html.includes('href="'+stockPath(s)+(type==='stocks'?'financials/':'fund-report/')+'"'));
    }
    assert.match(html,/data-layer="0" [^>]*><b>[^<]+<\/b><span>[^<]+%<\/span><small>\d{4}-\d{2}-\d{2}/);
  }
});
