import {readFileSync,existsSync} from 'node:fs';
import {dailyPrices} from '../public/prices.js';

export const iexTerms='https://www.iex.io/legal/hist-data-terms';
export const iexNotice='Data provided for free by IEX. By accessing or using IEX Historical Data, you agree to the IEX Historical Data Terms of Use.';
export const historyFile=new URL('../data/iex-sessions.json',import.meta.url);

export function withVenueHistory(markets,items,source){
  if(!source){
    if(!existsSync(historyFile))return markets;
    source=JSON.parse(readFileSync(historyFile,'utf8'));
  }
  if(source.notice!==iexNotice||source.terms!==iexTerms)throw Error('Missing IEX attribution');
  for(const {symbol} of items){
    const current=markets.get(symbol);
    if(current?.prices)continue;
    const rows=source.sessions.flatMap(({date,bars})=>bars[symbol]?[{...bars[symbol],date}]:[]);
    if(rows.length<2)continue;
    markets.set(symbol,{...current,venue:'IEX',prices:dailyPrices(rows,symbol).slice(-260)});
  }
  return markets;
}
