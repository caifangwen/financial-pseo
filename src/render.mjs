import {iexTerms} from './iex-history.mjs';
import {bulkSource} from './observations.mjs';
import {seriesChart} from './series-chart.mjs';
import {portalHeader,portalFooter,portalHome,securityNavigator,historyWidget,ratiosView,screener,toolsHome,investmentTool,marketDiscovery,disclosureMap,statements,fxHistoryView,dataStatus,treasuryView} from './portal.mjs';
import { securities, currencies, metrics, facets, slug, widgetSymbol } from '../data/catalog.mjs';
import { historicalRates,stockPath,currencyPath,pairPath,records,snapshot,fundReport } from './model.mjs';
const h = value => String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const link = (path,label) => '<a href="'+h(path)+'">'+h(label)+'</a>';
const list = items => '<ul class="link-list">'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>';
const money = v => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(v);
const row = (values,tag='td') => '<tr>'+values.map(v=>'<'+tag+'>'+v+'</'+tag+'>').join('')+'</tr>';
const table = (head,rows) => '<div class="table-wrap"><table><thead>'+row(head.map(h),'th')+'</thead><tbody>'+rows.map(r=>row(r)).join('')+'</tbody></table></div>';
const securityTable = items => table(['Symbol','Company','Exchange','Sector'],items.map(s=>[link(stockPath(s),s.symbol),h(s.name),h(s.exchange),link('/markets/'+s.sector+'/',s.sector)]));
const panel = (title,body) => '<section class="panel"><h2>'+h(title)+'</h2>'+body+'</section>';
const componentNote='‡ Calculated from the same filing. Total liabilities equal current plus noncurrent liabilities. Parent equity equals consolidated equity less noncontrolling interests. Rounding can affect totals.';
const amountText=r=>(r.components?'‡ ':'')+money(r.value);
const factsSource = s => '<p class="muted">Source: '+link('https://www.sec.gov/edgar/browse/?CIK='+s.cik,'SEC EDGAR filings')+' · Annual USD values, sorted by reporting period. '+componentNote+'</p>';
const sectionLinks = (s,pages) => {
  const entries=[...pages.values()].filter(p=>p.path.startsWith(stockPath(s))&&p.path!==stockPath(s));
  return entries.length?list(entries.map(p=>link(p.path,p.title))):'<p>Financial statements are not yet available in the current dataset.</p>';
};
const currencyLinks = a => list(currencies.filter(b=>a.code!==b.code).map(b=>link(pairPath(a,b),a.code+' to '+b.code)));
const comparePath = (a,b) => '/compare/'+[slug(a),slug(b)].sort().join('-vs-')+'/';
const marketWidget = s => {
  const symbol=widgetSymbol(s);
  return '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/symbols/'+h(symbol.replace(':','-'))+'/" rel="noopener nofollow" target="_blank">'+h(s.symbol)+' chart on TradingView</a></div><script type="application/json" data-widget-src="https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js">'+JSON.stringify({symbols:[[s.symbol,symbol+'|1D']],chartOnly:false,width:'100%',height:420,locale:'en',colorTheme:'light',autosize:false,showVolume:true,showMA:false,scalePosition:'right',scaleMode:'Normal',fontFamily:'-apple-system, BlinkMacSystemFont, Trebuchet MS, Roboto, sans-serif',fontSize:'10',noTimeScale:false,valuesTracking:'1',changeMode:'price-and-percent',chartType:'area',headerFontSize:'medium',lineWidth:2,dateRanges:['1d|1','1m|30','3m|60','12m|1D','60m|1W','all|1M']})+'</script></div><p class="muted">Market data provided by TradingView. Timing and availability depend on the exchange and data entitlement. The source displays its own delay and market status.</p>';
};
const fundamentalsWidget = s => {
  const symbol=widgetSymbol(s);
  return '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/symbols/'+h(symbol.replace(':','-'))+'/financials-overview/" rel="noopener nofollow" target="_blank">'+h(s.symbol)+' fundamentals</a> by TradingView</div><script type="application/json" data-widget-src="https://s3.tradingview.com/external-embedding/embed-widget-financials.js">'+JSON.stringify({symbol,colorTheme:'light',displayMode:'adaptive',isTransparent:false,locale:'en',width:'100%',height:550})+'</script></div><p class="muted">Fundamental data is hosted and refreshed by TradingView. Fiscal periods and availability are displayed by the provider.</p>';
};
const fundLinks = s => '<p>'+link(s.issuer,'Issuer fund profile and disclosures')+(s.report?' · '+link(s.report,s.reportKind?.endsWith('fact-sheet')?'Fund fact sheet (PDF)':'Annual shareholder report (PDF)'):'')+(s.annualReport?' · '+link(s.annualReport,'Annual shareholder report (PDF)'):'')+'</p>';
const fundDetails = (s,report) => table(['Fund statistic','Reported value'],[
  ['Reporting period',h(report.period)],
  ['Net assets',money(report.netAssets)],
  ['Number of portfolio holdings',h(report.holdings?.toLocaleString('en-US')??'—')],
  [report.kind==='sec-report'?'Reported annual expenses ratio':'Expense ratio',Number.isFinite(report.expenseRatio)?h(report.expenseRatio)+'%':'—'],
  ...fundPerformance.map(([name,get])=>[name,get(report)]),
  ['Net investment advisory fees',Number.isFinite(report.advisoryFees)?money(report.advisoryFees):'—'],
  ['Portfolio turnover rate',Number.isFinite(report.turnoverPercent)?h(report.turnoverPercent)+'%':'—']
])+ '<p class="muted">Source: '+link(report.source,report.kind==='fact-sheet'?'Issuer fund fact sheet':report.kind==='sec-report'?'SEC annual filing':'Issuer annual shareholder report')+'. Values are as of the reporting period. NAV returns end on the report date. Historical costs paid may differ from current prospectus fees. Past performance does not predict future returns.</p>'+fundLinks(s);
const calculator = () => '<form id="mortgage-form" class="calculator"><label>Loan amount (USD)<input id="principal" type="number" min="0" step="1000" value="300000" required></label><label>Annual interest (%)<input id="interest" type="number" min="0" max="100" step="0.01" value="6" required></label><label>Term (years)<input id="years" type="number" min="1" max="50" step="1" value="30" required></label><button>Calculate</button><div class="result" aria-live="polite" id="mortgage-result"></div></form>';
function content(page,pages) {
  const {s,m,rows,a,b,value,type,sector,facet,available}=page.data;
  switch(page.kind){
    case 'home': return portalHome(securityTable);
    case 'screener': return screener(type);
    case 'valuation': return valuationView(s,page.data.history)+panel('Market valuation & fundamentals',fundamentalsWidget(s));
    case 'dividends': return dividendHistory(s,page.data.events)+declaredDividends(s,page.data)+panel('Dividend and financial data',fundamentalsWidget(s))+panel('Dividend income calculator',link('/tools/dividend-income/','Estimate dividend income')+'<p>Dividend distributions and yields vary with corporate declarations and market prices.</p>');
    case 'forecast': return forecastView(s,page.data.market);
    case 'history': return priceView(s,page.data.market);
    case 'ratios': return ratiosView(s,page.data.calculated);
    case 'watchlist': return '<section class="panel"><div id="watchlist-items" aria-live="polite"></div></section><section class="panel"><h2>Recently viewed</h2><div id="recent-items"></div></section>';
    case 'tools': return toolsHome();
    case 'investment-tool': return investmentTool(page.data.id);
    case 'directory': return '<div class="directory-actions">'+link(type==='stocks'?'/screener/':'/etf-screener/','Open '+(type==='stocks'?'stock':'ETF')+' screener →')+'</div>'+panel('Listed '+type,securityTable(securities.filter(s=>s.type===type)));
    case 'treasury':
    case 'treasury-rate': return treasuryView(page,pages);
    case 'movers':
    case 'sector-performance':
    case 'live-screener':
    case 'etf-heatmap':
    case 'heatmap': return (page.kind==='movers'?venueMovers(pages):'')+disclosureMap(page.kind)+panel(page.title,marketDiscovery(page.kind))+panel('Explore markets',list([link('/markets/','All sectors'),link('/markets/movers/','Market movers'),link('/markets/sector-performance/','Sector performance'),link('/markets/heatmap/','Market heatmap'),link('/markets/etf-heatmap/','ETF heatmap'),link('/markets/live-screener/','Live stock screener')]));
    case 'markets': return '<div class="tool-card-grid">'+[...(pages.has('/treasury/')?[['/treasury/','US Treasury yields']]:[]),['/markets/movers/','Market movers'],['/markets/sector-performance/','Sector performance'],['/markets/heatmap/','Market heatmap'],['/markets/live-screener/','Live stock screener'],['/markets/etf-heatmap/','ETF heatmap'],['/screener/','Fundamental screener']].map(([url,title])=>'<a class="tool-card" href="'+url+'"><span class="tool-icon">↗</span><h3>'+title+'</h3></a>').join('')+'</div>'+panel('Sectors',list([...new Set(securities.map(s=>s.sector))].map(sec=>link('/markets/'+sec+'/',sec))));
    case 'sector': return panel('Securities',securityTable(securities.filter(s=>s.sector===sector)));
    case 'entity': return entityQuote(s,pages)+'<div class="summary-grid"><div class="stat"><span>Symbol</span><strong>'+h(s.symbol)+'</strong></div><div class="stat"><span>Exchange</span><strong>'+h(s.exchange)+'</strong></div><div class="stat"><span>Sector</span>'+link('/markets/'+s.sector+'/',s.sector)+'</div></div>'+panel('Market price & chart',marketWidget(s))+panel(s.type==='etfs'?'Fund profile':'Company profile','<p>'+h(s.description)+'</p>'+(s.cik?factsSource(s):fundLinks(s)))+(fundReport(s)?panel('Fund statistics',fundDetails(s,fundReport(s))):'')+(s.type==='stocks'?panel('Company fundamentals',fundamentalsWidget(s)):'')+panel('Financial research',sectionLinks(s,pages)||'')+panel('Compare related securities',list(securities.filter(x=>x.type===s.type&&x.id!==s.id&&pages.has(comparePath(s,x))).map(x=>link(comparePath(s,x),s.symbol+' vs '+x.symbol))));
    case 'fund-report': return panel(page.data.report.kind==='fact-sheet'?'Issuer fund fact sheet':page.data.report.kind==='sec-report'?'SEC annual financial disclosure':'Annual shareholder report',fundDetails(s,page.data.report))+fundGrowth(s,page.data.report)+panel('Fund profile',link(stockPath(s),s.name));
    case 'quarterly': return quarterlyView(s,available);
    case 'statement': return panel(page.data.statementTitle,statements(s,available)+factsSource(s))+(page.path.endsWith('/balance-sheet/')?liquidityView(s,'financials'):'');
    case 'financials': return panel('Financial overview',fundamentalsWidget(s))+panel('Annual financial statement',table(['Metric','Latest annual value','Period','Filed'],available.map(m=>{const latest=records(s,m).at(-1);return [link(stockPath(s)+'metrics/'+m.id+'/',m.name),amountText(latest),h(latest.end),h(latest.filed)];}))+factsSource(s));
    case 'metric': {const maximum=Math.max(...rows.map(r=>Math.abs(r.value)),1);return panel(m.name+' by fiscal year','<p>'+h(m.definition)+'</p><div class="bars">'+rows.map(r=>'<div class="bar-row"><span>'+h(r.end)+'</span><div class="bar-track"><i style="width:'+Math.abs(r.value)/maximum*100+'%"></i></div><strong>'+amountText(r)+'</strong></div>').join('')+'</div>'+table(['Period end','Reported value','Filed'],rows.slice().reverse().map(r=>[h(r.end),amountText(r),h(r.filed)+(r.tag?' · '+link(bulkSource,'SEC bulk data'):'')+(r.dataset?' · '+link(r.dataset,'SEC data compiled by RowShelf'):'')+(r.source?' · '+link(r.source,'Annual report'):r.accession?' · '+link('https://www.sec.gov/Archives/edgar/data/'+Number(s.cik)+'/'+r.accession.replaceAll('-','')+'/'+r.accession+'-index.htm','Filing'):'')]))+factsSource(s))+panel('More financial metrics',sectionLinks(s,pages));}
    case 'currencies': return fxMatrix()+panel('Currency directory',table(['Code','Currency','Region'],currencies.map(c=>[link(currencyPath(c),c.code),h(c.name),h(c.region)])));
    case 'currency': return panel('Currency profile','<p>'+h(a.name)+' is the currency associated with '+h(a.region)+'.</p>')+panel('Convert '+a.code,currencyLinks(a));
    case 'pairs': return panel('Choose a base currency',list(currencies.map(c=>link(currencyPath(c),c.name+' ('+c.code+')'))));
    case 'fx-history': return fxHistoryView(a,b,page.data.history)+panel('Currency converter',link(pairPath(a,b),'Convert '+a.code+' to '+b.code));
    case 'pair': return panel('Exchange calculator',value===null?'<p>Reference rates are temporarily unavailable. Check back after the next data refresh.</p>':'<div class="rate">1 '+h(a.code)+' = '+value.toPrecision(6)+' '+h(b.code)+'</div><form class="calculator" id="fx-form" data-rate="'+value+'" data-target="'+h(b.code)+'"><label>Amount in '+h(a.code)+'<input id="fx-amount" type="number" value="100" min="0" step="any" required></label><button>Convert</button><output class="result" id="fx-result" aria-live="polite"></output></form><p class="muted">Reference date '+h(snapshot.fx.date)+' · '+link('https://frankfurter.dev/','Frankfurter / official sources')+' · Excludes transaction fees.</p>')+panel('Related conversions',list([...(pages.has(pairPath(a,b)+'history/')?[link(pairPath(a,b)+'history/',a.code+' to '+b.code+' historical rates')]:[]),link(pairPath(b,a),b.code+' to '+a.code),link(currencyPath(a),a.name),link(currencyPath(b),b.name)]));
    case 'comparisons': {
      const comparisons=[...pages.values()].filter(p=>p.kind==='comparison');
      return '<section class="panel"><div class="screener-controls"><label>Find a comparison<input id="compare-search" type="search" placeholder="Ticker or company name"></label><label>Asset type<select id="compare-type"><option value="">All assets</option><option value="stocks">Stocks</option><option value="etfs">ETFs</option></select></label></div><p id="compare-count" aria-live="polite">'+comparisons.length+' comparisons</p><ul class="link-list" id="comparison-list">'+comparisons.map(p=>'<li data-type="'+p.data.a.type+'" data-search="'+h(p.title+' '+p.data.a.name+' '+p.data.b.name)+'">'+link(p.path,p.title)+'</li>').join('')+'</ul></section>';
    }
    case 'comparison': return compareResearch(a,b);
    case 'mortgages': return panel('Loan structures',list(facets.map(f=>link('/mortgages/'+f.id+'/',f.title))))+panel('Estimate repayments',link('/mortgages/calculator/','Open mortgage calculator'));
    case 'facet': return panel('How it works','<p>'+h(facet.description)+'</p><p>Review the repayment term, annual rate, principal and lender fees before comparing offers.</p>'+link('/mortgages/calculator/','Calculate repayments'));
    case 'calculator': return panel('Monthly principal and interest',calculator()+'<p class="muted">Estimates exclude taxes, insurance and fees. Results assume constant interest and monthly payments.</p>');
    case 'data-status': return dataStatus(pages);
    case 'methodology': return panel('Sources & coverage','<p>SEC Company Facts via '+link(bulkSource,'Japan Open Data Lab (CC0)')+'. Fiscal data uses US GAAP filings within 120 days of period end. Historical amounts can differ from later restatements. For additive metrics, a single quarter may be calculated from two cumulative reports with the same fiscal start and XBRL tag. EPS and dividend per share values are never differenced.</p><p>Fallback financial sample: '+link('https://huggingface.co/datasets/rowshelf/us-company-financials','SEC data compiled and normalized by RowShelf')+'. The sample contains FY2025 facts from SEC bulk files retrieved November 24, 2026. </p><p>Company financial data comes from SEC annual and quarterly filings and verified issuer reports. ETF fund statistics are extracted from issuer shareholder reports. When SEC Company Facts is unavailable, structured annual figures may come from the attributed FY2025 public SEC data sample. Market charts and quotes are embedded from TradingView; data may be delayed by the exchange. Currency conversion uses Frankfurter dated reference rates.</p><p>Metric pages require at least two annual observations for indexing. Conversion pages require a valid dated rate. All calculations use the latest saved source snapshot and show its date. The refresh preserves previous valid observations if a data provider is unavailable.</p><p>Mortgage estimates use standard monthly amortization. Information is for research and education.</p>');
  }
}
export function render(page,pages,origin) {
  const parent=page.path.split('/').filter(Boolean);
  const crumbs=[{path:'/',title:'Home'}];
  for(let i=1;i<=parent.length;i++){const p=pages.get('/'+parent.slice(0,i).join('/')+'/');if(p) crumbs.push(p);}
  const canonical=origin+page.path;
  const related=JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.title,item:origin+c.path}))}).replaceAll('<','\\u003c');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(page.title)+' | Market Atlas</title><meta name="description" content="'+h(page.description)+'"><meta name="robots" content="'+(page.indexable?'index,follow':'noindex,follow')+'"><link rel="canonical" href="'+h(canonical)+'"><meta property="og:title" content="'+h(page.title)+'"><meta property="og:description" content="'+h(page.description)+'"><meta property="og:url" content="'+h(canonical)+'"><script type="application/ld+json">'+related+'</script><script>try{const t=JSON.parse(localStorage.getItem("atlas-theme"));document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}catch{}</script><link rel="stylesheet" href="/style.css"><script defer src="/app.js"></script></head><body>'+portalHeader(page)+'<main id="content">'+ (page.kind==='home'?'':'<div class="breadcrumbs">'+crumbs.map(c=>link(c.path,c.title)).join(' <span>›</span> ')+'</div><div class="page-heading"><h1>'+h(page.title)+'</h1><p>'+h(page.description)+'</p></div>')+(page.data.s?securityNavigator(page.data.s,pages,page.path):'')+content(page,pages)+'</main>'+portalFooter()+'</body></html>';
}

