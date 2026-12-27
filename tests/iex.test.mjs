import {test} from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../src/iex-session.mjs';

function event(code){
  const data=Buffer.alloc(10);
  data.write('S'+code);
  data.writeBigUInt64LE(BigInt(Date.parse('2026-01-02T16:00:00Z'))*1000000n,2);
  return data;
}
function trade(id,price,volume=10,flags=0,kind='T'){
  const data=Buffer.alloc(38);
  data.write(kind);data[1]=flags;
  data.write('DEMO    ',10);
  data.writeUInt32LE(volume,18);
  data.writeBigInt64LE(BigInt(price*10000),22);
  data.writeBigUInt64LE(BigInt(id),30);
  return data;
}
function send(reader,items,sequence=1){
  const header=Buffer.alloc(82);
  header.writeUInt16BE(0x0800,12);header[14]=0x45;header[23]=17;
  header[42]=1;header.writeUInt16LE(0x8004,44);header.writeUInt16LE(items.length,56);
  header.writeUInt32LE(sequence,66);
  const data=Buffer.concat([header,...items.flatMap(item=>[Buffer.from([item.length,0]),item])]);
  data.writeUInt16LE(data.length-82,54);
  reader.packet(data,0,data.length);
}
test('venue daily aggregation excludes extended hours and broken trades',()=>{
  const reader=session('2026-01-02',['DEMO']);
  send(reader,[event('R'),trade(1,5),trade(2,50),trade(3,7,1),trade(4,4),trade(5,6),
    event('M'),trade(6,99,3,64),trade(2,50,10,0,'B'),event('C')]);
  assert.deepEqual(reader.finish().bars.DEMO,{open:5,high:7,low:4,close:6,volume:31});
});
test('incomplete sessions, wrong dates and sequence gaps fail closed',()=>{
  const reader=session('2026-01-02',['DEMO']);
  assert.throws(()=>send(reader,[event('R')],2),/sequence gap/);
  send(reader,[event('R'),trade(1,1)]);
  assert.throws(()=>reader.finish(),/Incomplete/);
  assert.throws(()=>send(session('2026-01-01',[]),[event('R')]),/date mismatch/);
});

test('IEX-only data carries attribution, does not replace licensed prices or mix providers',async()=>{
  const {withVenueHistory,iexNotice,iexTerms}=await import('../src/iex-history.mjs');
  const {registry}=await import('../src/model.mjs');
  const {render}=await import('../src/render.mjs');
  const items=[{symbol:'AAPL'}];
  const source={notice:iexNotice,terms:iexTerms,sessions:['2025-04-01','2025-04-02'].map(date=>({date,bars:{AAPL:{open:1,high:2,low:1,close:2,volume:10}}}))};
  const markets=withVenueHistory(new Map(),items,source);
  const pages=registry(markets);
  const page=pages.get('/stocks/nasdaq-aapl/history/');
  const html=render(page,pages,'https://example.com');
  assert.equal(page.indexable,true);
  assert.ok(html.replace(/<[^>]+>/g,'').includes(iexNotice));
  assert.ok(html.includes(iexTerms)&&html.includes('IEX only'));
  assert.ok(!html.includes('Financial Modeling Prep'));
  const original={prices:[{close:99}]};
  assert.equal(withVenueHistory(new Map([['AAPL',original]]),items,source).get('AAPL'),original);
  assert.throws(()=>withVenueHistory(new Map(),items,{...source,notice:''}),/attribution/);
});
