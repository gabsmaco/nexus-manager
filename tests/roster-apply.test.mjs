// Club rosters follow the registered 2026 lineups; a league season has every participant; a saved career keeps its squad.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),ctx,{filename:f});
run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','tournament-players-data.js','roster-snapshot.js'])run(f);
const D=ctx.window.NEXUS_DATA,before=new Map(D.players.map(p=>[p.id,p.team])),count=D.players.length;
run('roster-apply.js');
for(const f of ['ratings.js','draft-planner.js','team-org-data.js','league-base.js','engine.js'])run(f);
const E=ctx.window.NexusEngine,TP=ctx.window.NEXUS_TOURNAMENT_PLAYERS,S=ctx.window.NexusRosterSnapshot;
assert.equal(D.players.length,count,'no player is created');
const at=t=>D.players.filter(p=>p.team===t&&S.ROLES.includes(p.role)).map(p=>p.id);
const teams=new Set(D.teams.map(t=>t.id));
for(const page of Object.keys(TP.pages).filter(p=>/^(CBLOL|LCK|LPL|LEC|LCS|LCP)[/]/.test(p)))for(const t of Object.keys(TP.pages[page].teams))assert.ok(teams.has(t),'participant in the catalogue: '+t);
const pain=at('paiN Gaming');
for(const id of ['Boal','CarioK','Keine','Namiru','Ceos'])assert.ok(pain.includes(id),'paiN has '+id);
assert.ok(at('Dignitas').length>=4&&at('CTBC Flying Oyster').length>=5);
assert.ok([...before].some(([id,t])=>t!==D.players.find(p=>p.id===id).team),'something changed');
// every league: the season has all participants that have players
const size=id=>E.initial(id);
for(const [club,n] of [['paiN Gaming',8],['T1',10],['G2 Esports',10],['Weibo Gaming',12],['Cloud9',8],['GAM Esports',8]]){
 const s=size(club);E.seasonInfo(s);const q=s.season;assert.equal(q.teams.length,n,club+': '+q.teams.length+' times');assert.equal(q.rounds.length,2*(n-1),club);}
// Tier 1 lists exactly the registered participants
const per={};for(const l of Object.values(D.officialLeague))per[l]=(per[l]||0)+1;
assert.equal(['CBLOL','LCK','LPL','LEC','LCS','LCP'].map(l=>per[l]).join(),'8,10,12,10,8,8');
for(const t of ['Briar Cliff University','Golden Lions','Valerion'])assert.equal(D.officialLeague[t],undefined,t);
// the second division of Brazil, and academy registrations never take a player from the main squad
assert.equal(Object.values(D.officialLeague).filter(l=>l==='Circuito Desafiante').length,10);
assert.equal(D.players.find(p=>p.id==='Namiru').team,'paiN Gaming');assert.equal(D.players.find(p=>p.id==='Manel').team,'RED Canids');
console.log('roster-apply: ok');