function dividendHistory(s,events){
  if(!events?.length)return '';
  const apple=s.symbol==='AAPL';
  const source=apple?'https://investor.apple.com/dividend-history/default.aspx':'https://www.microsoft.com/en-us/Investor/dividends-and-stock-history.aspx';
  const note=apple?'Issuer history from 2021, supplemented by linked earnings releases. Apple reports unadjusted amounts and does not list ex-dividend dates in this table.':'Quarterly declarations from the Microsoft workbook. Special distributions outside this series are excluded.';
  const points=events.map(e=>({date:e.payable,value:e.amount})).reverse();
  return panel('Declared dividends · USD per share',
    '<p>'+events.length+' declarations by payable date. Future dates are scheduled. Payment is not independently confirmed.</p>'+
    seriesChart(points,{unit:'dividend',label:s.symbol+' quarterly dividend per share by payable date'})+
    '<p class="muted">'+link(source,s.name+' investor relations')+' · '+note+'</p>')+
    panel('Cash dividend schedule',table(['Payable','USD per share','Declared',...(apple?[]:['Ex-dividend']),'Record'],
      events.map(e=>[h(e.payable),'$'+e.amount.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:4}),e.source?link(e.source,e.declared):h(e.declared),...(apple?[]:[h(e.ex)]),h(e.record)])));
}

