// Append a line to a log file and keep it bounded: past `max` bytes only the newest half stays (cut at a line start).
// Used by the Notion sync log; was in the removed DOM Monitor guardian.
import {existsSync,statSync,readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
export function appendCapped(file,line,max=256*1024){try{mkdirSync(dirname(file),{recursive:true});if(existsSync(file)&&statSync(file).size>max){const t=readFileSync(file,'utf8');writeFileSync(file,t.slice(t.length-Math.floor(max/2)).replace(/^[^\n]*\n/,''))}appendFileSync(file,line+'\n')}catch{}}
