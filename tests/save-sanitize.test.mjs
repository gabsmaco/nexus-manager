// Lote S (MSG-137, audit P0-1/P0-2): sanitize() makes a hostile or corrupted save safe without inventing data.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});c.globalThis=c;const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');c.window.NEXUS_DATA=c.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','save-version.js'])run(f);
const E=c.window.NexusEngine,SV=c.window.NexusSaveVersion||c.NexusSaveVersion,{P}=E;assert.equal(typeof SV.sanitize,'function');
const eq=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));const fresh=()=>JSON.parse(JSON.stringify(E.initial()));
const XSS='<img src=x onerror=window.__pwn=1>';
const real=Object.keys(P)[0];
// 1. clean save: nothing changes (idempotent, no false positives)
{const s=fresh(),before=JSON.stringify(s),r=SV.sanitize(s,{P});assert.equal(JSON.stringify(r.save),before);eq(r.changes,[])}
// 2. hostile strings in every numeric field
{const s=fresh();Object.assign(s,{day:XSS,wins:XSS,losses:XSS,coins:XSS,money:XSS,cardWins:XSS,cardLosses:XSS});
 s.sponsors={active:[{days:XSS,expires:XSS,weekly:XSS}],offers:[{days:XSS}]};s.cards=[{rating:XSS},'x',null];s.edits={[real]:{aim:XSS,ok:7}};
 const r=SV.sanitize(s,{P}),t=JSON.stringify(r.save);assert.ok(!t.includes('onerror'),'no hostile string survives in numeric fields: '+t.slice(0,200));
 for(const k of ['day','wins','losses','coins','money','cardWins','cardLosses'])assert.ok(Number.isFinite(r.save[k]),k);
 assert.equal(r.save.day,1);assert.equal(r.save.edits[real].ok,7);assert.equal(r.save.edits[real].aim,undefined);assert.equal(r.save.cards.length,1);assert.equal(r.save.cards[0].rating,0);assert.ok(r.changes.length>0)}
// 3. limits: a huge day cannot hang the loops that walk to it; negatives and infinities
{const s=fresh();Object.assign(s,{day:1e15,wins:-5,losses:Infinity,coins:-1,money:-1e30});const r=SV.sanitize(s,{P}).save;
 assert.equal(r.day,20000);assert.equal(r.wins,0);assert.equal(r.losses,0);assert.equal(r.coins,0);assert.equal(r.money,-1e12)}
// 4. ids that do not exist, duplicates, lineup pointing nowhere, edits and contracts of ghosts
{const s=fresh();s.roster=[real,real,'fantasma-1',42,null];s.lineup={top:'fantasma-2',mid:real,sup:7};s.edits={'fantasma-3':{aim:1}};s.career.contracts={'fantasma-4':{until:5},[real]:{until:'x',weekly:1,signed:2}};
 const r=SV.sanitize(s,{P}).save;eq(r.roster,[real]);eq(r.lineup,{mid:real});eq(r.edits,{});assert.ok(!('fantasma-4' in r.career.contracts));assert.equal(r.career.contracts[real].until,0)}
// 5. staff: missing weekly must not become NaN money, a negative one must not give money
{const s=fresh();s.staff={hired:{coach:{id:'a',role:'coach',skill:50},analyst:{id:'b',role:'analyst',skill:50,weekly:-9999},x:'lixo',mid:{id:'c',role:'x',skill:1,weekly:1e12}}};
 const h=SV.sanitize(s,{P}).save.staff.hired;assert.equal(h.coach.weekly,0);assert.equal(h.analyst.weekly,0);assert.equal(h.x,undefined);assert.equal(h.mid.weekly,1e8)}
// 6. wrong list shapes are reset, not trusted
{const s=fresh();s.history='texto';s.fixtures={a:1};s.log=7;s.sponsors={active:'x',offers:{}};const r=SV.sanitize(s,{P}).save;for(const k of ['history','fixtures','log'])assert.ok(Array.isArray(r[k]),k);eq(r.sponsors.active,[])}
// 7. idempotent: the second pass reports nothing
{const s=fresh();Object.assign(s,{day:XSS,coins:Infinity});s.roster=['fantasma'];const a=SV.sanitize(s,{P});const b=SV.sanitize(a.save,{P});eq(b.changes,[])}
// 8. an old save without the new fields still opens (no invented fields)
{const s=fresh();delete s.cardWins;delete s.cardLosses;delete s.coins;const r=SV.sanitize(s,{P});assert.ok(!('coins' in r.save));eq(r.changes,[])}
console.log('save-sanitize: ok');
// Review of the chat (Lote S): a player missing from the data is SEPARATED (s.missing) instead of erased; Sandbox opens identical; time to sanitize a big save
{const s=fresh();s.roster=[real,'Jogador-que-saiu-da-base'];const r=SV.sanitize(s,{P});eq(r.save.roster,[real]);eq(r.save.missing,['Jogador-que-saiu-da-base']);assert.ok(r.changes.some(m=>m.includes('Jogador-que-saiu-da-base')),'o aviso diz quem foi separado');
 const again=SV.sanitize(r.save,{P});eq(again.changes,[]);eq(again.save.missing,['Jogador-que-saiu-da-base'],'idempotente, sem duplicar');
 const h=fresh();h.roster=['<b>x</b>'];assert.ok(!SV.sanitize(h,{P}).changes.join().includes('<'),'o aviso nao carrega HTML do save')}
{const s=fresh();s.sandbox=true;s.money=2500000;s.coins=1500;const before=JSON.stringify(s),r=SV.sanitize(JSON.parse(JSON.stringify(s)),{P});assert.equal(JSON.stringify(r.save),before,'save em Sandbox abre igual');eq(r.changes,[]);
 const viaJson=JSON.parse(JSON.stringify({...s,money:Infinity}));assert.equal(viaJson.money,null,'JSON nao guarda Infinity');const q=SV.sanitize(viaJson,{P}).save;assert.equal(q.sandbox,true);assert.equal(q.money,0)}
{const s=fresh();s.day=19999;const t0=Date.now();for(let i=0;i<200;i++)SV.sanitize(JSON.parse(JSON.stringify(s)),{P});const ms=(Date.now()-t0)/200;console.log('sanitize com day 19999: '+ms.toFixed(2)+' ms por save');assert.ok(ms<50)}
console.log('save-sanitize (revisao do chat): ok');