function quarterlyView(s,available){
  const series=new Map(available.map(m=>[m.id,records(s,m,'quarterly')]));
  const ends=[...new Set([...series.values()].flat().map(r=>r.end))].sort().reverse();
  const revenue=series.get('revenue')??[];
  const chart=revenue.length>1?panel('Quarterly revenue · USD millions',
    seriesChart(revenue.map(r=>({date:r.end,value:r.value/1e6})),{unit:'quarterly',label:s.symbol+' quarterly revenue'})):'';
  const tables=[['Income statement',['revenue','operating-income','net-income','eps']],
    ['Cash flow',['operating-cash-flow','capex']],['Balance sheet',['cash','current-assets','current-liabilities','assets','liabilities','equity']]].map(([title,ids])=>{
    const columns=ids.map(id=>available.find(m=>m.id===id)).filter(Boolean);
    if(!columns.length)return '';
    const rows=ends.flatMap(end=>{
      const entries=columns.map(m=>series.get(m.id).find(r=>r.end===end));
      if(!entries.some(Boolean))return [];
      return [[h(end),...entries.map((r,i)=>r?(r.subtract?'† ':r.components?'‡ ':'')+'$'+(columns[i].id==='eps'?r.value:r.value/1e6).toLocaleString('en-US',{minimumFractionDigits:columns[i].id==='eps'?2:0,maximumFractionDigits:3}):'—')]];
    });
    return panel(title,table(['Quarter end',...columns.map(m=>m.name)],rows));
  }).join('');
  const sources=ends.flatMap(end=>{
    const unique=new Map();
    for(const row of [...series.values()].flat().filter(r=>r.end===end)){
      unique.set(row.source??filing(s,row.accession),[h(end),h(row.filed),link(row.source??filing(s,row.accession),row.source?'Issuer release':'SEC filing')]);
      if(row.subtract)unique.set(row.subtract,[h(end),'Prior period',link(filing(s,row.subtract),'Cumulative through '+row.priorEnd)]);
    }
    return [...unique.values()];
  });
  return chart+liquidityView(s,'quarterly')+'<p>USD millions except diluted EPS in USD per share. Income and cash flow cover a single quarter. Balance sheet figures are period-end snapshots. Capital expenditure is shown as a positive outlay. † Calculated by subtracting the prior cumulative figure. '+componentNote+' Missing values are shown as —.</p><p>'+link(bulkSource,'SEC bulk data via Japan Open Data Lab')+'</p>'+tables+panel('Report sources',table(['Quarter end','Published','Source'],sources));
}

