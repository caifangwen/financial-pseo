export function dailyPrices(input,symbol){
  if(!Array.isArray(input)||input.length<2||input.length>10000)throw Error('Use 2 to 10,000 daily rows.');
  const dates=new Set();
  return input.map(({date,open,high,low,close,volume,symbol:ticker},i)=>{
    const fail=reason=>{throw Error('Data row '+(i+1)+': '+reason)};
    if(ticker!==undefined&&ticker!==symbol)fail('unexpected ticker');
    if(typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail('invalid date');
    if(dates.has(date))fail('duplicate date');
    if(![open,high,low,close].every(v=>Number.isFinite(v)&&v>0)||low>Math.min(open,close)||high<Math.max(open,close))fail('check OHLC values');
    if(!Number.isSafeInteger(volume)||volume<0)fail('check volume');
    dates.add(date);
    return {date,open,high,low,close,volume};
  }).sort((a,b)=>a.date.localeCompare(b.date));
}

export function parsePrices(text,symbol){
  const lines=text.trim().split(/\r?\n/);
  const fields=line=>line.split(',').map(x=>x.trim().replace(/^"(.*)"$/,'$1'));
  const keys=fields(lines.shift()).map(x=>x.toLowerCase());
  if(!['date','open','high','low','close','volume'].every(key=>keys.includes(key))||new Set(keys).size!==keys.length)throw Error('Check CSV column names.');
  return dailyPrices(lines.map(line=>{
    const cells=fields(line);
    if(cells.length!==keys.length)throw Error('Check the number of columns. Avoid grouping commas.');
    return Object.fromEntries(keys.map((k,i)=>[k,k==='date'||k==='symbol'?cells[i]:/^\d+(\.\d+)?$/.test(cells[i])?Number(cells[i]):NaN]));
  }),symbol);
}
