// Alternating tournament draft: order, legality, AI behaviour, lock into the match, saves, Fearless.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const roles=['top','jungle','mid','adc','sup'];
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function load(real){
 const ctx=vm.createContext({window:{},console});
 const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');
 if(real){run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;}
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js'])run(f);
 return ctx.window.NexusEngine;
}
const clone=o=>JSON.parse(JSON.stringify(o));
const E=load(true);
function career(){const s=E.initial('paiN Gaming');if(E.lineup(s).length<5)E.autoLine(s);assert.equal(E.lineup(s).length,5);return s}

// Official order: 6 bans, 6 picks, 4 bans, 4 picks; 5 bans and 5 picks per side; first pick goes to blue.
{
 const o=E.DRAFT_ORDER;assert.equal(o.length,20);
 assert.equal(o.map(x=>x.type[0]).join(''),'bbbbbbppppppbbbbpppp');
 assert.equal(o.map(x=>x.side[0]).join(''),'brbrbrbrrbbrrbrbrbbr');
 for(const side of ['blue','red'])for(const type of ['ban','pick'])assert.equal(o.filter(x=>x.side===side&&x.type===type).length,5);
}

function checkFinished(s,side,used=[]){
 const i=E.phaseInfo(s);assert.ok(i.done);
 const all=[...i.bans.blue,...i.bans.red,...i.picks.blue.map(p=>p.key),...i.picks.red.map(p=>p.key)];
 assert.equal(all.length,20);assert.equal(new Set(all).size,20,'no champion banned or picked twice');
 for(const k of used)assert.ok(!all.includes(k),'Fearless champion '+k+' reused');
 for(const team of ['blue','red']){
  assert.equal(i.picks[team].length,5);assert.equal(new Set(i.picks[team].map(p=>p.role)).size,5,'one pick per role');
  for(const p of i.picks[team])assert.ok(E.D.champions.find(c=>c.key===p.key).roles.includes(p.role),p.key+' cannot play '+p.role);
 }
 // The log must follow the official order exactly.
 assert.equal(i.log.map(x=>x.side[0]+x.type[0]).join(','),E.DRAFT_ORDER.map(x=>x.side[0]+x.type[0]).join(','));
 const mine=Object.fromEntries(i.picks[side].map(p=>[p.role,p.key]));
 for(const r of roles)assert.equal(s.draft[r],mine[r]);
}

// Both sides, automatic play, then the match uses exactly the locked enemy composition.
for(const side of ['blue','red']){
 const s=career();
 assert.equal(E.phaseStart(s,side),'');
 const i0=E.phaseInfo(s);
 assert.equal(i0.yourTurn,true,'AI plays until the user turn');
 assert.equal(i0.step,side==='blue'?0:1);
 assert.equal(E.phaseAuto(s),'');
 checkFinished(s,side);
 const enemy=E.phaseInfo(s).picks[side==='blue'?'red':'blue'];
 const locked=Object.fromEntries(enemy.map(p=>[p.role,p.key]));
 assert.equal(JSON.stringify(E.enemyDraft(s)),JSON.stringify(locked));
 const t=clone(s),r=E.simulate(t,false,seed(5));assert.ok(!r.error,r.error);
 assert.equal(r.draftMode,'alternado');
 for(const k of roles)assert.equal(r.report.enemyDraft[k],locked[k],'match must use the drafted enemy pick for '+k);
 assert.equal(t.phase,undefined,'phase cleared after the game');
}

// Illegal actions are refused and change nothing.
{
 const s=career();E.phaseStart(s,'red');                       // blue (AI) banned first
 const i=E.phaseInfo(s),banned=i.bans.blue[0],snap=JSON.stringify(s.phase);
 assert.equal(E.phaseAct(s,banned),'Campeão indisponível.');
 assert.equal(E.phaseAct(s,'NoSuchChamp'),'Campeão desconhecido.');
 assert.equal(JSON.stringify(s.phase),snap);
 assert.ok(E.simulate(s,false,seed(1)).error.includes('Termine o draft'),'cannot play mid-draft');
 // Advance to the user's first pick and try a wrong role.
 while(E.phaseInfo(s).type==='ban')assert.equal(E.phaseAct(s,E.phaseSuggest(s).key),'');
 const info=E.phaseInfo(s);assert.equal(info.type,'pick');
 const adcOnly=E.D.champions.find(c=>c.roles.length===1&&c.roles[0]==='adc'&&info.available.includes(c.key));
 assert.match(E.phaseAct(s,adcOnly.key,'top'),/não joga nessa posição/);
 assert.equal(E.phaseAct(s,adcOnly.key,'adc'),'');
 const again=E.phaseInfo(s);
 if(again.yourTurn&&again.type==='pick'){const c=E.D.champions.find(c=>c.roles.includes('adc')&&again.available.includes(c.key));assert.equal(E.phaseAct(s,c.key,'adc'),'Escolha uma posição ainda aberta.');}
 // Mid-draft save round-trip continues identically.
 const a=clone(s),b=clone(s);E.phaseAuto(a);E.phaseAuto(b);assert.equal(JSON.stringify(a.phase),JSON.stringify(b.phase));
 checkFinished(a,'red');
 // Corrupted phase is discarded, not trusted.
 const c=clone(s);c.phase.picks.red.push({key:'Hack',role:'x'});assert.equal(E.phaseInfo(c),null);
}

