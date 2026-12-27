import {seriesChart} from './series-chart.mjs';
import {maturities,treasuryLatest} from './treasury.mjs';
import { securities, currencies, widgetSymbol, metrics } from '../data/catalog.mjs';
import { stockPath, records, fundReport, snapshot, pairHistory } from './model.mjs';
import { ratioDefinitions, ratios } from './research.mjs';

const escape = value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const anchor=(path,label,cls='')=>'<a class="'+cls+'" href="'+escape(path)+'">'+escape(label)+'</a>';
const cash=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(value);
export const icon=(name)=>({market:'↗',search:'⌕',watch:'☆',theme:'◐',menu:'☰',arrow:'→'}[name]??'');
const metric=(s,id)=>records(s,metrics.find(m=>m.id===id)).at(-1);
export const widget=(file,config,height,label)=>'<div class="market-embed" style="--embed-height:'+height+'px"><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow">'+escape(label)+' by TradingView</a></div><script type="application/json" data-widget-src="https://s3.tradingview.com/external-embedding/'+file+'.js">'+JSON.stringify(config)+'</script></div></div>';
const tickerSymbols=['NASDAQ:AAPL','NASDAQ:MSFT','NASDAQ:NVDA','AMEX:SPY','NASDAQ:QQQ','FX:EURUSD'].map(proName=>({proName,title:proName.split(':')[1]}));
export function portalHeader(page){
  const links=[['/','Overview'],['/stocks/','Stocks'],['/etfs/','ETFs'],['/markets/','Markets'],['/screener/','Screeners'],['/convert/','Currencies'],['/tools/','Tools']];
  return '<header class="site-header"><div class="nav"><a class="brand" href="/"><span class="brand-mark">M</span><span>Market<span class="brand-accent">Atlas</span></span></a><nav id="main-nav" aria-label="Main navigation">'+links.map(([url,label])=>'<a href="'+url+'" '+((url==='/'?page.path==='/':page.path.startsWith(url))?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav><div class="header-actions"><button id="open-search" class="search-trigger" aria-label="Search securities">'+icon('search')+' <span>Search</span> <kbd>⌘ K</kbd></button><a class="icon-button watch-link" href="/watchlist/" aria-label="Watchlist">'+icon('watch')+'</a><button id="theme-toggle" class="icon-button" aria-label="Toggle color theme">'+icon('theme')+'</button><button id="menu-toggle" class="icon-button mobile-menu" aria-label="Toggle navigation" aria-expanded="false">'+icon('menu')+'</button></div></div></header><dialog id="search-dialog" class="search-dialog"><form method="dialog"><button class="close-dialog" aria-label="Close search">×</button></form><label for="global-search">Search stocks and ETFs</label><input id="global-search" type="search" placeholder="Ticker or company name" autocomplete="off"><div id="search-results" class="search-results" aria-live="polite"></div></dialog>';
}
export const portalFooter=()=>'<footer class="site-footer"><div><a class="brand" href="/"><span class="brand-mark">M</span> MarketAtlas</a><p>Financial data, research and tools.</p></div><div class="footer-links">'+[['/markets/','Markets'],['/screener/','Stock screener'],['/etf-screener/','ETF screener'],['/tools/','Calculators'],['/methodology/','Data methodology'],['/data-status/','Data status']].map(([p,l])=>anchor(p,l)).join('')+'</div></footer>';
export function portalHome(securityTable){
  const covered=securities.filter(s=>s.type==='stocks').length;
  const funds=securities.filter(s=>s.type==='etfs').length;
  const top=securities.filter(s=>s.type==='stocks').map(s=>({s,v:metric(s,'revenue')})).filter(x=>x.v).sort((a,b)=>b.v.value-a.v.value).slice(0,5);
  return '<div class="market-tape">'+widget('embed-widget-ticker-tape',{symbols:tickerSymbols,showSymbolLogo:true,isTransparent:false,displayMode:'adaptive',colorTheme:'light',locale:'en'},72,'Market quotes')+'</div><div class="portal-hero"><div><div class="hero-tag"><span class="status-dot"></span> MARKET RESEARCH</div><h1>Navigate markets.<br><span>Invest with perspective.</span></h1><p>Research stocks and ETFs, explore financial statements, compare companies and model your investment decisions.</p><div class="hero-actions">'+anchor('/screener/','Explore stocks ↗','primary-button')+anchor('/markets/','Explore markets →','secondary-button')+'</div></div><div class="hero-market"><div class="section-label">MARKET SNAPSHOT</div>'+widget('embed-widget-symbol-overview',{symbols:[['S&P 500 ETF','AMEX:SPY|1D'],['Nasdaq 100 ETF','NASDAQ:QQQ|1D']],chartOnly:false,width:'100%',height:310,locale:'en',colorTheme:'light',autosize:false,showVolume:false,chartType:'area'},320,'Market benchmarks')+'</div></div><div class="coverage-strip">'+[[covered,'Stocks','/stocks/'],[funds,'ETFs','/etfs/'],[currencies.length,'Currencies','/currencies/']].map(([number,label,path])=>'<a href="'+path+'"><strong data-count="'+number+'">'+number+'</strong><span>'+label+'</span><i>↗</i></a>').join('')+'</div><div class="dashboard-grid"><section class="panel"><div class="panel-heading"><div><h2>Market overview</h2><p>Major US indices and exchange-traded benchmarks.</p></div>'+anchor('/markets/','View markets →')+'</div>'+widget('embed-widget-market-overview',{colorTheme:'light',dateRange:'12M',showChart:true,locale:'en',width:'100%',height:440,isTransparent:false,showSymbolLogo:true,tabs:[{title:'US markets',symbols:[{s:'AMEX:SPY',d:'S&P 500'},{s:'NASDAQ:QQQ',d:'Nasdaq 100'},{s:'AMEX:DIA',d:'Dow Jones'},{s:'AMEX:IWM',d:'Russell 2000'}]}]},450,'Market overview')+'</section><section class="panel"><div class="panel-heading"><div><h2>Largest reported revenues</h2><p>Latest saved annual filings in our coverage.</p></div></div><div class="ranking-list">'+top.map(({s,v},i)=>'<a href="'+stockPath(s)+'"><span class="rank">'+(i+1)+'</span><span class="ticker-badge">'+escape(s.symbol.slice(0,2))+'</span><span><strong>'+escape(s.symbol)+'</strong><small>'+escape(s.name)+'</small></span><span class="ranking-value"><strong>'+cash(v.value)+'</strong><small>'+v.end+'</small></span></a>').join('')+'</div>'+anchor('/screener/','Open the full stock screener →','text-button')+'</section></div><section class="panel"><div class="panel-heading"><div><h2>Explore securities</h2><p>Company profiles and reported fundamentals.</p></div>'+anchor('/stocks/','All stocks →')+'</div>'+securityTable(securities.slice(0,10))+'</section><section class="tool-card-grid">'+[['/etf-screener/','ETF screener','Compare funds by investment exposure.'],['/compare/','Compare companies','Explore financials side by side.'],['/tools/','Investment calculators','Model contributions and future income.'],['/watchlist/','Your watchlist','Save securities on this device.']].map(([url,title,description])=>'<a class="tool-card" href="'+url+'"><span class="tool-icon">↗</span><h3>'+title+'</h3><p>'+description+'</p><span class="text-button">Explore →</span></a>').join('')+'</section>';
}
export function securityNavigator(s,pages,current){
  const root=stockPath(s);
  const options=[['','Overview'],['history/','Price history'],['financials/','Financials'],['income-statement/','Income statement'],['balance-sheet/','Balance sheet'],['cash-flow/','Cash flow'],['quarterly/','Quarterly'],['ratios/','Ratios'],['valuation/','Valuation'],['dividends/','Dividends'],['forecast/','Outlook'],['fund-report/','Fund report']];
  return '<div class="security-nav"><div class="security-tabs">'+options.filter(([path])=>pages.has(root+path)).map(([path,label])=>'<a href="'+root+path+'" '+(current===root+path?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</div><button class="watch-button" data-watch="'+escape(s.symbol)+'" aria-pressed="false">☆ Watch</button></div>';
}
export function historyWidget(s){
  return widget('embed-widget-advanced-chart',{symbol:widgetSymbol(s),interval:'D',timezone:'Etc/UTC',theme:'light',style:'1',locale:'en',allow_symbol_change:false,width:'100%',height:640,calendar:false,hide_side_toolbar:false},650,'Historical chart')+'<p class="muted">Interactive historical prices are supplied by TradingView. The provider indicates exchange data availability and timing.</p>';
}
export function ratiosView(s,calculated){
  return '<div class="ratio-grid">'+ratioDefinitions.filter(r=>calculated[r.id].length).map(r=>{const last=calculated[r.id].at(-1);return '<section class="panel ratio-card"><h2>'+r.name+'</h2><strong>'+last.value.toFixed(2)+'%</strong><p>'+r.description+'</p><div class="ratio-history">'+calculated[r.id].map(x=>'<div><span>'+x.period+'</span><b>'+x.value.toFixed(2)+'%</b></div>').join('')+'</div></section>';}).join('')+'</div><p class="muted">Computed from dated SEC observations. Annual reporting periods may differ by company.</p>';
}
export function screener(type){
  const list=securities.filter(s=>s.type===type);
  const headers=type==='stocks'?['Symbol','Company','Sector','Revenue','Net income','Net margin','Period']:['Symbol','Fund','Exposure','Net assets','Holdings','Expense ratio','1Y NAV','5Y NAV','10Y NAV','Annual cost','Report period'];
  const stocks=type==='stocks';
  const keys=stocks?['revenue','income','margin']:['assets','holdings','fee','nav1','nav5','nav10'];
  const labels=stocks?['Min revenue ($B)','Min net income ($B)','Min net margin (%)']:['Min net assets ($B)','Min holdings','Max expense ratio (%)','Min 1Y NAV (%)','Min 5Y annualized (%)','Min 10Y annualized (%)'];
  const limits=keys.map((key,i)=>`<label>${labels[i]}<input type="number" step="any" id="screen-${key}" data-limit="${key}" data-scale="${i===0||stocks&&i===1?1e9:1}" placeholder="Any"></label>`).join('');
  const sorts=keys.map((key,i)=>['desc','asc'].map(dir=>`<option value="${key}-${dir}">${headers[i+3]} ${dir==='asc'?'↑':'↓'}</option>`).join('')).join('');
  const rows=list.map(s=>{
    const revenueRows=records(s,metrics.find(m=>m.id==='revenue'));
    const incomeRows=records(s,metrics.find(m=>m.id==='net-income'));
    const period=[...revenueRows,...incomeRows].map(r=>r.end).sort().at(-1);
    const revenue=revenueRows.find(r=>r.end===period);
    const income=incomeRows.find(r=>r.end===period);
    const margin=ratios(s)['net-margin'].find(r=>r.period===period);
    const fund=fundReport(s);
    const returns=[1,5,10].map(n=>fund?.navReturns?.[n]);
    const cells=type==='stocks'?[revenue?cash(revenue.value):'—',income?cash(income.value):'—',margin?margin.value.toFixed(2)+'%':'—',period??'—']:[fund?cash(fund.netAssets):'—',fund?.holdings?.toLocaleString('en-US')??'—',Number.isFinite(fund?.expenseRatio)?fund.expenseRatio+'%':'—',...returns.map(v=>Number.isFinite(v)?v.toFixed(2)+'%':'—'),Number.isFinite(fund?.annualCostPercent)?fund.annualCostPercent+'%':'—',fund?.period??'—'];
    const values=stocks?[revenue?.value,income?.value,margin?.value]:[fund?.netAssets,fund?.holdings,fund?.expenseRatio,...returns];
    const attributes=keys.map((key,i)=>`data-${key}="${values[i]??''}"`).join(' ');
    return '<tr data-name="'+escape(s.symbol+' '+s.name)+'" data-sector="'+escape(s.sector)+'" '+attributes+'><td>'+anchor(stockPath(s),s.symbol)+'</td><td>'+escape(s.name)+'</td><td>'+escape(s.sector.replaceAll('-',' '))+'</td>'+cells.map(c=>'<td>'+escape(c)+'</td>').join('')+'</tr>';
  }).join('');
  return '<div class="directory-actions">'+anchor(type==='stocks'?'/markets/live-screener/':'/markets/etf-heatmap/',type==='stocks'?'Open live market screener →':'Explore ETF market heatmap →')+'</div><section class="panel screener"><div class="screener-controls"><label>Search<input id="screen-search" type="search" placeholder="Ticker or name"></label><label>Sector<select id="screen-sector"><option value="">All sectors</option>'+[...new Set(list.map(s=>s.sector))].sort().map(x=>'<option value="'+x+'">'+escape(x.replaceAll('-',' '))+'</option>').join('')+'</select></label><label>Sort<select id="screen-sort"><option value="symbol">Symbol A–Z</option>'+sorts+'</select></label>'+limits+'</div><div class="screen-actions"><button id="screen-clear">Reset</button><button id="screen-copy">Copy link</button><button id="screen-export">Export CSV</button><span role="status" id="screen-feedback"></span></div><p id="screen-count" aria-live="polite">'+list.length+' securities</p><div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody id="screen-rows">'+rows+'</tbody></table></div><p class="muted">'+(stocks?'Stock revenue and income use the same fiscal period.':'NAV total returns end on the report date. Five- and ten-year figures are annualized. Report dates vary. GLD multi-year rates are compounded from rounded annual NAV returns. The expense filter excludes funds with only historical costs disclosed. Past performance does not predict future returns.')+' Filters use unrounded values. Missing metrics appear as — and are excluded when filtered.</p></section>';
}
export function toolsHome(){return '<div class="tool-card-grid">'+[['compound-interest','Compound interest'],['investment-return','Investment return'],['dividend-income','Dividend income']].map(([id,title])=>'<a class="tool-card" href="/tools/'+id+'/"><span class="tool-icon">↗</span><h2>'+title+'</h2><span>Open calculator →</span></a>').join('')+'<a class="tool-card" href="/mortgages/calculator/"><span class="tool-icon">⌂</span><h2>Mortgage calculator</h2><span>Open calculator →</span></a></div>';}
const fields={
 'compound-interest':[['principal','Initial investment',10000,0],['monthly','Monthly contribution',300,0],['rate','Assumed annual return (%)',7,-50],['years','Years',20,1]],
 'investment-return':[['principal','Initial investment',10000,0.01],['final','Final investment value',15000,0],['years','Years',5,0.01]],
 'earnings-scenario':[['eps','Starting annual EPS assumption ($)','',0.000001],['rate','Assumed annual EPS growth (%)',8,-100],['years','Years',3,1],['multiple','Assumed future P/E ratio',20,0.01]],
 'dividend-income':[['shares','Shares owned',100,0],['dividend','Annual dividend per share ($)',2,0],['price','Purchase price per share ($)',50,0.01]]
};
export function investmentTool(id,values={}){return '<section class="panel investment-tool"><h2>Calculate your scenario</h2><form id="investment-form" data-tool="'+id+'" class="calculator">'+fields[id].map(([key,label,value,min])=>'<label>'+label+'<input name="'+key+'" type="number" step="any" min="'+min+'" '+(key==='years'?'max="100"':'')+' value="'+(values[key]??value)+'" required></label>').join('')+'<button>Calculate</button></form><div id="investment-result" class="investment-result" aria-live="polite"></div><p class="muted">Illustrative calculations based on user-entered assumptions. Results exclude taxes, fees and changing market conditions.</p></section>';}

const sectors=[
  ['Technology','AMEX:XLK'],['Financials','AMEX:XLF'],['Healthcare','AMEX:XLV'],['Energy','AMEX:XLE'],
  ['Industrials','AMEX:XLI'],['Consumer discretionary','AMEX:XLY'],['Consumer staples','AMEX:XLP'],
  ['Communication services','AMEX:XLC'],['Utilities','AMEX:XLU'],['Materials','AMEX:XLB'],['Real estate','AMEX:XLRE']
];
export function marketDiscovery(kind){
  if(kind==='movers')return widget('embed-widget-hotlists',{colorTheme:'light',dateRange:'1D',exchange:'US',showChart:true,locale:'en',largeChartUrl:'',isTransparent:false,showSymbolLogo:true,width:'100%',height:590},600,'US market movers');
  if(kind==='sector-performance')return widget('embed-widget-market-overview',{colorTheme:'light',dateRange:'12M',showChart:true,locale:'en',width:'100%',height:650,isTransparent:false,showSymbolLogo:true,tabs:[{title:'US sector ETFs',symbols:sectors.map(([name,s])=>({s,d:name}))}]},660,'US sector ETFs')+'<p class="muted">Select Sector SPDR ETFs are used as tradable proxies for US sector performance.</p>';
  if(kind==='live-screener')return widget('embed-widget-screener',{width:'100%',height:680,defaultColumn:'overview',defaultScreen:'most_capitalized',showToolbar:true,locale:'en',market:'us',colorTheme:'light'},690,'US stock screener');
  if(kind==='etf-heatmap')return '<div class="market-embed" style="--embed-height:660px"><script type="module" src="https://widgets.tradingview-widget.com/w/en/tv-heatmap.js"></script><p class="heatmap-help">ETF market chart unavailable or loading. <a href="/etf-screener/">Explore fund disclosures</a></p><tv-heatmap heatmap-type="etf" data-source="AllUSEtf" grouping="asset_class" block-size="volume" block-color="change" style="display:block;height:650px;width:100%"></tv-heatmap><p class="muted"><a href="https://www.tradingview.com/heatmap/etf/" rel="noopener nofollow">ETF heatmap by TradingView</a></p></div>';
  if(kind==='heatmap')return '<div class="market-embed" style="--embed-height:660px"><script type="module" src="https://widgets.tradingview-widget.com/w/en/tv-heatmap.js"></script><p class="heatmap-help">Stock market chart unavailable or loading. <a href="/screener/">Explore financial reports</a></p><tv-heatmap heatmap-type="stock" data-source="SPX500" grouping="sector" block-size="market_cap_basic" block-color="change" style="display:block;height:650px;width:100%"></tv-heatmap><p class="muted"><a href="https://www.tradingview.com/heatmap/stock/" rel="noopener nofollow">Stock heatmap by TradingView</a></p></div>';
  return '';
}
export function statements(s,available){
  const periods=[...new Set(available.flatMap(m=>records(s,m).map(r=>r.end)))].sort().reverse();
  return '<div class="table-wrap"><table><thead><tr><th>Metric (USD)</th>'+periods.map(date=>'<th>'+date+'</th>').join('')+'</tr></thead><tbody>'+available.map(m=>'<tr><td>'+anchor(stockPath(s)+'metrics/'+m.id+'/',m.name)+'</td>'+periods.map(date=>{const record=records(s,m).find(r=>r.end===date);return '<td>'+(record?(record.components?'‡ ':'')+cash(record.value):'—')+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div><p class="muted">Annual reporting periods. Missing observations are shown as —.</p>';
}

export function fxHistoryView(a,b,history){
  const first=history[0],last=history.at(-1),change=(last.value/first.value-1)*100;
  const format=value=>value.toLocaleString('en-US',{maximumSignificantDigits:7});
  return '<section class="panel"><div class="panel-heading"><div><h2>'+a.code+' / '+b.code+' exchange rate</h2><p>Official daily reference rates · '+first.date+' to '+last.date+'</p></div></div><div class="fx-summary"><strong>'+format(last.value)+' '+b.code+'</strong><span class="'+(change>=0?'positive':'negative')+'">'+(change>=0?'+':'')+change.toFixed(2)+'% over period</span></div>'+seriesChart(history,{label:'Historical exchange-rate chart'})+'<p class="muted">Source: <a href="https://frankfurter.dev/">Frankfurter official reference rates</a>. Bank and transaction rates may differ.</p></section><section class="panel"><h2>Daily exchange rates</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>1 '+a.code+' in '+b.code+'</th></tr></thead><tbody>'+history.slice().reverse().map(r=>'<tr><td>'+r.date+'</td><td>'+format(r.value)+'</td></tr>').join('')+'</tbody></table></div></section>';
}

export function dataStatus(pages){
  const count=kind=>[...pages.values()].filter(p=>p.kind===kind).length;
  const status=snapshot.refreshStatus??{};
  const marketPages=[...pages.values()];
  const daily=marketPages.filter(p=>p.kind==='history'&&p.data.market?.prices?.length);
  const outlook=marketPages.filter(p=>p.kind==='forecast'&&p.data.market);
  const targets=outlook.filter(p=>p.data.market.targets);
  const estimates=outlook.filter(p=>p.data.market.estimates?.length);
  const fxDates=pairHistory(currencies[0],currencies[1]);
  const items=[
    ['TradingView','Market prices and charts','Provider-hosted','Updates on provider schedule'],
    ['Daily OHLC and volume','Site-hosted market history',daily.length+' securities',daily.length?'Latest session by security varies':'Provider chart and local CSV available'],
    ['Analyst consensus','Site-hosted forecasts',targets.length+' price targets · '+estimates.length+' earnings outlooks',targets.length||estimates.length?'See forecast pages for retrieval dates':'External provider links only'],
    ['SEC Company Facts','Direct API check',status.attemptedAt?status.stockReports+' refreshed · '+status.stockFailures+' failed · '+(status.stockSkipped??0)+' skipped':'Pending',status.attemptedAt??'Pending'],
    ['Quarterly reports','SEC mirror and issuer releases',count('quarterly')+' company pages','Daily checks for mirror revisions, Microsoft releases and Apple releases'],
    ['Cash dividends','SEC declarations, cash paid and issuer schedules', [...pages.values()].filter(p=>p.kind==='dividends'&&p.indexable).length+' company pages','Daily checks for Microsoft and Apple disclosures'],
    ['RowShelf / SEC','Dated annual filing sample',count('financials')+' company pages','FY2025 sample and verified disclosures'],
    ['Fund issuers / SEC','Annual reports and fact sheets',count('fund-report')+' ETF reports','Latest verified reporting date per fund; SEC filing snapshots manually verified when direct access is unavailable'],
    ['Frankfurter','FX reference rates',snapshot.fx?'Available':'Pending',snapshot.fx?.date??'—'],
    ['Frankfurter','Historical FX',count('fx-history')+' pair histories',fxDates.length+' dates through '+(fxDates.at(-1)?.date??'—')],
    ['U.S. Treasury','Par yield curve',count('treasury-rate')+' maturity histories','Latest curve '+(treasuryLatest()?.[0]??'—')]
  ];
  return '<section class="panel"><div class="table-wrap"><table><thead><tr><th>Source</th><th>Data</th><th>Coverage</th><th>Freshness</th></tr></thead><tbody>'+items.map(item=>'<tr>'+item.map(x=>'<td>'+escape(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="muted">Reports are dated and retained after source failures. Provider-hosted prices and current estimates can differ from the saved annual observations.</p></section>'+coverageLedger(pages);
}

export function treasuryView(page,pages){
  const source='<p class="muted">Source: <a href="https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve">U.S. Treasury daily par yield curve rates</a>. Indicative constant-maturity par yields, expressed as percentages.</p>';
  if(page.kind==='treasury'){
    const [date,values]=page.data.latest;
    const entries=maturities.filter(([id])=>Number.isFinite(values[id]));
    const max=Math.max(...entries.map(([id])=>values[id]),1);
    return '<section class="panel"><div class="panel-heading"><div><h2>Yield curve</h2><p>Reference date '+date+'</p></div></div><div class="yield-curve">'+entries.map(([id,label])=>'<div><strong>'+values[id].toFixed(2)+'%</strong><div class="yield-track"><i style="height:'+Math.max(0,values[id]/max*100)+'%"></i></div><span>'+label+'</span></div>').join('')+'</div>'+source+'</section><section class="panel"><h2>Explore maturities</h2><div class="table-wrap"><table><thead><tr><th>Maturity</th><th>Yield</th><th>Reference date</th></tr></thead><tbody>'+entries.map(([id,label])=>'<tr><td>'+(pages.has('/treasury/'+id+'/')?anchor('/treasury/'+id+'/',label):label)+'</td><td>'+values[id].toFixed(2)+'%</td><td>'+date+'</td></tr>').join('')+'</tbody></table></div></section>';
  }
  const history=page.data.history;
  const first=history[0],last=history.at(-1);
  return '<section class="panel"><div class="fx-summary"><strong>'+last.value.toFixed(2)+'%</strong><span>'+last.date+'</span><span class="'+(last.value>=first.value?'positive':'negative')+'">'+((last.value-first.value)*100).toFixed(0)+' bp change over period</span></div>'+seriesChart(history,{unit:'percent',label:'Historical Treasury yield chart'})+''+source+'</section><section class="panel"><h2>Daily yields</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>Yield</th></tr></thead><tbody>'+history.slice().reverse().map(r=>'<tr><td>'+r.date+'</td><td>'+r.value.toFixed(2)+'%</td></tr>').join('')+'</tbody></table></div>'+anchor('/treasury/','View all maturities')+'</section>';
}

function coverageLedger(pages){
  const entries=securities.map(s=>{
    const path=stockPath(s);
    const fund=fundReport(s);
    const quarters=metrics.map(metric=>records(s,metric,'quarterly'));
    const periods=new Set(quarters.flat().map(r=>r.end));
    const latest=[...periods].sort().at(-1);
    const missing=metrics.filter((_,index)=>!quarters[index].some(r=>r.end===latest));
    const annual=metrics.flatMap(metric=>records(s,metric)).map(r=>r.end).sort().at(-1);
    const div=pages.get(path+'dividends/');
    const report=fund?.period??annual;
    const dividend=div?.data.events?.length?'Schedule':div?.indexable?'Fiscal totals':'—';
    const detail=latest?'<details><summary>'+(metrics.length-missing.length)+' / '+metrics.length+'</summary>'+
      (missing.length?'Missing '+missing.map(m=>escape(m.name)).join(', '):'All tracked items available')+'</details>':'—';
    const cells=[anchor(path,s.symbol),fund?'ETF':'Stock',
      report?anchor(path+(fund?'fund-report/':'financials/'),report):'—',
      latest?anchor(path+'quarterly/',latest):'—',latest?periods.size:'—',detail,
      div?.indexable?anchor(div.path,dividend):'—'];
    return {latest:latest??report,html:'<tr data-type="'+s.type+'" data-match="'+escape(s.symbol+' '+s.name)+'"><td>'+cells.join('</td><td>')+'</td></tr>'};
  }).sort((a,b)=>(a.latest??'').localeCompare(b.latest??''));
  return `<section class="panel" id="coverage-ledger"><h2>Report coverage by security</h2>
    <p>Sorted by latest quarter or fund report, oldest first. Dates refer to the end of each reporting period. Select the metric count to see gaps in the latest quarter.</p>
    <div class="screener-controls"><label>Find a security<input type="search" id="coverage-query" placeholder="Ticker or name"></label>
    <label>Asset class<select id="coverage-type"><option value="">All securities</option><option value="stocks">Stocks</option><option value="etfs">ETFs</option></select></label>
    <p id="coverage-total" role="status">${entries.length} securities</p></div>
    <div class="table-wrap"><table><thead><tr><th>Symbol</th><th>Type</th><th>Annual / fund report</th><th>Latest quarter</th><th>Quarters</th><th>Metrics</th><th>Dividends</th></tr></thead>
    <tbody>${entries.map(r=>r.html).join('')}</tbody></table></div>
    <p class="muted">Fiscal totals cover declarations or payments by reporting period. Schedules include specific payable dates. A dash indicates unavailable or inapplicable data.</p></section>`;
}

export function disclosureMap(kind){
  const funds=kind==='etf-heatmap';
  if(!funds&&kind!=='heatmap')return '';
  const list=securities.filter(s=>s.type===(funds?'etfs':'stocks'));
  const choices=funds?['1Y NAV return','5Y annualized','10Y annualized']:['Annual revenue growth','Net profit margin'];
  const groups=Map.groupBy(list.sort((a,b)=>a.sector.localeCompare(b.sector)||a.symbol.localeCompare(b.symbol)),s=>s.sector);
  const tile=s=>{
    const report=fundReport(s);
    const figures=funds?[1,5,10].map(n=>({value:report?.navReturns?.[n],period:report?.period})):
      ['revenue-growth','net-margin'].map(id=>ratios(s)[id].at(-1));
    const cells=figures.map((r,i)=>{
      const valid=Number.isFinite(r?.value);
      const intensity=valid?Math.min(3,Math.ceil(Math.abs(r.value)/10)):0;
      const color=intensity?(r.value<0?'loss':'gain')+intensity:'neutral';
      const value=valid?(r.value>0?'+':'')+r.value.toFixed(2)+'%':'—';
      return `<span class="map-cell ${color}" data-layer="${i}" ${i?'hidden':''}><b>${escape(s.symbol)}</b><span>${value}</span><small>${valid?r.period:'Unavailable'}</small></span>`;
    }).join('');
    return '<a href="'+stockPath(s)+(funds?'fund-report/':'financials/')+'" title="'+escape(s.name)+'">'+cells+'</a>';
  };
  const sections=[...groups].map(([sector,members])=>'<section data-map-sector="'+escape(sector)+'"><h3>'+escape(sector.replaceAll('-',' '))+'</h3><div class="map-grid">'+members.map(tile).join('')+'</div></section>').join('');
  const sectors=[...groups.keys()].map(s=>'<option value="'+escape(s)+'">'+escape(s.replaceAll('-',' '))+'</option>').join('');
  return `<section class="panel" id="disclosure-map">
    <h2>${funds?'Fund NAV returns':'Company fundamentals'}</h2>
    <p class="muted">${funds?'Total returns at net asset value through each report date. GLD multi-year returns use compounded annual figures.':'Annual filing metrics through the fiscal dates shown.'} These figures can cover different periods. Daily market moves appear in the provider chart below.</p>
    <div class="map-controls" hidden><div role="group" aria-label="Metric">${choices.map((label,i)=>'<button type="button" data-map-index="'+i+'" aria-pressed="'+(i===0)+'">'+label+'</button>').join('')}</div>
    <select aria-label="Filter by sector"><option value="">All groups</option>${sectors}</select></div>
    <div class="map-scale"><strong aria-live="polite">${choices[0]}</strong><span>−30% <i></i> +30%</span></div>
    ${sections}<p class="muted">Equal-size tiles. Color intensity caps at 30% in either direction. Gray indicates zero or unavailable data. Select a tile to open the report.</p>
  </section>`;
}
