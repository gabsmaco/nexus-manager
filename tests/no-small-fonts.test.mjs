// Lote D: no font-size below 12px in the stylesheets (audit P1-14).
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
const bad=[];for(const f of readdirSync('.').filter(f=>f.endsWith('.css')))for(const [i,l] of readFileSync(f,'utf8').split('\n').entries())for(const m of l.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g))if(+m[1]<12)bad.push(f+':'+(i+1)+' '+m[1]+'px');
assert.deepEqual(bad,[],'fonte abaixo de 12px: '+bad.slice(0,5).join(', '));console.log('no-small-fonts: ok');