function filing(s,acc){
  return 'https://www.sec.gov/Archives/edgar/data/'+Number(s.cik)+'/'+acc.replaceAll('-','')+'/'+acc+'-index.htm';
}
function declaredDividends(s,{declared,quarterlyDeclared,paid,quarterlyPaid}){
  if(!declared.length&&!quarterlyDeclared.length&&!paid.length&&!quarterlyPaid.length)return '';
  const section=(label,rows)=>rows.length?panel(label,table(['Fiscal period end','USD per share','Filed'],rows.slice().reverse().map(r=>[
    h(r.end),'$'+r.value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:6}),link(filing(s,r.accession),r.filed)
  ]))):'';
  return '<p>Dividend amounts in USD per common share from '+link(bulkSource,'SEC Company Facts')+'. Fiscal period ends are not payment dates. Annual and quarterly figures overlap. Missing periods do not imply a zero dividend. Figures reflect the share basis of the cited filing.</p>'+
    section('Annual declarations',declared)+section('Quarterly declarations',quarterlyDeclared)+
    section('Annual cash dividends paid',paid)+section('Quarterly cash dividends paid',quarterlyPaid);
}

function valuationView(s,history){
  if(!history.length)return '';
  const usd=value=>Number.isFinite(value)?value.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:3}):'—';
  const millions=value=>Number.isFinite(value)?usd(value/1e6):'—';
  const metrics=[['eps','Price / diluted EPS'],['sales','Price / sales'],['book','Price / book'],['fcf','Price / free cash flow']];
  const options=history.map(r=>'<option value="'+r.end+'" data-figures="'+h(JSON.stringify(r))+'">'+r.end+'</option>').join('');
  const results=metrics.map(([key,label])=>'<div><span>'+label+'</span><strong data-multiple="'+key+'">—</strong></div>').join('');
  const controls=`<div id="valuation" class="valuation">
    <p>Enter a hypothetical share price for P/E or a total market capitalization for the other multiples. Use the share basis of the selected filing.</p>
    <div class="screener-controls">
    <label>Fiscal year end<select id="valuation-period">${options}</select></label>
    <label>Share price (USD)<input id="valuation-price" type="number" min="0.000001" step="any" placeholder="Enter price"></label>
    <label>Market cap (USD billions)<input id="valuation-cap" type="number" min="0.000001" step="any" placeholder="Enter value"></label>
    </div>
    <div class="valuation-results" aria-live="polite">${results}</div>
    <p class="muted">Scenario only. No live price is assumed. A dash indicates missing inputs or financial data. N/M indicates a zero or negative denominator.</p>
  </div>`;
  const rows=history.map(r=>[h(r.end),usd(r.eps),millions(r.income),millions(r.sales),(r.derivedBook?'‡ ':'')+millions(r.book),millions(r.fcf)]);
  const tableView=table(['Year end','Diluted EPS','Net income','Revenue','Book equity','Free cash flow'],rows);
  const cash=history.filter(r=>Number.isFinite(r.fcf)).reverse().map(r=>({date:r.end,value:r.fcf/1e6}));
  return panel('Valuation calculator',controls)+panel('Fiscal inputs · USD millions except EPS',tableView+
    '<p>Free cash flow equals operating cash flow less capital expenditure for the same fiscal period. Book equity is fiscal year-end stockholders’ equity. These measures can be less informative for financial institutions. EPS is shown as reported and may reflect different share bases after splits.</p>'+
    (history.some(r=>r.derivedBook)?'<p>'+componentNote+'</p>':'')+link(stockPath(s)+'financials/','Review financial statements and filings'))+
    (cash.length>=2?panel('Free cash flow · USD millions',seriesChart(cash,{unit:'annual',label:s.symbol+' annual free cash flow'})):'');
}

