import { metrics, securities, widgetSymbol } from '../data/catalog.mjs';
import { records, fundReport, stockPath } from './observations.mjs';

const values = (s,id) => records(s,metrics.find(m=>m.id===id));
export function ratios(s) {
  const income=values(s,'net-income'), revenue=values(s,'revenue');
  const assets=values(s,'assets'), liabilities=values(s,'liabilities');
  const ratio=(a,b)=>a.flatMap(n=>{
    const d=b.find(r=>r.end===n.end);
    return d && d.value>0 ? [{period:n.end,value:n.value/d.value*100,filed:[n.filed,d.filed].sort().at(-1)}] : [];
  });
  return {
    'net-margin':ratio(income,revenue),
    'liabilities-assets':ratio(liabilities,assets),
    'revenue-growth':revenue.slice(1).flatMap((item,i)=>{
      const previous=revenue[i];
      const days=(Date.parse(item.end)-Date.parse(previous.end))/86400000;
      return previous.value>0&&days>=330&&days<=390?[{period:item.end,value:(item.value/previous.value-1)*100,filed:[item.filed,previous.filed].sort().at(-1)}]:[];
    })
  };
}
export const ratioDefinitions=[
  {id:'net-margin',name:'Net profit margin',description:'Net income divided by revenue for the same fiscal period.'},
  {id:'liabilities-assets',name:'Liabilities to assets',description:'Total liabilities divided by total assets at the same reporting date.'},
  {id:'revenue-growth',name:'Annual revenue growth',description:'Percentage change in revenue between consecutive annual reporting periods.'}
];
export function searchCatalog(){
  return securities.map(s=>({symbol:s.symbol,name:s.name,path:stockPath(s),sector:s.sector,exchange:s.exchange,type:s.type,widget:widgetSymbol(s),report:fundReport(s)?.period??null}));
}

// Keep inputs on the same fiscal end. No inferred share counts or market prices.
export function valuationHistory(s){
  const series=Object.fromEntries(['eps','net-income','revenue','equity','operating-cash-flow','capex'].map(id=>[id,values(s,id)]));
  return [...new Set(Object.values(series).flat().map(r=>r.end))].sort().reverse().map(end=>{
    const row=Object.fromEntries(Object.entries(series).map(([id,rows])=>[id,rows.find(r=>r.end===end)]));
    const cash=row['operating-cash-flow'],capex=row.capex;
    return {end,eps:row.eps?.value,income:row['net-income']?.value,sales:row.revenue?.value,book:row.equity?.value,derivedBook:!!row.equity?.components,
      fcf:cash&&capex&&capex.value>=0?cash.value-capex.value:undefined,
      filed:Object.values(row).filter(Boolean).map(r=>r.filed).sort().at(-1)};
  }).filter(r=>[r.eps,r.income,r.sales,r.book,r.fcf].some(Number.isFinite));
}
