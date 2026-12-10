// BETA status doc: every test it cites exists and runs in CI; owner items stay open; the cited homologation exists.
import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';import {execFileSync} from 'node:child_process';
const md=readFileSync(new URL('../docs/handoff/beta/BETA-STATUS.md',import.meta.url),'utf8'),ci=readFileSync(new URL('../.github/workflows/nexus-regression.yml',import.meta.url),'utf8');
const cited=[...new Set([...md.matchAll(/`(tests\/[\w.-]+\.test\.mjs)`/g)].map(m=>m[1]))];assert.ok(cited.length>=12,'cites its evidence');
for(const t of cited){assert.ok(existsSync(new URL('../'+t,import.meta.url)),t+' exists');assert.ok(ci.includes('node '+t)||/tools\/regress\.mjs/.test(ci),t+' runs in CI (named, or the whole suite through regress.mjs, Lote C)')}
for(const line of md.split('\n').filter(l=>/^- \[[ x]\] \*\*Titular/.test(l)))assert.match(line,/^- \[ \]/,'owner decisions are never pre-checked: '+line);
const sha=(md.match(/homologação ([0-9a-f]{7})/)||[])[1];assert.ok(sha,'names the homologated version');
try{execFileSync('git',['cat-file','-e',sha+'^{commit}'],{stdio:'ignore'})}catch{assert.fail('homologated commit '+sha+' not in history')}
console.log('beta-status ok: '+cited.length+' testes citados existem e rodam no CI; decisões do titular abertas; versão homologada existe');
// friendlies award nothing: online room code never touches the economy (coins, money, cards granted)
for(const f of ['ut-contracts.js','server/rooms-server.mjs','rooms-http.js','ui-rooms.js']){const s=readFileSync(new URL('../'+f,import.meta.url),'utf8');
 assert.doesNotMatch(s,/\bs\.coins\b|\.money\b|E\.pack\(|cards\.push\(/,f+' must not grant economy rewards')}
console.log('beta-status ok: amistosos online sem prêmio econômico');