function targetView(market){
  if(!market?.targets)return '';
  const {low,mean,median,high}=market.targets;
  const price=v=>v.toLocaleString('en-US',{style:'currency',currency:'USD'});
  return panel('Analyst price targets · USD',table(['Low','Consensus','Median','High'],[[low,mean,median,high].map(price)])+
    '<p>Retrieved '+market.date+' from '+link('https://site.financialmodelingprep.com/developer/docs/stable/price-target-consensus','Financial Modeling Prep')+'. Targets are analyst opinions and can change. The retrieval date does not identify when each analyst revised a target.</p>');
}
function priceView(s,market){
  const rows=market?.prices;
  const venue=market?.venue==='IEX';
  const attribution=venue?iexDisclosure():"";
  const chart=rows?panel(venue?'IEX daily closes · USD':'Daily closes · USD',attribution+seriesChart(rows.map(r=>({date:r.date,value:r.close})),{label:s.symbol+' closing prices'})+
    '<p>Through '+rows.at(-1).date+' · '+(venue?link('https://marketdata.iex.io/equities/pcaps/index.html','IEX DEEP') : link('https://site.financialmodelingprep.com/developer/docs/stable/historical-price-eod-full','Financial Modeling Prep'))+' · Closing prices exclude dividend reinvestment.</p>'+
    '<details><summary>Daily prices and volume</summary>'+table(['Date','Open','High','Low','Close','Volume'],rows.slice().reverse().map(r=>[r.date,r.open,r.high,r.low,r.close,r.volume.toLocaleString('en-US')]))+'</details>'):'';
  const local=panel('Explore your own price history',`<div class="price-import" data-symbol="${h(s.symbol)}">
    <p>Load a daily CSV for ${h(s.symbol)}. Your file stays in this tab and clears on reload.</p>
    <p class="muted">Use Date, Open, High, Low, Close, Volume and optionally Symbol. Use YYYY-MM-DD dates and ungrouped numbers. Maximum 10,000 rows or 2 MB.</p>
    <label>Daily price CSV <input type="file" accept=".csv,text/csv"></label>
    <button type="button" hidden>Clear</button><p role="status"></p><div data-import-result></div></div>`);
  return chart+panel('Historical prices',historyWidget(s))+local;
}

