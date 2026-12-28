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
const widgetJobs=new WeakMap();
function loadWidget(config,theme){
  const container=config.parentElement;
  if(!container)return;
  widgetJobs.get(config)?.();
  const widget=document.createElement('div');
  widget.className='tradingview-widget-container__widget';
  const previous=container.querySelector('.tradingview-widget-container__widget');
  if(previous)previous.replaceWith(widget);else container.prepend(widget);
  for(const old of container.querySelectorAll('script[data-widget-runtime],iframe,.widget-warning'))old.remove();
  const script=document.createElement('script');
  const observer=new MutationObserver(checkFrame);
  let timer;
  function cleanup(){
    clearTimeout(timer);
    observer.disconnect();
    script.onerror=null;
  }
  function checkFrame(){
    if(container.querySelector('iframe[src]')){
      container.querySelector('.widget-warning')?.remove();
      cleanup();
    }
  }
  function warn(){
    if(container.querySelector('iframe[src],.widget-warning'))return;
    const box=document.createElement('div');
    box.className='widget-warning';
    box.setAttribute('role','status');
    const retry=document.createElement('button');
    retry.type='button';
    retry.textContent='Retry';
    retry.onclick=()=>loadWidget(config,document.documentElement.dataset.theme);
    const reports=document.createElement('a');
    reports.href=location.pathname.startsWith('/etfs/')?'/etf-screener/':'/data-status/';
    reports.textContent='Browse reports';
    box.append('Market data unavailable or delayed.',retry,reports);
    container.prepend(box);
  }
  widgetJobs.set(config,cleanup);
  observer.observe(container,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
  timer=setTimeout(warn,12000);
  try{
    const options=JSON.parse(config.textContent);
    if('theme' in options)options.theme=theme;else options.colorTheme=theme;
    script.src=config.dataset.widgetSrc;
    script.async=true;
    script.dataset.widgetRuntime='true';
    script.onerror=warn;
    script.textContent=JSON.stringify(options);
    container.append(script);
  }catch{warn()}
}
function loadMarketWidgets(theme){
  for(const config of document.querySelectorAll('script[data-widget-src]'))loadWidget(config,theme);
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
  const controls=[...document.querySelectorAll('.screener-controls input,.screener-controls select')];
  const feedback=document.querySelector('#screen-feedback');
  const params=new URLSearchParams(location.search);
  const key=input=>input.id.slice(7);
  for(const input of controls){
    const initial=params.get(key(input));
    if(initial!==null && (!input.options||[...input.options].some(o=>o.value===initial)))input.value=initial;
    input.addEventListener('input',filter);
  }
  function filter(){
    feedback.textContent='';
    const q=document.querySelector('#screen-search').value.trim().toLowerCase();
    const sector=document.querySelector('#screen-sector').value;
    const [field,dir]=document.querySelector('#screen-sort').value.split('-');
    const limits=controls.filter(i=>i.dataset.limit&&i.value!=='');
    const sorted=[...rows].sort((a,b)=>{
      if(field==='symbol')return a.dataset.name.localeCompare(b.dataset.name);
      const x=a.dataset[field],y=b.dataset[field];
      if(!x||!y)return Number(!x)-Number(!y);
      return (x-y)*(dir==='desc'?-1:1);
    });
    let count=0;
    for(const row of sorted){
      const data=row.dataset;
      row.hidden=!data.name.toLowerCase().includes(q)||(sector&&data.sector!==sector)||!limits.every(input=>{
        const metric=input.dataset.limit,value=data[metric],bound=input.valueAsNumber*input.dataset.scale;
        return value!==''&&(metric==='fee'?Number(value)<=bound:Number(value)>=bound);
      });
      if(!row.hidden)count++;
    }
    screen.replaceChildren(...sorted);
    document.querySelector('#screen-count').textContent=count?count+(count===1?' security':' securities'):'No matches. Try resetting your filters.';
    document.querySelector('#screen-export').disabled=!count;
    const url=new URL(location.href);
    for(const input of controls){
      const name=key(input);
      if(input.value && !(name==='sort'&&input.value==='symbol'))url.searchParams.set(name,input.value);
      else url.searchParams.delete(name);
    }
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  document.querySelector('#screen-clear').onclick=()=>{
    for(const input of controls)if(input.options)input.selectedIndex=0;else input.value='';
    filter();
  };
  document.querySelector('#screen-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(location.href);feedback.textContent='Link copied'}
    catch{feedback.textContent='Copy the link from your address bar'}
  };
  document.querySelector('#screen-export').onclick=()=>{
    const metrics=controls.filter(i=>i.dataset.limit).map(i=>i.dataset.limit);
    const table=screen.closest('table');
    const records=[...table.rows].filter(row=>!row.hidden).map(row=>[...row.cells].map((cell,i)=>{
      const metric=metrics[i-3];
      const value=metric&&row.parentNode===screen?row.dataset[metric]:cell.textContent;
      const unit=metric&&row.parentNode!==screen?({assets:' (USD)',revenue:' (USD)',income:' (USD)',fee:' (%)',nav1:' (%)',nav5:' (%)',nav10:' (%)',margin:' (%)'}[metric]||''):'';
      return '"'+(value+unit).replaceAll('"','""')+'"';
    }).join(','));
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([records.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    link.download='market-atlas'+location.pathname.replaceAll('/','-')+'reports.csv';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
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
      const future=n.eps*Math.pow(1+n.rate/100,n.years);
      if(!Number.isFinite(future*n.multiple)){
        document.querySelector('#investment-result').textContent='Try smaller assumptions.';
        return;
      }
      label='Scenario-implied share price';value=usd.format(future*n.multiple);detail='Estimated future EPS: '+usd.format(future)+' · Assumed valuation multiple: '+n.multiple+'×. This is a hypothetical scenario.';
    }else{
      label='Estimated annual dividend income';value=usd.format(n.shares*n.dividend);detail='Dividend yield: '+(n.dividend/n.price*100).toFixed(2)+'% · Monthly equivalent: '+usd.format(n.shares*n.dividend/12);
    }
    const result=document.querySelector('#investment-result');const title=document.createElement('span'),total=document.createElement('strong'),details=document.createElement('p');title.textContent=label;total.textContent=value;details.textContent=detail;result.replaceChildren(title,total,details);
    if(tool==='earnings-scenario'){
      const box=document.createElement('div');
      box.className='table-wrap scenario-grid';
      const grid=document.createElement('table');
      const caption=grid.createCaption();
      caption.textContent='Hypothetical share price after '+n.years+' years by annual EPS growth and P/E';
      const multiples=[.75,1,1.25].map(f=>f*n.multiple);
      const growth=[Math.max(-100,n.rate-5),n.rate,n.rate+5];
      for(const rate of [null,...new Set(growth)]){
        const row=grid.insertRow();
        for(const multiple of [null,...multiples]){
          const cell=document.createElement(rate===null||multiple===null?'th':'td');
          if(rate===null)cell.textContent=multiple===null?'Growth / P/E':Number(multiple.toFixed(3))+'×';
          else if(multiple===null)cell.textContent=Number(rate.toFixed(3))+'%';
          else{
            const amount=n.eps*Math.pow(1+rate/100,n.years)*multiple;
            cell.textContent=Number.isFinite(amount)?usd.format(amount):'—';
            if(rate===n.rate&&multiple===n.multiple)cell.className='base-case';
          }
          row.append(cell);
        }
      }
      box.append(grid);
      result.append(box);
    }
  }
  investment.addEventListener('submit',calculateInvestment);
  if(investment.dataset.tool==='earnings-scenario'){
    investment.addEventListener('input',()=>{
      if(investment.checkValidity())calculateInvestment();
      else document.querySelector('#investment-result').replaceChildren();
    });
  }
  if(investment.checkValidity())calculateInvestment();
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

for(const chart of document.querySelectorAll('.series-chart')){
  const data=JSON.parse(chart.querySelector('[data-series-json]').textContent);
  const svg=chart.querySelector('svg');
  const inspection=chart.querySelector('.chart-inspection');
  const guide=svg.querySelector('.chart-guide'),point=svg.querySelector('.chart-point');
  let visible=data,coordinates=[],selected=-1;
  const format=value=>chart.dataset.chartUnit==='percent'?value.toFixed(2)+'%':value.toLocaleString('en-US',{maximumSignificantDigits:7});
  function clearInspection(){guide.setAttribute('visibility','hidden');point.setAttribute('visibility','hidden');inspection.textContent='';selected=-1}
  function show(index){
    selected=Math.max(0,Math.min(index,visible.length-1));
    const [x,y]=coordinates[selected],item=visible[selected];
    guide.setAttribute('d','M'+x+' 39V184');guide.setAttribute('visibility','visible');
    point.setAttribute('cx',x);point.setAttribute('cy',y);point.setAttribute('visibility','visible');
    inspection.textContent=item.date+' · '+format(item.value);
  }
  function draw(){
    const values=visible.map(r=>r.value),min=Math.min(...values),max=Math.max(...values),spread=max-min||Math.abs(max)*.01||1;
    coordinates=visible.map((r,i)=>[30+i/Math.max(visible.length-1,1)*640,184-(r.value-min)/spread*145]);
    const path=coordinates.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
    svg.querySelector('.chart-line').setAttribute('d',path);
    svg.querySelector('.chart-area').setAttribute('d',path+' L'+coordinates.at(-1)[0]+' 184 L30 184Z');
    svg.querySelector('.chart-max').textContent=format(max);svg.querySelector('.chart-min').textContent=format(min);
    svg.querySelector('.chart-start').textContent=visible[0].date;svg.querySelector('.chart-end').textContent=visible.at(-1).date;
    clearInspection();
  }
  for(const button of chart.querySelectorAll('[data-chart-range]')){
    button.addEventListener('click',()=>{
      const days=button.dataset.chartRange;
      const boundary=Date.parse(data.at(-1).date)-Number(days)*86400000;
      visible=days==='all'?data:data.filter(row=>Date.parse(row.date)>=boundary);
      for(const item of chart.querySelectorAll('[data-chart-range]'))item.setAttribute('aria-pressed',String(item===button));
      draw();
    });
  }
  svg.addEventListener('pointermove',event=>{
    const matrix=svg.getScreenCTM();if(!matrix)return;
    const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    show(Math.round((local.x-30)/640*(visible.length-1)));
  });
  svg.addEventListener('pointerleave',clearInspection);
  svg.addEventListener('keydown',event=>{
    if(event.key==='Home'||event.key==='End'){event.preventDefault();show(event.key==='Home'?0:visible.length-1)}
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();
      const index=selected<0?visible.length-1:selected+(event.key==='ArrowRight'?1:-1);show(index);
    }
    if(event.key==='Escape')clearInspection();
  });
  draw();
}

const valuation=document.querySelector('#valuation');
if(valuation){
  function updateMultiples(){
    const input=id=>valuation.querySelector('#valuation-'+id);
    const row=JSON.parse(input('period').selectedOptions[0].dataset.figures);
    for(const output of valuation.querySelectorAll('[data-multiple]')){
      const key=output.dataset.multiple;
      const price=key==='eps';
      const field=input(price?'price':'cap');
      const numerator=field.valueAsNumber*(price?1:1e9);
      const denominator=row[key];
      const multiple=numerator/denominator;
      let value='—';
      if(Number.isFinite(denominator)&&denominator<=0)value='N/M';
      else if(field.validity.valid&&numerator>0&&Number.isFinite(multiple)){
        value=multiple<0.005?'<0.01×':multiple.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+'×';
      }
      output.textContent=value;
    }
  }
  valuation.addEventListener('input',updateMultiples);
  updateMultiples();
}

const coverage=document.querySelector('#coverage-ledger');
if(coverage){
  const rows=[...coverage.querySelectorAll('tbody tr')];
  coverage.addEventListener('input',()=>{
    const search=coverage.querySelector('#coverage-query').value.trim().toLowerCase();
    const type=coverage.querySelector('#coverage-type').value;
    let count=0;
    for(const row of rows){
      row.hidden=!!(type&&row.dataset.type!==type)||!row.dataset.match.toLowerCase().includes(search);
      if(!row.hidden)count++;
    }
    coverage.querySelector('#coverage-total').textContent=count?count+(count===1?' security':' securities'):'No matches';
  });
}

const importer=document.querySelector('.price-import');
if(importer){
  const file=importer.querySelector('input');
  const reset=importer.querySelector('button');
  const status=importer.querySelector('[role=status]');
  const output=importer.querySelector('[data-import-result]');
  let observer,revision=0;
  function clearPrices(){
    revision++;
    observer?.disconnect();
    output.replaceChildren();
    status.textContent='';
    reset.hidden=true;
  }
  reset.onclick=()=>{clearPrices();file.value=''};
  file.onchange=async()=>{
    clearPrices();
    const selected=file.files[0],current=revision;
    if(!selected)return;
    reset.hidden=false;
    try{
      if(selected.size>2000000)throw Error('Choose a CSV smaller than 2 MB.');
      const {parsePrices}=await import('/prices.js');
      const rows=parsePrices(await selected.text(),importer.dataset.symbol);
      if(revision!==current)return;
      const range=document.createElement('select');
      range.setAttribute('aria-label','Trading sessions');
      for(const size of [20,60,120,250])range.add(new Option('Last '+size+' sessions',size));
      range.value='60';
      const canvas=document.createElement('canvas');
      canvas.tabIndex=0;
      canvas.setAttribute('aria-label','Daily candlesticks. Use left and right arrows to inspect a session.');
      const readout=document.createElement('p');
      readout.setAttribute('aria-live','polite');
      output.append(range,canvas,readout);
      let visible,index;
      function draw(){
        const w=canvas.clientWidth,h=260,dpr=window.devicePixelRatio||1;
        canvas.width=w*dpr;canvas.height=h*dpr;
        const ctx=canvas.getContext('2d');
        ctx.scale(dpr,dpr);
        const low=Math.min(...visible.map(r=>r.low)),high=Math.max(...visible.map(r=>r.high));
        const maxVolume=Math.max(1,...visible.map(r=>r.volume));
        const y=v=>12+(high-v)/(high-low||1)*188;
        const step=w/visible.length;
        visible.forEach((r,i)=>{
          const x=(i+.5)*step,b=Math.max(1,step*.64);
          if(i===index){ctx.fillStyle='rgba(95,145,230,.2)';ctx.fillRect(x-step/2,0,step,h)}
          ctx.fillStyle=r.close>=r.open?'#149a75':'#da5058';
          ctx.fillRect(x-.5,y(r.high),1,Math.max(1,y(r.low)-y(r.high)));
          ctx.fillRect(x-b/2,y(Math.max(r.open,r.close)),b,Math.max(1,Math.abs(y(r.open)-y(r.close))));
          ctx.globalAlpha=.55;ctx.fillRect(x-b/2,h,b,-r.volume/maxVolume*42);ctx.globalAlpha=1;
        });
        const r=visible[index];
        readout.textContent=r.date+' · Open '+r.open+' · High '+r.high+' · Low '+r.low+' · Close '+r.close+' · Volume '+r.volume.toLocaleString('en-US');
      }
      range.onchange=()=>{
        visible=rows.slice(-Number(range.value));index=visible.length-1;
        const first=visible[0],last=visible[index];
        status.textContent=rows.length+' local records · '+first.date+' – '+last.date+' · Close change '+((last.close/first.close-1)*100).toFixed(2)+'%';
        draw();
      };
      canvas.onpointermove=e=>{
        index=Math.min(visible.length-1,Math.max(0,Math.floor(e.offsetX/canvas.clientWidth*visible.length)));draw();
      };
      canvas.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        index=e.key==='Home'?0:e.key==='End'?visible.length-1:Math.max(0,Math.min(visible.length-1,index+(e.key==='ArrowLeft'?-1:1)));
        draw();
      };
      range.onchange();
      observer=new ResizeObserver(draw);observer.observe(canvas);
    }catch(error){if(current===revision)status.textContent=error.message}
  };
}

const principalInput=document.querySelector('[data-principal]');
if(principalInput){
  const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  principalInput.addEventListener('input',()=>{
    const amount=principalInput.valueAsNumber;
    for(const result of document.querySelectorAll('[data-nav-factor]')){
      result.textContent=principalInput.validity.valid&&Number.isFinite(amount)?usd.format(amount*Number(result.dataset.navFactor)):'—';
    }
  });
}

const disclosureMap=document.querySelector('#disclosure-map');
if(disclosureMap){
  const controls=disclosureMap.querySelector('.map-controls');
  const group=controls.querySelector('select');
  controls.hidden=false;
  group.addEventListener('change',()=>{
    for(const section of disclosureMap.querySelectorAll('[data-map-sector]')){
      section.hidden=!!group.value&&section.dataset.mapSector!==group.value;
    }
  });
  const choices=controls.querySelectorAll('button');
  for(const button of choices){
    button.addEventListener('click',()=>{
      for(const choice of choices)choice.setAttribute('aria-pressed',String(choice===button));
      for(const cell of disclosureMap.querySelectorAll('[data-layer]'))cell.hidden=cell.dataset.layer!==button.dataset.mapIndex;
      disclosureMap.querySelector('.map-scale strong').textContent=button.textContent;
    });
  }
}

for(const grid of document.querySelectorAll('.fx-grid')){
  const [day,period]=grid.querySelectorAll('select');
  grid.querySelector('.fx-controls').hidden=false;
  function refreshMatrix(){
    const start=day.options[day.selectedIndex+Number(period.value)];
    const end=day.selectedOptions[0];
    const current=JSON.parse(end.dataset.values);
    const prior=start&&JSON.parse(start.dataset.values);
    const changes=period.value!=='0';
    grid.querySelector('[aria-live]').textContent='Frankfurter · '+(!start?'Insufficient history for this interval':changes?start.text+' → '+end.text:end.text+' · Daily reference rates');
    for(const cell of grid.querySelectorAll('[data-base]')){
      const {base,quote}=cell.dataset;
      const rate=r=>r?.[quote]>0&&r[base]>0?r[quote]/r[base]:NaN;
      const change=100*(rate(current)/rate(prior)-1);
      const rounded=Number(change.toFixed(2));
      cell.textContent=!Number.isFinite(change)?'—':changes?(rounded>0?'+':'')+rounded.toFixed(2)+'%':rate(current).toPrecision(5);
      cell.dataset.direction=!changes||!rounded?'':rounded>0?'up':'down';
      cell.setAttribute('aria-label',base+' to '+quote+' '+cell.textContent+' · History');
    }
  }
  grid.addEventListener('change',refreshMatrix);
  refreshMatrix();
}
