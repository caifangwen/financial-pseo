import {readFileSync} from 'node:fs';

export function verifyBuild(output,origin,pages,secret){
  const read=path=>{
    const text=readFileSync(new URL(path,output),'utf8');
    if(secret&&[secret,encodeURIComponent(secret)].some(key=>text.includes(key)))throw Error('Private key found in build output');
    return text;
  };
  const urls=xml=>Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]);
  const indexed=new Set();
  for(const sitemap of urls(read('sitemap.xml'))){
    const name=sitemap.slice(origin.length+1);
    if(!sitemap.startsWith(origin+'/')||!/^sitemap-[a-z0-9-]+\.xml$/.test(name))throw Error('Invalid sitemap location');
    for(const url of urls(read(name))){
      if(indexed.has(url)||!url.startsWith(origin+'/')||!pages.get(url.slice(origin.length))?.indexable)throw Error('Unexpected sitemap entry');
      indexed.add(url);
    }
  }
  for(const {path,indexable,kind,data} of pages.values()){
    const html=read('.'+path+'index.html');
    const url=origin+path;
    if(!html.includes('rel="canonical" href="'+url+'"')||indexed.has(url)!==indexable||
       !html.includes('name="robots" content="'+(indexable?'index':'noindex')+',follow"'))throw Error('Invalid indexing on '+path);
    if(kind==='history'&&data.market?.prices&&!html.includes('Daily prices and volume'))throw Error('Missing daily prices on '+path);
    if(kind==='forecast'){
      if(data.market?.targets&&!html.includes('Analyst price targets'))throw Error('Missing price targets on '+path);
      if(data.market?.estimates?.length&&!/Analyst (EPS|revenue) estimates/.test(html))throw Error('Missing consensus on '+path);
    }
    for(const [,json] of html.matchAll(/<script type="application\/(?:ld\+)?json"[^>]*>(.*?)<\/script>/gs))JSON.parse(json);
  }
  for(const file of ['robots.txt','404.html','securities.json','app.js','prices.js','style.css'])read(file);
  return indexed.size;
}