function forecastView(s,market){
  const estimates=market?.estimates??[];
  const price=n=>Number.isFinite(n)?n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:3}):'—';
  const sections=['eps','revenue'].map(key=>{
    const rows=estimates.filter(r=>r[key]);
    const format=key==='eps'?price:v=>Number.isFinite(v)?money(v):'—';
    return rows.length?panel(key==='eps'?'Analyst EPS estimates · USD':'Analyst revenue estimates · USD',
      table(['Fiscal end','Low','Mean','High','Analysts'],rows.map(r=>{
        const {low,mean,high,count}=r[key];
        return [h(r.date),format(low),format(mean),format(high),count];
      }))+'<p class="muted">Retrieved '+h(market.date)+' from '+link('https://site.financialmodelingprep.com/developer/docs/stable/financial-estimates','Financial Modeling Prep')+'. Analyst coverage varies by period and metric. Forecasts can change.</p>'):'';
  }).join('');
  const external=panel('Analyst research',(sections?'':'<p>Annual analyst consensus is available through the external provider where covered. The calculator below uses hypothetical inputs.</p>')+
    link('https://www.tradingview.com/symbols/'+widgetSymbol(s).replace(':','-')+'/forecast/','View analyst estimates on TradingView'));
  const annual=metrics.filter(m=>['revenue','net-income','eps'].includes(m.id)).flatMap(m=>records(s,m));
  const end=annual.map(r=>r.end).sort().at(-1);
  const eps=records(s,{id:'eps'}).find(r=>r.end===end)?.value;
  const baseline=panel('Starting earnings',end?'<p>Fiscal year ended '+h(end)+' · Reported diluted EPS '+price(eps)+'</p>'+
    '<p>'+(eps>0?'The starting EPS uses this filing. Check the share basis after any stock split.':'A positive reported EPS is unavailable for this fiscal year. Enter your own positive earnings assumption to model a scenario.')+'</p>'+
    link(stockPath(s)+'financials/','Review annual statements'):'<p>No annual data available.</p>');
  return sections+targetView(market)+external+baseline+investmentTool('earnings-scenario',{eps:eps>0?eps:''});
}

function liquidityView(s,period){
  const assets=records(s,{id:'current-assets'},period);
  const debt=records(s,{id:'current-liabilities'},period);
  const matched=assets.flatMap(a=>{
    const b=debt.find(b=>b.end===a.end&&a.accession&&a.accession===b.accession);
    return b&&b.value>0?[{date:a.end,value:a.value/b.value,capital:a.value-b.value}]:[];
  });
  if(!matched.length)return '';
  const latest=matched.at(-1);
  const chart=matched.length>1?seriesChart(matched.map(({date,value})=>({date,value})),{unit:period==='quarterly'?'quarterly':'annual',label:s.symbol+' current ratio'}):'';
  return panel('Short-term liquidity','<div class="summary-grid"><div class="stat"><span>Current ratio</span><strong>'+latest.value.toFixed(2)+'×</strong></div><div class="stat"><span>Working capital</span><strong>'+money(latest.capital)+'</strong></div><div class="stat"><span>As of</span><strong>'+latest.date+'</strong></div></div>'+chart+
    '<p class="muted">The current ratio divides current assets by current liabilities. Working capital subtracts current liabilities from current assets. Only matched dates from the same filing are included.</p>'+
    '<details><summary>Liquidity history</summary>'+table(['Period end','Current ratio','Working capital'],matched.reverse().map(r=>[r.date,r.value.toFixed(2)+'×',money(r.capital)]))+'</details>');
}