// AI behaviour: first-phase bans target the opponent's comfort champions.
{
 const s=career();E.phaseStart(s,'red');
 const ban=E.phaseInfo(s).bans.blue[0],lineup=Object.fromEntries(E.lineup(s));
 const pools=roles.flatMap(r=>(lineup[r].pool||[]).slice(0,5).map(x=>x[0]));
 const name=E.D.champions.find(c=>c.key===ban).name;
 assert.ok(pools.includes(name),'AI first ban '+name+' should be one of the user starters\' top-5 pool champions');
}

// Editing the draft after the phase drops the lock and falls back to the legacy planner.
{
 const s=career();E.phaseStart(s,'blue');E.phaseAuto(s);
 const i=E.phaseInfo(s),alt=E.D.champions.find(c=>c.roles.includes('top')&&i.available.includes(c.key));
 s.draft.top=alt.key;
 const r=E.simulate(clone(s),false,seed(2));assert.ok(!r.error,r.error);assert.equal(r.draftMode,undefined);
}

// Full Fearless BO5 drafted step by step: no champion reused across the series.
{
 let s=career();const opp=E.seasonInfo(s).standings.map(x=>x.id).find(id=>id!==s.team);
 s.season.phase='playoffs';s.season.playoffs={stage:'final',qualified:[s.team,opp],series:[{a:s.team,b:opp,stage:'final',bestOf:5,scoreA:0,scoreB:0,winner:null}],champion:null};
 s.fearless=true;s.used=[];
 const used=[];
 for(let g=0;g<5&&!s.season.playoffs.series[0].winner;g++){
  const side=g%2?'red':'blue';
  assert.equal(E.phaseStart(s,side),'');assert.equal(E.phaseAuto(s),'');checkFinished(s,side,used);
  const i=E.phaseInfo(s);used.push(...i.picks.blue.map(p=>p.key),...i.picks.red.map(p=>p.key));
  const r=E.simulate(s,false,seed(77+g));assert.ok(!r.error,r.error);
  if(!s.season.playoffs.series[0].winner)assert.equal(new Set(s.used).size,used.length,'Fearless pool tracks every drafted pick');
 }
 assert.ok(s.season.playoffs.series[0].winner);
}

// Determinism of the whole draft.
{const a=career(),b=career();E.phaseStart(a,'blue');E.phaseAuto(a);E.phaseStart(b,'blue');E.phaseAuto(b);assert.equal(JSON.stringify(a.phase),JSON.stringify(b.phase));}
// Composition read: empty before any pick; with five picks it matches the champions' own traits and damage types.
{const s=career();E.phaseStart(s,'blue');assert.equal(E.phaseComp(s).map(c=>c.side+':'+c.picks+':'+c.damage+':'+c.missing.length).join(' '),'blue:0:null:0 red:0:null:0');
 E.phaseAuto(s);
 for(const c of E.phaseComp(s)){const cs=s.phase.picks[c.side].map(p=>E.D.champions.find(x=>x.key===p.key));
  assert.equal(c.picks,5);assert.equal(c.damage==='dano misto',cs.some(x=>x.dmg==='AP')&&cs.some(x=>x.dmg==='AD'));
  assert.equal(c.missing.includes('linha de frente'),!cs.some(x=>x.traits.frontline>=6));
  assert.equal(c.missing.includes('iniciação'),!cs.some(x=>x.traits.engage>=6));}}
console.log('NEXUS: draft alternado — ordem oficial, legalidade, IA de bans, lock na partida, saves, Fearless BO5 e determinismo OK');
