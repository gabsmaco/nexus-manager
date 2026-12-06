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
// Demo pool (4 champions/role): auto draft must finish instead of banning a role out of existence.
{const D=load(false),s=D.initial('Nexus Prime');assert.equal(D.lineup(s).length,5);
 assert.equal(D.phaseStart(s,'blue'),'');assert.equal(D.phaseAuto(s),'','demo draft completes');
 const i=D.phaseInfo(s);assert.ok(i.done);assert.equal(new Set([...i.bans.blue,...i.bans.red,...i.picks.blue.map(p=>p.key),...i.picks.red.map(p=>p.key)]).size,20)}
// Bipartite matching (ChatGPT 7453481050): a flex champion disputed by TOP/MID passes a per-role headcount
// (TOP has flex+top-only, MID has flex) but cannot fill both slots. Picking/banning into that dead end is
// refused everywhere (act/recommend/suggest/info); the legal path still completes the draft.
{
 const champs=E.D.champions;
 const flex=champs.find(c=>c.roles.includes('top')&&c.roles.includes('mid'));
 const topOnly=champs.find(c=>c.key!==flex.key&&c.roles.includes('top')&&!c.roles.includes('mid'));
 assert.ok(flex&&topOnly,'catalogue has a TOP/MID flex and a top-only champion');
 const used=new Set([flex.key,topOnly.key]);
 const pickFor=r=>{const c=champs.find(x=>x.roles.includes(r)&&!used.has(x.key));used.add(c.key);return {key:c.key,role:r}};
 const bluePicks=['jungle','adc','sup'].map(pickFor);            // blue still owes TOP + MID
 const redPicks=['top','jungle','mid','adc'].map(pickFor);       // red still owes SUP
 const bans=champs.filter(c=>(c.roles.includes('top')||c.roles.includes('mid'))&&!used.has(c.key)).map(c=>c.key);
 const setup=step=>{const s=career();s.phase={version:1,side:'blue',step,bans:{blue:bans.slice(),red:[]},
   picks:{blue:clone(bluePicks),red:clone(redPicks)},log:[]};s.draft={};s.bans=[];return s};
 // Ban step (15 = blue ban): banning the top-only champion leaves flex alone for TOP+MID -> illegal,
 // even though each role still shows one candidate. A spare SUP ban stays legal.
 {const s=setup(15),snap=JSON.stringify(s.phase);
  assert.match(E.phaseAct(s,topOnly.key),/Banimento ilegal/);
  assert.equal(JSON.stringify(s.phase),snap,'illegal ban changes nothing');
  const info=E.phaseInfo(s);
  assert.ok(!info.legalAvailable.includes(topOnly.key),'phaseInfo excludes the illegal ban');
  assert.ok(!E.phaseRecommend(s,10).some(r=>r.key===topOnly.key),'recommendations exclude the illegal ban');
  assert.notEqual(E.phaseSuggest(s)?.key,topOnly.key,'suggestion is never the illegal ban');
  const spare=champs.find(c=>c.roles.includes('sup')&&info.legalAvailable.includes(c.key));
  assert.ok(spare,'a spare champion can still be banned');}
 // Pick steps (17/18 = blue picks, 19 = red pick): flex on TOP strands MID -> illegal; top-only then flex completes.
 {const s=setup(17),snap=JSON.stringify(s.phase);
  assert.match(E.phaseAct(s,flex.key,'top'),/Pick ilegal/);
  assert.equal(JSON.stringify(s.phase),snap,'illegal pick changes nothing');
  const info=E.phaseInfo(s);
  assert.ok(!info.legalPicks.some(p=>p.key===flex.key&&p.role==='top'),'phaseInfo excludes flex-on-top');
  assert.ok(info.legalPicks.some(p=>p.key===topOnly.key&&p.role==='top'),'phaseInfo keeps the legal top pick');
  assert.ok(info.legalPicks.some(p=>p.key===flex.key&&p.role==='mid'),'phaseInfo keeps flex on mid');
  assert.ok(!E.phaseRecommend(s,10).some(r=>r.key===flex.key&&r.role==='top'),'recommendations exclude flex-on-top');
  const sug=E.phaseSuggest(s);assert.ok(!(sug.key===flex.key&&sug.role==='top'),'suggestion is never flex-on-top');
  assert.equal(E.phaseAct(s,topOnly.key,'top'),'');
  assert.equal(E.phaseAct(s,flex.key,'mid'),'');                // AI then locks red SUP
  const done=E.phaseInfo(s);assert.ok(done.done,'legal path completes the draft');
  assert.equal(done.picks.blue.length,5);assert.equal(done.picks.red.length,5);
  assert.equal(new Set([...done.picks.blue,...done.picks.red].map(p=>p.key)).size,10,'no duplicated pick');}
 // Catalogue that cannot sustain 10 picks + 10 mandatory bans is reported before starting, state untouched.
 {const s=career();s.fearless=true;s.used=champs.filter(c=>c.roles.includes('mid')).map(c=>c.key);
  assert.match(E.phaseStart(s,'blue'),/Catálogo insuficiente/);
  assert.equal(s.phase,undefined,'infeasible draft never starts');}
}
// Draft UI enables only legal options (ChatGPT 7453677570): bans from legalAvailable, picks from
// legalPicks for the selected role; recommendations always land inside the legal sets, and an empty
// ban recommendation falls back to the validated suggestion instead of leaving the coach/timer stuck.
{
 const ui=readFileSync('ui-draft-phase.js','utf8');
 assert.match(ui,/i\.legalAvailable\|\|i\.available/,'ban grid uses legalAvailable');
 assert.match(ui,/i\.legalPicks\|\|\[\]\)\.filter\(p=>!roleSel\|\|p\.role===roleSel\)/,'pick grid uses legalPicks for the selected role');
 assert.ok(!/new Set\(i\.available\)/.test(ui),'raw available list no longer enables tiles');
 const s=career();assert.equal(E.phaseStart(s,'blue'),'');
 let guard=0,sawBan=false,sawPick=false;
 while(!E.phaseInfo(s).done&&guard++<25){
  const i=E.phaseInfo(s);assert.ok(i.yourTurn);
  const recs=E.phaseRecommend(s,3);
  assert.ok(recs.length,'recommendation never empty on the user turn ('+i.type+' step '+i.step+')');
  if(i.type==='ban'){sawBan=true;for(const r of recs)assert.ok(i.legalAvailable.includes(r.key),'ban recommendation is legal: '+r.key)}
  else{sawPick=true;for(const r of recs)assert.ok(i.legalPicks.some(p=>p.key===r.key&&p.role===r.role),'pick recommendation is legal: '+r.key+'/'+r.role)}
  const sug=E.phaseSuggest(s);assert.ok(sug&&sug.key,'suggestion exists');
  assert.equal(E.phaseAct(s,sug.key,sug.role),'');
 }
 assert.ok(sawBan&&sawPick,'both phases exercised');
 const src=readFileSync('draft-phase.js','utf8');
 assert.match(src,/if\(!out\.length\)\{const k=aiBan\(s,me\);if\(k&&legalBan\(s,q,k\)\)/,'empty ban recommendation uses validated fallback');
}
console.log('NEXUS: draft alternado — ordem oficial, legalidade, IA de bans, lock na partida, saves, Fearless BO5 e determinismo OK');
