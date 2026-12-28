import {test} from 'node:test';
import assert from 'node:assert/strict';
import {session,decode} from '../src/iex-session.mjs';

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
function packet(items,sequence=1,offset=0){
  const header=Buffer.alloc(82);
  header.writeUInt16BE(0x0800,12);header[14]=0x45;header[23]=17;
  header[42]=1;header.writeUInt16LE(0x8004,44);header.writeUInt16LE(items.length,56);
  header.writeUInt32LE(sequence,66);
  const data=Buffer.concat([header,...items.flatMap(item=>[Buffer.from([item.length,0]),item])]);
  data.writeUInt16LE(data.length-82,54);
  data.writeUInt32LE(offset,58);
  return data;
}
function send(reader,items,sequence=1){
  const data=packet(items,sequence);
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
  const movers=render(pages.get('/markets/movers/'),pages,'https://example.com');
  assert.ok(movers.includes('IEX session movers')&&movers.includes(iexTerms)&&movers.includes('2025-04-01 → 2025-04-02'));
  assert.equal(page.indexable,true);
  assert.ok(html.replace(/<[^>]+>/g,'').includes(iexNotice));
  assert.ok(html.includes(iexTerms)&&html.includes('IEX only'));
  assert.ok(!html.includes('Financial Modeling Prep'));
  const original={prices:[{close:99}]};
  assert.equal(withVenueHistory(new Map([['AAPL',original]]),items,source).get('AAPL'),original);
  assert.throws(()=>withVenueHistory(new Map(),items,{...source,notice:''}),/attribution/);
});

function block(type,body){
  const size=12+Math.ceil(body.length/4)*4;
  const result=Buffer.alloc(size);
  result.writeUInt32LE(type);
  result.writeUInt32LE(size,4);
  body.copy(result,8);
  result.writeUInt32LE(size,size-4);
  return result;
}

function capture(...frames){
  const section=Buffer.alloc(16);
  section.writeUInt32LE(0x1a2b3c4d);section.writeUInt16LE(1,4);
  section.writeBigInt64LE(-1n,8);
  const device=Buffer.alloc(8);
  device.writeUInt16LE(1);device.writeUInt32LE(65535,4);
  return Buffer.concat([block(0x0a0d0d0a,section),block(1,device),...frames.map(frame=>{
    const info=Buffer.alloc(20);
    info.writeUInt32LE(frame.length,12);info.writeUInt32LE(frame.length,16);
    return block(6,Buffer.concat([info,frame]));
  })]);
}

test('fragmented compressed PCAPNG reaches a dated, attributed page without publishing fixtures',async()=>{
  const {gzipSync,createGunzip}=await import('node:zlib');
  const {Readable}=await import('node:stream');
  const {withVenueHistory,iexNotice,iexTerms}=await import('../src/iex-history.mjs');
  const {registry}=await import('../src/model.mjs');
  const {render}=await import('../src/render.mjs');
  const sessions=[];
  for(const date of ['2026-01-02','2026-01-05']){
    const opening=event('R'),closing=event('M'),end=event('C');
    for(const message of [opening,closing,end])message.writeBigUInt64LE(BigInt(Date.parse(date+'T16:00:00Z'))*1000000n,2);
    const a=trade(1,4),b=trade(2,6);
    for(const message of [a,b])message.write('AAPL    ',10);
    const first=packet([opening,a]);
    const second=packet([b,closing,end],3,first.length-82);
    const raw=capture(first,second);
    const zipped=gzipSync(raw);
    const stream=Readable.from([zipped.subarray(0,9),zipped.subarray(9)]).pipe(createGunzip({chunkSize:67}));
    const result=await decode(stream,date,['AAPL']);
    assert.deepEqual(result.bars.AAPL,{open:4,low:4,close:6,high:6,volume:20});
    sessions.push(result);
    await assert.rejects(decode([raw.subarray(0,-1)],date,['AAPL']),/Incomplete capture/);
    second.writeUInt32LE(99,50);
    await assert.rejects(decode([capture(first,second)],date,['AAPL']),/Mixed IEX sessions/);
  }
  const markets=withVenueHistory(new Map(),[{symbol:'AAPL'}],{notice:iexNotice,terms:iexTerms,sessions});
  const pages=registry(markets);
  const html=render(pages.get('/stocks/nasdaq-aapl/history/'),pages,'https://example.com');
  assert.ok(html.includes('IEX daily closes')&&html.includes('2026-01-05')&&html.includes('2026-01-02'));
});
test('reject malformed market event ordering and invalid regular prints',()=>{
  for(const entries of [[event('M'),event('R')],[event('R'),event('C')],[trade(1,5),event('R')],[event('R'),event('M'),trade(1,5)]]){
    assert.throws(()=>send(session('2026-01-02',['DEMO']),entries),/Unexpected end|Premature end|outside market/);
  }
});
