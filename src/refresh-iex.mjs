// Download only archives advertised in the official rolling historical index.
// The upstream archive is streamed through gzip. No full packet files are saved.
import {readFileSync,existsSync,writeFileSync,renameSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {historyFile,iexTerms,iexNotice,withVenueHistory} from './iex-history.mjs';
import {securities} from '../data/catalog.mjs';

if(process.env.IEX_HIST_ENABLED!=='true')throw Error('IEX HIST has not been enabled');
const base='https://marketdata.iex.io/equities/pcaps/';
const index=execFileSync('curl',['-fsSL','--max-time','45',base+'index.html'],{encoding:'utf8'});
const files=new Map();
for(const [,year,month,day] of index.matchAll(/href="\.\/(\d{4})\/(\d{2})\/\1\2(\d{2})_IEXTP1_DEEP1\.0\.pcap\.gz"/g)){
  files.set(year+'-'+month+'-'+day,base+year+'/'+month+'/'+year+month+day+'_IEXTP1_DEEP1.0.pcap.gz');
}
if(!files.size)throw Error('No official DEEP archives found');
const db=existsSync(historyFile)?JSON.parse(readFileSync(historyFile,'utf8')):{notice:iexNotice,terms:iexTerms,sessions:[]};
const days=[...files.keys()].sort().reverse().filter(date=>!db.sessions.some(s=>s.date===date));
const count=db.sessions.length?1:2;
const scratch=mkdtempSync(join(tmpdir(),'market-atlas-'));
try{
  for(const date of days.slice(0,count)){
    const file=join(scratch,'session.json');
    console.log('Processing IEX DEEP',date);
    execFileSync('bash',['-o','pipefail','-c',
      'curl -fsSL --max-time 1500 "$1" | gzip -dc | node src/iex-session.mjs "$2" "$3"',
      'stream',files.get(date),date,file],{stdio:'inherit'});
    const row=JSON.parse(readFileSync(file,'utf8'));
    if(row.date!==date||Object.keys(row.bars).length<securities.length/2)throw Error('Insufficient IEX coverage');
    db.sessions.push(row);
  }
  db.sessions.sort((a,b)=>a.date.localeCompare(b.date));
  db.sessions=db.sessions.slice(-260);
  if(withVenueHistory(new Map(),securities,db).size<securities.length/2)throw Error('Insufficient validated history');
  const temp=new URL('./iex-sessions.tmp',historyFile);
  writeFileSync(temp,JSON.stringify(db,null,2)+'\n');
  renameSync(temp,historyFile);
}finally{rmSync(scratch,{recursive:true,force:true})}