const fundPerformance=[
  ...[1,5,10].map(years=>[years+'Y NAV total return'+(years>1?' · annualized':''),r=>{
    const value=r.navReturns?.[years];
    return Number.isFinite(value)?'<span class="'+(value<0?'negative':'positive')+'">'+value.toFixed(2)+'%</span>'+(years>1&&r.annualNavHistory?' (calculated)':''):'—';
  }]),
  ['Costs paid · annual report',r=>Number.isFinite(r.annualCostPercent)?r.annualCostPercent+'%':'—'],
  ['Costs on hypothetical $10,000',r=>Number.isFinite(r.costPerTenThousand)?'$'+r.costPerTenThousand:'—']
];

function compareResearch(a,b){
  const pair=[a,b];
  const grid=rows=>table(['Metric',a.symbol,b.symbol],rows);
  const profile=panel('Profiles',grid([['Name',...pair.map(s=>link(stockPath(s),s.name))],
    ['Exchange',...pair.map(s=>h(s.exchange))],['Sector',...pair.map(s=>h(s.sector))],
    ['Description',...pair.map(s=>h(s.description))]]));
  if(a.type==='etfs'){
    const reports=pair.map(fundReport);
    const same=reports.every(r=>r&&r.period===reports[0]?.period);
    const items=[['Net assets',r=>money(r.netAssets)],['Holdings',r=>h(r.holdings??'—')],
      ['Expense ratio',r=>Number.isFinite(r.expenseRatio)?r.expenseRatio+'%':'—'],...fundPerformance];
    return panel('Fund costs and returns','<p>'+(same?'Both reports use the same end date.':'Different end dates. The return windows do not match.')+'</p>'+
      grid([['Period end',...pair.map((s,i)=>reports[i]?link(stockPath(s)+'fund-report/',reports[i].period):'—')],
        ...items.map(([name,get])=>[name,...reports.map(r=>r?get(r):'—')])])+
      '<p class="muted">NAV returns reflect fund performance through each report date. Annual costs paid can differ from the prospectus expense ratio. Past performance does not predict future returns.</p>')+profile;
  }
  const byPeriod=period=>{
    const series=pair.map(s=>metrics.map(m=>records(s,m,period)));
    const dates=series.map(group=>new Set(group.flat().map(r=>r.end)));
    const common=[...dates[0]].filter(d=>dates[1].has(d)).sort().reverse();
    const latest=dates.map(d=>[...d].sort().at(-1));
    const rows=metrics.map((m,i)=>[m.name,...series.map((group,j)=>{
      const r=group[i].find(r=>r.end===latest[j]);
      if(!r)return '—';
      const label=(r.subtract?'† ':r.components?'‡ ':'')+(m.id==='eps'?r.value.toLocaleString('en-US',{style:'currency',currency:'USD'}):money(r.value));
      return link(stockPath(pair[j])+(period==='quarterly'?'quarterly/':'metrics/'+m.id+'/'),label);
    })]);
    const trend=common.flatMap(date=>{
      const entries=series.map(group=>group[metrics.findIndex(m=>m.id==='revenue')].find(r=>r.end===date));
      return entries.every(Boolean)?[[date,...entries.map(r=>(r.subtract?'† ':'')+money(r.value))]]:[];
    });
    return panel(period==='quarterly'?'Latest quarter':'Latest fiscal year',
      '<p>'+(latest[0]===latest[1]?'Matching end dates.':'Different reporting dates. Each column uses its own period.')+'</p>'+
      grid([['Period end',...latest.map(d=>d??'—')],...rows])+
      (trend.length?'<details><summary>Revenue at matching period ends</summary>'+table(['Period end',a.symbol,b.symbol],trend)+'</details>':'')+
      '<p class="muted">† Derived from cumulative reports. '+componentNote+' Select a value for source details.</p>');
  };
  return byPeriod('quarterly')+byPeriod('financials')+profile;
}

function fundGrowth(s,report){
  const amounts=[1,5,10].filter(n=>Number.isFinite(report.navReturns?.[n]));
  if(!amounts.length)return '';
  const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  const annual=report.annualNavHistory;
  const scenario=panel('Historical investment value',
    '<p>Each period ends on '+h(report.period)+'. The examples assume reinvestment at net asset value, excluding personal taxes and trading costs.</p>'+
    '<label class="fund-principal">Starting amount (USD) <input type="number" value="10000" min="0.01" step="any" max="1000000000000" data-principal></label>'+
    '<div class="summary-grid" aria-live="polite">'+amounts.map(n=>{
      const factor=(1+report.navReturns[n]/100)**n;
      return '<div class="stat"><span>'+n+' year'+(n===1?'':'s')+' · '+((factor-1)*100).toFixed(2)+'% total</span><strong data-nav-factor="'+factor+'">'+usd(10000*factor)+'</strong></div>';
    }).join('')+'</div><p class="muted">Approximate values based on rounded annualized returns. Actual share prices can differ from NAV.</p>');
  if(!annual?.length)return scenario;
  const chart=seriesChart(annual.map(({date,value})=>({date,value})),{unit:'annual',label:s.symbol+' fiscal-year NAV total returns in percent'});
  return panel('Fiscal-year NAV total returns (%)',chart+
    '<p>The five- and ten-year rates are calculated from rounded annual NAV total returns. We compound the yearly growth factors, then take the geometric average. Results may differ slightly from calculations using unrounded daily values.</p>'+
    table(['Fiscal end','Annual NAV return','Source'],annual.slice().reverse().map(r=>[h(r.date),r.value.toFixed(2)+'%',link(r.source,'SEC Form 10-K')])))+scenario;
}

