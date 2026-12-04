// v1-temporada (go/no-go BETA, 7397457042): a full season in 3 seeds x 3 clubs of different leagues runs without
// blocking: preseason -> league -> playoffs -> offseason/market -> new season, through the same calendar steps as
// manual play (E.advance, delegated training and lineup, inbox loaded). Integrity checked after each run.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function seed(n){return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
const ctx=vm.createContext({window:{},console});
const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js','career-growth.js','draft-phase.js','match-report.js','inbox.js','sim-long.js'])run(f);
const E=ctx.window.NexusEngine,D=ctx.window.NEXUS_DATA;
// three clubs from three different leagues (stable choice: first club of each league, by id)
const byLeague=new Map();for(const t of [...D.teams].sort((a,b)=>a.id<b.id?-1:1)){const lg=t.league||t.region;if(lg&&!byLeague.has(lg))byLeague.set(lg,t.id)}
const clubs=['LOUD',...[...byLeague.values()].filter(id=>id!=='LOUD')].slice(0,3);
assert.equal(clubs.length,3,'three clubs');
const t0=Date.now();let runs=0;
for(const club of clubs)for(const sd of [11,22,33]){
 const s=E.initial(club);E.autoLine(s);E.delegate(s,'training','staff');E.delegate(s,'lineup','staff');
 for(const k of ['choices','sponsor','playoffs','seasonEnd'])E.setStop(s,k,false);
 const n0=E.seasonInfo(s).number,ids0=new Set(D.players.map(p=>p.id));
 const out=E.advance(s,{mode:'years',years:1},seed(sd*97+club.length));
 const tag=club+'/'+sd;
 assert.equal(out.stopped,'done',tag+': '+out.stopped+' '+out.detail);assert.equal(out.seasons,1,tag);
 assert.equal(E.seasonInfo(s).number,n0+1,tag+': new season started');assert.ok(out.played>0,tag+': matches played');
 // integrity
 assert.ok(Number.isFinite(s.money)&&s.money>=0||s.sandbox,tag+': money');
 assert.equal(new Set(s.roster).size,s.roster.length,tag+': no duplicate players');
 assert.ok(s.roster.every(id=>ids0.has(id)||String(id).startsWith('ac-')||String(id).startsWith('pn-')||E.P?.[id]),tag+': roster ids known');
 assert.ok(E.lineup(s).length>=5||(E.autoLine(s),E.lineup(s).length===5),tag+': lineup can be completed');
 const json=JSON.stringify(s);assert.ok(json.length<5*1024*1024*0.6,tag+': save size '+json.length);
 assert.deepEqual(JSON.parse(json).team,club);
 runs++;
}
console.log('v1-temporada: '+runs+' temporadas completas (3 clubes x 3 seeds: '+clubs.join(', ')+') em '+Math.round((Date.now()-t0)/1000)+' s');
