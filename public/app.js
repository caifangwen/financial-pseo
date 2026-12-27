const mortgage=document.querySelector('#mortgage-form');
if(mortgage){
  function calculate(event){
    event?.preventDefault();
    if(!mortgage.reportValidity()) return;
    const principal=Number(document.querySelector('#principal').value);
    const monthly=Number(document.querySelector('#interest').value)/1200;
    const months=Number(document.querySelector('#years').value)*12;
    const payment=monthly===0?principal/months:principal*monthly/(-Math.expm1(-months*Math.log1p(monthly)));
    const format=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
    document.querySelector('#mortgage-result').textContent=format.format(payment)+' / month · Total interest '+format.format(payment*months-principal);
  }
  mortgage.addEventListener('submit',calculate);
  calculate();
}
const fx=document.querySelector('#fx-form');
if(fx){
  function convert(event){
    event?.preventDefault();
    if(!fx.reportValidity()) return;
    const amount=Number(document.querySelector('#fx-amount').value);
    document.querySelector('#fx-result').textContent=new Intl.NumberFormat('en-US',{style:'currency',currency:fx.dataset.target}).format(amount*Number(fx.dataset.rate));
  }
  fx.addEventListener('submit',convert);
  convert();
}

const store={
  read(key,fallback=[]){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}},
  write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
};
let catalogPromise;
function catalog(){
  catalogPromise??=fetch('/securities.json').then(r=>{if(!r.ok)throw Error('Catalog unavailable');return r.json()});
  return catalogPromise;
}
const dialog=document.querySelector('#search-dialog');
const search=document.querySelector('#global-search');
function resultLink(item){
  const link=document.createElement('a');
  link.href=item.path;
  const strong=document.createElement('strong');strong.textContent=item.symbol;
  const name=document.createElement('span');name.textContent=item.name;
  const meta=document.createElement('small');meta.textContent=item.exchange;
  link.append(strong,name,meta);
  return link;
}
async function searchResults(){
  const results=document.querySelector('#search-results');
  if(!results)return;
  try{
    const items=await catalog(),query=search.value.trim().toLowerCase();
    const matches=items.filter(item=>(item.symbol+' '+item.name).toLowerCase().includes(query)).sort((a,b)=>Number(b.symbol.toLowerCase().startsWith(query))-Number(a.symbol.toLowerCase().startsWith(query))).slice(0,12);
    results.replaceChildren(...matches.map(resultLink));
    if(!matches.length)results.textContent='No matching securities';
  }catch{results.textContent='Search temporarily unavailable.'}
}
function openSearch(){if(!dialog?.open){dialog?.showModal();search?.focus();searchResults()}}
document.querySelector('#open-search')?.addEventListener('click',openSearch);
search?.addEventListener('input',searchResults);
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();openSearch()}
  if(event.key==='Enter'&&dialog?.open&&document.activeElement===search){const first=document.querySelector('#search-results a');if(first)location.href=first.href}
});
dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
function loadMarketWidgets(theme){
  for(const config of document.querySelectorAll('script[data-widget-src]')){
    const container=config.parentElement;
    if(!container)continue;
    const widget=document.createElement('div');widget.className='tradingview-widget-container__widget';
    const previous=container.querySelector('.tradingview-widget-container__widget');
    if(previous)previous.replaceWith(widget);else container.prepend(widget);
    for(const old of container.querySelectorAll('script[data-widget-runtime],iframe'))old.remove();
    try{
      const options=JSON.parse(config.textContent);
      if('theme' in options)options.theme=theme;else options.colorTheme=theme;
      const script=document.createElement('script');script.src=config.dataset.widgetSrc;script.async=true;script.dataset.widgetRuntime='true';script.textContent=JSON.stringify(options);container.append(script);
    }catch{}
  }
  for(const heatmap of document.querySelectorAll('tv-heatmap'))heatmap.setAttribute('theme',theme);
}
const theme=document.querySelector('#theme-toggle');
const initialTheme=store.read('atlas-theme',matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
document.documentElement.dataset.theme=initialTheme==='dark'?'dark':'light';
loadMarketWidgets(document.documentElement.dataset.theme);
theme?.addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;store.write('atlas-theme',next);loadMarketWidgets(next)});
const menu=document.querySelector('#menu-toggle');
menu?.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!open));document.querySelector('#main-nav')?.classList.toggle('open',!open)});
const watch=document.querySelector('[data-watch]');
if(watch){
  const symbol=watch.dataset.watch;
  const refresh=()=>{const saved=store.read('atlas-watchlist').includes(symbol);watch.setAttribute('aria-pressed',String(saved));watch.textContent=saved?'★ Watching':'☆ Watch'};
  watch.addEventListener('click',()=>{const items=store.read('atlas-watchlist');store.write('atlas-watchlist',items.includes(symbol)?items.filter(x=>x!==symbol):[...items,symbol]);refresh()});
  store.write('atlas-recent',[symbol,...store.read('atlas-recent').filter(x=>x!==symbol)].slice(0,12));
  refresh();
}
async function personalList(selector,key){
  const root=document.querySelector(selector);if(!root)return;
  try{const items=await catalog();const matches=store.read(key).map(symbol=>items.find(i=>i.symbol===symbol)).filter(Boolean);root.replaceChildren(...matches.map(resultLink));if(!matches.length)root.textContent='No saved securities yet. Open a company or fund page to get started.'}catch{root.textContent='The security directory is temporarily unavailable.'}
}
personalList('#watchlist-items','atlas-watchlist');
personalList('#recent-items','atlas-recent');
const screen=document.querySelector('#screen-rows');
if(screen){
  const rows=[...screen.rows];
  function filter(){
    const q=document.querySelector('#screen-search').value.trim().toLowerCase(),sector=document.querySelector('#screen-sector').value,sort=document.querySelector('#screen-sort').value;
    const sorted=[...rows].sort((a,b)=>{
      if(sort==='symbol')return a.dataset.name.localeCompare(b.dataset.name);
      if(a.dataset.value===''||b.dataset.value==='')return Number(a.dataset.value==='')-Number(b.dataset.value==='');
      return (Number(a.dataset.value)-Number(b.dataset.value))*(sort==='desc'?-1:1);
    });
    let count=0;
    for(const row of sorted){const visible=row.dataset.name.toLowerCase().includes(q)&&(!sector||row.dataset.sector===sector);row.hidden=!visible;if(visible)count++;screen.append(row)}
    document.querySelector('#screen-count').textContent=count+(count===1?' security':' securities');
  }
  for(const id of ['screen-search','screen-sector','screen-sort'])document.querySelector('#'+id).addEventListener('input',filter);
  filter();
}
const investment=document.querySelector('#investment-form');
if(investment){
  const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  function calculateInvestment(event){
    event?.preventDefault();if(!investment.reportValidity())return;
    const n=Object.fromEntries([...new FormData(investment)].map(([k,v])=>[k,Number(v)]));
    const tool=investment.dataset.tool;
    let label,value,detail;
    if(tool==='compound-interest'){
      const months=Math.round(n.years*12),rate=n.rate/1200;
      const factor=Math.pow(1+rate,months),contributions=n.monthly*months;
      const result=n.principal*factor+(rate===0?contributions:n.monthly*(factor-1)/rate);
      label='Estimated future value';value=usd.format(result);detail='Total contributions: '+usd.format(n.principal+contributions)+' · Investment growth: '+usd.format(result-n.principal-contributions);
    }else if(tool==='investment-return'){
      label='Total investment return';value=((n.final/n.principal-1)*100).toFixed(2)+'%';detail='Annualized return: '+((Math.pow(n.final/n.principal,1/n.years)-1)*100).toFixed(2)+'% · Gain or loss: '+usd.format(n.final-n.principal);
    }else if(tool==='earnings-scenario'){
      const future=n.eps*Math.pow(1+n.rate/100,n.years);label='Scenario-implied share price';value=usd.format(future*n.multiple);detail='Estimated future EPS: '+usd.format(future)+' · Assumed valuation multiple: '+n.multiple+'×. This is a hypothetical scenario.';
    }else{
      label='Estimated annual dividend income';value=usd.format(n.shares*n.dividend);detail='Dividend yield: '+(n.dividend/n.price*100).toFixed(2)+'% · Monthly equivalent: '+usd.format(n.shares*n.dividend/12);
    }
    const result=document.querySelector('#investment-result');const title=document.createElement('span'),total=document.createElement('strong'),details=document.createElement('p');title.textContent=label;total.textContent=value;details.textContent=detail;result.replaceChildren(title,total,details);
  }
  investment.addEventListener('submit',calculateInvestment);calculateInvestment();
}
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  for(const element of document.querySelectorAll('[data-count]')){
    const target=Number(element.dataset.count),start=performance.now();
    const animate=now=>{const t=Math.min((now-start)/650,1);element.textContent=Math.round(target*(1-(1-t)**3));if(t<1)requestAnimationFrame(animate)};
    requestAnimationFrame(animate);
  }
}

const comparisons=document.querySelector('#comparison-list');
if(comparisons){
  const entries=[...comparisons.children];
  const filter=()=>{
    const q=document.querySelector('#compare-search').value.trim().toLowerCase(),type=document.querySelector('#compare-type').value;
    let count=0;
    for(const item of entries){const show=item.dataset.search.toLowerCase().includes(q)&&(!type||item.dataset.type===type);item.hidden=!show;if(show)count++}
    document.querySelector('#compare-count').textContent=count+(count===1?' comparison':' comparisons');
  };
  document.querySelector('#compare-search').addEventListener('input',filter);
  document.querySelector('#compare-type').addEventListener('input',filter);
}
