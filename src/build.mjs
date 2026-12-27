import {withVenueHistory} from './iex-history.mjs';
import {verifyBuild} from './verify-build.mjs';
import {loadMarkets} from './market-data.mjs';
import {securities} from '../data/catalog.mjs';
import {mkdir,writeFile,rm,cp} from 'node:fs/promises';
import {registry} from './model.mjs';
import {searchCatalog} from './research.mjs';
import {render} from './render.mjs';
const origin=(process.env.SITE_URL||'https://example.com').replace(/\/$/,'');
if(!/^https?:\/\/[^/]+$/.test(origin)) throw Error('SITE_URL must be an absolute origin without a subpath.');
const pages=registry(withVenueHistory(await loadMarkets(securities),securities));
const output=new URL('../dist/',import.meta.url);
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
await cp(new URL('../public/',import.meta.url),output,{recursive:true});
await writeFile(new URL('securities.json',output),JSON.stringify(searchCatalog()));
for(const page of pages.values()){
  const directory=new URL('.'+page.path,output);
  await mkdir(directory,{recursive:true});
  await writeFile(new URL('index.html',directory),render(page,pages,origin));
}
const indexed=[...pages.values()].filter(p=>p.indexable);
const groups=Map.groupBy(indexed,p=>p.path.split('/')[1]||'home');
const xml=body=>'<?xml version="1.0" encoding="UTF-8"?>'+body;
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const sitemapFiles=[];
for(const [group,entries] of groups) {
  for(let i=0;i<entries.length;i+=50000){
    const name='sitemap-'+group+'-'+(i/50000+1)+'.xml';
    sitemapFiles.push(name);
    await writeFile(new URL(name,output),xml('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries.slice(i,i+50000).map(p=>'<url><loc>'+escape(origin+p.path)+'</loc>'+(p.lastmod?'<lastmod>'+p.lastmod+'</lastmod>':'')+'</url>').join('')+'</urlset>'));
  }
}
await writeFile(new URL('sitemap.xml',output),xml('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+sitemapFiles.map(name=>'<sitemap><loc>'+escape(origin+'/'+name)+'</loc></sitemap>').join('')+'</sitemapindex>'));
await writeFile(new URL('robots.txt',output),'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
await writeFile(new URL('404.html',output),'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Page not found</title><meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css"></head><body><main><h1>Page not found</h1><a href="/">Explore Market Atlas</a></main></body></html>');
verifyBuild(output,origin,pages,process.env.FMP_API_KEY);
console.log('Verified '+pages.size+' pages, '+indexed.length+' indexable, '+sitemapFiles.length+' sitemap groups.');
