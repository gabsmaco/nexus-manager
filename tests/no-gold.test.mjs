// Lote D: the identity is red/black without gold (owner 2026-12-07). No gold/yellow colour in the interface sources and no token still named "gold".
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
const r=spawnSync(process.execPath,['tools/gold-scan.mjs'],{encoding:'utf8'});assert.equal(r.status,0,'ouro/amarelo encontrado:\n'+r.stdout);
for(const f of readdirSync('.').filter(f=>/\.(css|js|html)$/.test(f)&&!/-data\.js$|^real-|^photo-/.test(f))){const t=readFileSync(f,'utf8');assert.ok(!/--(?:[a-z0-9]+-)*gold2?(?![a-z0-9])/.test(t),f+': token com nome gold');}
console.log('no-gold: ok');
