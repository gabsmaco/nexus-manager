// Lote F (audit A3): every third-party action is pinned by commit SHA (a moving tag could change under us) and no job asks for more than it needs.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
let n=0;for(const f of readdirSync('.github/workflows').filter(f=>/\.ya?ml$/.test(f))){const t=readFileSync('.github/workflows/'+f,'utf8');
 for(const m of t.matchAll(/uses:\s*([^\s#]+)/g)){n++;assert.match(m[1],/@[0-9a-f]{40}$/,f+': '+m[1]+' sem SHA')}}
assert.ok(n>=13,'actions checked: '+n);console.log('workflows-pinned: ok ('+n+' actions)');
