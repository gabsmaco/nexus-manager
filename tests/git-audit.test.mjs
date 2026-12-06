// Full Git audit (tools/git-audit.mjs): broken image references, status from facts, cadence. Offline (no token).
import assert from 'node:assert/strict';
import {brokenRefs,decide,due,EVERY_MS,TOPICS,audit,report} from '../tools/git-audit.mjs';
const files={'a.js':'x.src="img/ok.png";y=`<img src="img/miss.webp">`;z="https://h/x.png";w=`${v}.png`','b.css':'.k{background:url("photos/p.webp")} .m{background:url(data:image/png;base64,AA)}'};
const has=new Set(['img/ok.png']);
const br=brokenRefs(Object.keys(files),f=>files[f],p=>has.has(p));
assert.deepEqual(br.map(b=>b.ref).sort(),['img/miss.webp','photos/p.webp'],'only local, missing files; URLs, data: and templates ignored');
assert.equal(decide({id:'t'},[{gap:false}]).status,'ok');
assert.equal(decide({id:'t'},[{gap:true,blocked:true}]).status,'bloqueado','only owner-blocked gaps -> bloqueado');
assert.equal(decide({id:'t'},[{gap:true,blocked:true},{gap:true}]).status,'falta','any gap the AIs can solve -> falta');
const now=Date.parse('2026-12-04T12:00:00Z');
assert.equal(due({now,last:null}),true);assert.equal(due({now,last:{at:new Date(now-EVERY_MS+1000).toISOString()}}),false);
assert.equal(due({now,last:{at:new Date(now-EVERY_MS).toISOString()}}),true,'4 h elapsed');
assert.equal(due({now,last:{at:new Date(now-1000).toISOString()},cycles:3}),true,'3 cycles elapsed');
assert.deepEqual(TOPICS.map(t=>t.id),['redesign','icones','fotos','comissao','escudos','elencos'],'owner topics covered');
// real repository, offline: every topic gets a status and every gap an owner
const x=await audit({token:''});assert.equal(x.prRead,false);
for(const t of x.topics){assert.ok(['ok','falta','bloqueado'].includes(t.status));for(const f of t.facts)if(f.gap)assert.ok(f.owner,t.id+' gap without owner')}
assert.match(report(x),/# Auditoria completa do Git/);
console.log('git-audit ok');
