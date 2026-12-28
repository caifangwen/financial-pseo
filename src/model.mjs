import {maturities,treasuryLatest,treasurySeries} from './treasury.mjs';
import {readFileSync} from 'node:fs';
import { ratios, ratioDefinitions, valuationHistory } from './research.mjs';
import { securities, currencies, metrics, facets, slug } from '../data/catalog.mjs';
import {snapshot,stockPath,records,fundReport} from './observations.mjs';
export {snapshot,stockPath,records,fundReport};
export const currencyPath = c => '/currencies/'+c.code.toLowerCase()+'/';
export const pairPath = (a,b) => '/convert/'+a.code.toLowerCase()+'-to-'+b.code.toLowerCase()+'/';
const dividends=JSON.parse(readFileSync(new URL('../data/dividends.json',import.meta.url)));
export const historicalRates=JSON.parse(readFileSync(new URL('../data/fx-history.json',import.meta.url)));
export function pairHistory(a,b){
  return Object.entries(historicalRates.observations).sort(([a],[b])=>a.localeCompare(b)).flatMap(([date,rates])=>{
    const source=rates[a.code],target=rates[b.code];
    return Number.isFinite(source)&&source>0&&Number.isFinite(target)&&target>0?[{date,value:target/source}]:[];
  });
}
export function rate(a,b) {
  const rates=snapshot.fx?.rates;
  if(!rates || !snapshot.fx.date || !Number.isFinite(rates[a.code]) || !Number.isFinite(rates[b.code]) || rates[a.code]<=0 || rates[b.code]<=0) return null;
  return rates[b.code]/rates[a.code];
}
export function registry(markets=new Map()) {
  const pages = new Map();
  const add = (path,kind,title,description,data={},indexable=true,lastmod) => {
    if(pages.has(path)) throw Error('Duplicate path '+path);
    pages.set(path,{path,kind,title,description,data,indexable,lastmod});
  };
  add('/','home','Market Atlas','Explore public financial research, securities and currency tools.');
  for(const type of ['stocks','etfs']) {
    add('/'+type+'/','directory',type==='stocks'?'Stocks':'ETFs','Browse listed securities by market and sector.',{type});
    for(const s of securities.filter(s=>s.type===type)) {
      add(stockPath(s),'entity',s.symbol+' — '+s.name,s.description,{s});
      const available=metrics.filter(m=>records(s,m).length);
      const market=markets.get(s.symbol);
      add(stockPath(s)+'history/','history',s.symbol+' historical price chart','Explore historical price movements for '+s.name,{s,market},!!market?.prices,market?.prices?.at(-1)?.date);
      if(s.type==='stocks'){
        const calculated=ratios(s);
        const history=valuationHistory(s);
        add(stockPath(s)+'valuation/','valuation',s.symbol+' valuation','Explore fiscal earnings, book value and free cash flow for '+s.name+' and model valuation multiples.',{s,history},history.length>=2,history.map(r=>r.filed).sort().at(-1));
        const events=dividends[s.symbol];
        const declared=records(s,{id:'declared'});
        const quarterlyDeclared=records(s,{id:'declared'},'quarterly');
        const paid=records(s,{id:'paid'});
        const quarterlyPaid=records(s,{id:'paid'},'quarterly');
        const dates=[...declared,...quarterlyDeclared,...paid,...quarterlyPaid].map(r=>r.filed);
        if(events)dates.push(events[0].declared);
        add(stockPath(s)+'dividends/','dividends',s.symbol+' dividends','Review dividend information and estimate income from '+s.name,{s,events,declared,quarterlyDeclared,paid,quarterlyPaid},dates.length>0,dates.sort().at(-1));
        add(stockPath(s)+'forecast/','forecast',s.symbol+' earnings outlook','Explore reported earnings and build a transparent investment scenario for '+s.name,{s,market},!!(market?.targets||market?.estimates?.length),market?.date);
        if(ratioDefinitions.some(r=>calculated[r.id].length)) add(stockPath(s)+'ratios/','ratios',s.symbol+' financial ratios','Profitability, balance sheet leverage and annual revenue trends for '+s.name,{s,calculated},true,ratioDefinitions.flatMap(r=>calculated[r.id]).map(r=>r.filed).sort().at(-1));
      }
      if(s.type==='etfs'){
        const report=fundReport(s);
        if(report) add(stockPath(s)+'fund-report/','fund-report',s.symbol+(report.kind==='fact-sheet'?' fund fact sheet':' annual fund report'),'Net assets and portfolio statistics from '+s.name+' issuer disclosure.',{s,report},true,report.period);
      }
      const quarterly=metrics.filter(m=>records(s,m,'quarterly').length);
      if(quarterly.length) add(stockPath(s)+'quarterly/','quarterly',s.symbol+' quarterly financials','Quarterly financial statements and disclosures for '+s.name,{s,available:quarterly},true,quarterly.flatMap(m=>records(s,m,'quarterly')).map(r=>r.filed).sort().at(-1));
      if(available.length) {
        const lastmod=available.flatMap(m=>records(s,m).map(r=>r.filed)).sort().at(-1);
        add(stockPath(s)+'financials/','financials',s.symbol+' financial statements','Annual financial data for '+s.name,{s,available},true,lastmod);
        for(const [id,title,ids] of [
          ['income-statement','Income statement',['revenue','net-income','operating-income','eps']],
          ['balance-sheet','Balance sheet',['assets','liabilities','equity','cash','current-assets','current-liabilities']],
          ['cash-flow','Cash flow statement',['operating-cash-flow','capex']]
        ]){
          const statement=available.filter(m=>ids.includes(m.id));
          if(statement.length) add(stockPath(s)+id+'/','statement',s.symbol+' '+title,title+' figures for '+s.name+' from annual filings.',{s,available:statement,statementTitle:title},statement.length>1||records(s,statement[0]).length>1,statement.flatMap(m=>records(s,m)).map(r=>r.filed).sort().at(-1));
        }
        for(const m of available) {
          const rows=records(s,m);
          add(stockPath(s)+'metrics/'+m.id+'/','metric',s.symbol+' '+m.name,m.definition+' Historical data for '+s.name,{s,m,rows},rows.length>=2,rows.map(r=>r.filed).sort().at(-1));
        }
      }
    }
  }
  add('/screener/','screener','Stock screener','Filter and compare reported company financials by sector and name.',{type:'stocks'});
  add('/etf-screener/','screener','ETF screener','Find exchange-traded funds by exposure and issuer report coverage.',{type:'etfs'});
  add('/watchlist/','watchlist','Your watchlist','Save securities to follow on this device.',{},false);
  add('/tools/','tools','Investment calculators','Model investment growth, returns and dividend income.');
  for(const [id,title,description] of [
    ['compound-interest','Compound interest calculator','Estimate investment growth with periodic contributions.'],
    ['investment-return','Investment return calculator','Calculate total return and annualized return.'],
    ['dividend-income','Dividend income calculator','Estimate annual dividend income based on share count and dividend per share.']
  ]) add('/tools/'+id+'/','investment-tool',title,description,{id});
  const latestTreasury=treasuryLatest();
  if(latestTreasury){
    add('/treasury/','treasury','US Treasury yields','Daily Treasury par yield curve rates across maturities.',{latest:latestTreasury},true,latestTreasury[0]);
    for(const [id,name] of maturities){
      const history=treasurySeries(id);
      if(history.length>=5) add('/treasury/'+id+'/','treasury-rate',name+' Treasury yield','Historical daily US Treasury par yield for the '+name+' maturity.',{id,name,history},true,history.at(-1).date);
    }
  }
  add('/markets/','markets','Markets & sectors','Explore listed assets grouped by their business sector.');
  add('/markets/movers/','movers','Market movers','Monitor US stocks with the largest gains, declines and trading activity.');
  add('/markets/sector-performance/','sector-performance','Sector performance','Compare market performance across major US equity sectors.');
  add('/markets/live-screener/','live-screener','Live stock market screener','Screen US listed securities using provider-hosted prices and technical indicators.');
  add('/markets/etf-heatmap/','etf-heatmap','ETF market heatmap','Explore US exchange-traded funds by asset class and daily performance.');
  add('/markets/heatmap/','heatmap','US stock market heatmap','View price movement and market capitalization across S&P 500 stocks.');
  for(const sector of new Set(securities.map(s=>s.sector))) {
    add('/markets/'+sector+'/','sector',sector.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase()),'Listed securities in the '+sector+' category.',{sector});
  }
  add('/currencies/','currencies','Currencies','Browse currency profiles and conversion tools.');
  add('/convert/','pairs','Currency converter','Choose a source and destination currency.');
  for(const a of currencies) {
    add(currencyPath(a),'currency',a.name+' ('+a.code+')','Currency profile and exchange tools for '+a.region,{a});
    for(const b of currencies.filter(b=>a.code!==b.code)) {
      const value=rate(a,b);
      add(pairPath(a,b),'pair',a.code+' to '+b.code+' conversion','Convert '+a.name+' to '+b.name+' using dated reference rates.',{a,b,value},value!==null,snapshot.fx?.date);
      const history=pairHistory(a,b);
      if(history.length>=5) add(pairPath(a,b)+'history/','fx-history',a.code+' to '+b.code+' historical exchange rates','Daily reference rates and historical exchange-rate trends for '+a.name+' and '+b.name,{a,b,history},true,history.at(-1).date);
    }
  }
  add('/compare/','comparisons','Compare securities','Explore side-by-side company and ETF profiles.');
  for(const type of ['stocks','etfs']) {
    const list=securities.filter(s=>s.type===type).sort((a,b)=>slug(a).localeCompare(slug(b)));
    list.forEach((a,i)=>list.slice(i+1).filter(b=>a.sector===b.sector||(['AAPL','MSFT','NVDA','JPM','V','SPY','QQQ'].includes(a.symbol)&&['AAPL','MSFT','NVDA','JPM','V','SPY','QQQ'].includes(b.symbol))).forEach(b=>add('/compare/'+slug(a)+'-vs-'+slug(b)+'/','comparison',a.symbol+' vs '+b.symbol,'Compare '+a.name+' and '+b.name+' by listing and business profile.',{a,b},a.type==='etfs'?Boolean(fundReport(a)&&fundReport(b)):metrics.some(m=>records(a,m).length&&records(b,m).length))));
  }
  add('/mortgages/','mortgages','Mortgage research','Compare repayment structures and loan scenarios.');
  for(const facet of facets) add('/mortgages/'+facet.id+'/','facet',facet.title,facet.description,{facet});
  add('/mortgages/calculator/','calculator','Mortgage calculator','Estimate monthly principal and interest using your inputs.');
  add('/data-status/','data-status','Data coverage & update status','Check source freshness and research coverage for financial datasets.');
  add('/methodology/','methodology','Data & methodology','Sources, publication criteria and calculations used on Market Atlas.');
  return pages;
}
