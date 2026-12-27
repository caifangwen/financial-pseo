// IEX-TP v1 / DEEP 1.0, Ethernet + IPv4 + UDP, little-endian PCAPNG.
// Aggregate only regular-session trade reports. Keep IDs until the end for trade breaks.
import {securities} from '../data/catalog.mjs';
import {pathToFileURL} from 'node:url';
import {writeFileSync} from 'node:fs';

export function session(date,symbols){
  const trades=new Map();
  const accepted=new Set(symbols);
  let channel,sessionId,next=1,started=false,ended=false,complete=false,bytes=0;
  function packet(b,start,end){
    if(end-start<82||b.readUInt16BE(start+12)!==0x0800||b[start+14]!==0x45||b[start+23]!==17)throw Error('Unexpected packet format');
    const h=start+42;
    if(b[h]!==1||b.readUInt16LE(h+2)!==0x8004)throw Error('Unexpected DEEP version');
    const len=b.readUInt16LE(h+12),n=b.readUInt16LE(h+14);
    channel??=b.readUInt32LE(h+4);
    sessionId??=b.readUInt32LE(h+8);
    if(channel!==b.readUInt32LE(h+4)||sessionId!==b.readUInt32LE(h+8))throw Error('Mixed IEX sessions');
    if(!n){
      if(len)throw Error('Nonempty heartbeat');
      return;
    }
    if(complete||b.readUIntLE(h+24,6)!==next||b.readUIntLE(h+16,6)!==bytes)throw Error('DEEP sequence gap at '+next);
    let p=h+40;
    if(p+len>end)throw Error('Truncated transport payload');
    next+=n;bytes+=len;
    for(let i=0;i<n;i++){
      const size=b.readUInt16LE(p);
      p+=2;
      if(size<10||p+size>h+40+len)throw Error('Invalid message size');
      if(complete)throw Error('Messages after session close');
      const type=b[p],flags=b[p+1];
      if(type===83){
        const d=new Date(Number(b.readBigUInt64LE(p+2)/1000000n)).toISOString().slice(0,10);
        if(flags===82){
          if(d!==date||started)throw Error('Session date mismatch');
          started=true;
        }
        if(flags===77){
          if(!started||ended||d!==date)throw Error('Unexpected end of trading');
          ended=true;
        }
        if(flags===67){
          if(!ended)throw Error('Premature end of messages');
          complete=true;
        }
      }else if(type===66||type===84){
        if(size!==38)throw Error('Unknown trade schema');
        if(type===66||!(flags&0x40)){
          const symbol=b.toString('ascii',p+10,p+18).trim();
          if(accepted.has(symbol)){
            const id=b.readBigUInt64LE(p+30);
            if(type===66){
              if(trades.has(id)&&trades.get(id).symbol!==symbol)throw Error('Mismatched trade break');
              trades.delete(id);
            }
            else{
              if(!started||ended)throw Error('Regular trade outside market session');
              if(trades.has(id))throw Error('Duplicate trade');
              const volume=b.readUInt32LE(p+18),price=Number(b.readBigInt64LE(p+22))/10000;
              if(!volume||price<=0)throw Error('Invalid print');
              trades.set(id,{symbol,volume,price});
            }
          }
        }
      }
      p+=size;
    }
    if(p!==h+40+len)throw Error('Invalid DEEP payload length');
  }
  function finish(){
    if(!started||!ended||!complete||!trades.size)throw Error('Incomplete DEEP session');
    const bars={};
    for(const {symbol,volume,price} of trades.values()){
      const bar=bars[symbol]??={open:price,high:price,low:price,close:price,volume:0};
      bar.high=Math.max(bar.high,price);bar.low=Math.min(bar.low,price);
      bar.close=price;bar.volume+=volume;
    }
    return {date,bars};
  }
  return {packet,finish};
}

export async function decode(stream,date,symbols){
  const reader=session(date,symbols);
  let tail=Buffer.alloc(0),header=false;
  for await(const chunk of stream){
    const b=tail.length?Buffer.concat([tail,chunk]):chunk;
    let p=0;
    while(p+8<=b.length){
      const type=b.readUInt32LE(p),size=b.readUInt32LE(p+4);
      if(size<12||size>1048576||size%4)throw Error('Invalid PCAPNG block');
      if(p+size>b.length)break;
      if(b.readUInt32LE(p+size-4)!==size)throw Error('Corrupt PCAPNG block');
      if(type===0x0a0d0d0a)header=b.readUInt32LE(p+8)===0x1a2b3c4d;
      if(!header)throw Error('Expected little-endian PCAPNG');
      if(type===6){
        const length=b.readUInt32LE(p+20);
        if(length+32>size||length!==b.readUInt32LE(p+24))throw Error('Truncated packet');
        reader.packet(b,p+28,p+28+length);
      }
      p+=size;
    }
    tail=b.subarray(p);
  }
  if(tail.length)throw Error('Incomplete capture');
  return reader.finish();
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [day,out]=process.argv.slice(2);
  const result=await decode(process.stdin,day,securities.map(s=>s.symbol));
  writeFileSync(out,JSON.stringify(result)+'\n');
  console.log('Validated session',day,Object.keys(result.bars).length,'symbols');
}