function fxMatrix(){
  const days=Object.entries(historicalRates.observations).sort(([a],[b])=>b.localeCompare(a));
  if(!days.length)return '';
  const [date,rates]=days[0];
  const options=days.map(([day,values])=>`<option data-values="${h(JSON.stringify(values))}">${h(day)}</option>`).join('');
  const rows=currencies.map(a=>`<tr><th scope="row">${a.code}</th>`+currencies.map(b=>{
    if(a===b)return '<td>—</td>';
    const value=rates[b.code]/rates[a.code];
    return `<td><a href="${pairPath(a,b)}history/" data-base="${a.code}" data-quote="${b.code}" title="${a.code} → ${b.code} history">${value>0&&Number.isFinite(value)?value.toPrecision(5):'—'}</a></td>`;
  }).join('')+'</tr>').join('');
  return panel('Cross rates',`<div class="fx-grid">
    <p>Read across a row to see what one unit buys. Select a pair for its price history.</p>
    <div class="fx-controls" hidden><label>As of <select>${options}</select></label>
    <label>View <select><option value="0">Exchange rate</option>${[1,5,21,63,252].map(n=>`<option value="${n}">Change · ${n} session${n===1?'':'s'}</option>`).join('')}</select></label></div>
    <p aria-live="polite">Frankfurter · ${date} · Daily reference rates</p>
    <div class="table-wrap"><table aria-label="Currency cross rates"><thead><tr><th scope="col">Base</th>${currencies.map(c=>`<th scope="col">${c.code}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></div>`);
}

function iexDisclosure(){return '<p>Data provided for free by IEX. By accessing or using IEX Historical Data, you agree to the '+link(iexTerms,'IEX Historical Data Terms of Use')+'.</p><p>Regular-session trades on IEX only. These unadjusted figures exclude other exchanges and may differ from consolidated prices and volumes. For reference only.</p>'}

function venueMovers(pages){
  const listings=[...pages.values()].filter(p=>p.kind==='history'&&p.data.market?.venue==='IEX');
  const dates=[...new Set(listings.flatMap(p=>p.data.market.prices.slice(-2).map(r=>r.date)))].sort();
  if(dates.length<2)return '';
  const [before,after]=dates.slice(-2);
  const ranked=listings.flatMap(p=>{
    const [a,b]=p.data.market.prices.slice(-2);
    if(a.date!==before||b.date!==after)return [];
    return [{symbol:p.data.s.symbol,path:p.path,change:(b.close/a.close-1)*100,...b}];
  }).sort((a,b)=>b.change-a.change);
  if(!ranked.length)return '';
  const rows=ranked.map(r=>[link(r.path,r.symbol),r.close.toFixed(4),(r.change>0?'+':'')+r.change.toFixed(2)+'%',r.volume.toLocaleString('en-US')]);
  const headers=['Symbol','Last trade · USD','Change','IEX shares'];
  return panel('IEX session movers',iexDisclosure()+
    `<p>${before} → ${after} · ${rows.length} securities with trades on both dates · Ranked by change in last trade price.</p>`+
    table(headers,rows.filter((_,i)=>i<5||i>=rows.length-5))+
    (rows.length>10?'<details><summary>All '+rows.length+' securities</summary>'+table(headers,rows)+'</details>':''));
}

function entityQuote(s,pages){
  const market=pages.get(stockPath(s)+'history/')?.data.market;
  const rows=market?.prices;
  if(!rows||rows.length<2)return '';
  const [previous,last]=rows.slice(-2);
  const change=100*(last.close/previous.close-1);
  const venue=market.venue==='IEX';
  const dollars=value=>value.toLocaleString('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:4});
  return panel(venue?'Latest IEX session':'Latest daily session',
    '<div class="quote-head"><strong>'+dollars(last.close)+'</strong><span class="quote-change" data-direction="'+(change>=0?'up':'down')+'">'+(change>0?'+':'')+change.toFixed(2)+'%</span></div>'+
    '<p class="muted">'+last.date+' · Change since '+previous.date+'</p>'+
    '<div class="summary-grid">'+[['Open',dollars(last.open)],['High',dollars(last.high)],['Low',dollars(last.low)],['Volume',last.volume.toLocaleString('en-US')]].map(([label,value])=>'<div class="stat"><span>'+label+'</span><strong>'+value+'</strong></div>').join('')+'</div>'+
    seriesChart(rows.map(r=>({date:r.date,value:r.close})),{label:s.symbol+' daily closes'})+
    '<p>'+link(stockPath(s)+'history/','View full price history')+'</p>'+
    (venue?iexDisclosure():''));
}
