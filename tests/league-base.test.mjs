// League participation (P1 competitive integrity): reproduces Juventus Gaming White inside the CBLOL with the old
// alphabetical selection, then checks the versioned rule: Tier 1 only with documented participants, other teams in a
// labelled simulated access division, unknown regions unchanged, data validated, deterministic.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function load(withLeagues){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 if(withLeagues){run('team-org-data.js');run('league-base.js')}
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js'])run(f);
 return {E:ctx.window.NexusEngine,L:ctx.window.NexusLeagues};
}
const J=o=>JSON.parse(JSON.stringify(o));
const {E,L}=load(true),old=load(false).E;
const CBLOL=new Set(L.LEAGUES.CBLOL.seasons['2026'].teams);
// 1. Reproduction: without the rule, a Tier 2 squad sorted alphabetically enters the paiN Gaming league.
{const s=old.initial('paiN Gaming');assert.ok(s.season.teams.some(id=>!CBLOL.has(id)),'old selection mixes tiers');
 assert.ok(s.season.teams.includes('Juventus Gaming White'),'reproduces the reported case');}
// 2. Tier 1 team: every opponent is a documented CBLOL participant; label and basis recorded.
{const s=E.initial('paiN Gaming');assert.ok(s.season.teams.length>=2);assert.ok(s.season.teams.every(id=>CBLOL.has(id)),'only CBLOL teams');
 assert.ok(!s.season.teams.includes('Juventus Gaming White'));assert.deepEqual(J({...s.season.league,absent:undefined}),{name:'CBLOL',tier:1,basis:'2026',status:'NAO_VERIFICADO'});assert.ok(s.season.teams.length>=5,'enough documented teams: '+s.season.teams.length);
 for(const g of ['CNB Legends','PaiN Legends','Ilha das Lendas','Sucata'])assert.ok(!CBLOL.has(g),'showmatch guest is not a participant: '+g);
 assert.equal(L.tier1('Brazil').year,'2026','PENDENTE 2027 never used to build a season');assert.equal(L.pending('Brazil')[0].year,'2027');
 assert.equal(new Set(s.season.teams).size,s.season.teams.length,'no duplicated club');}
// 3. Non-Tier-1 team (the reported squad): simulated access division, never with CBLOL teams; Academy not promoted.
{const s=E.initial('Juventus Gaming White');assert.equal(s.season.league.tier,2);assert.equal(s.season.league.name,L.ACCESS);
 assert.ok(s.season.teams.filter(id=>id!=='Juventus Gaming White').every(id=>!CBLOL.has(id)),'no Tier 1 opponent');
 const a=E.initial('Vivo Keyd Stars Academy');assert.equal(a.season.league.tier,2,'Academy is not a Tier 1 participant');}
// 4. Unknown region: previous behaviour kept (pick returns null).
assert.equal(L.pick('Oceania','X',['A','B']),null);
{const p=L.pick('Brazil','paiN Gaming',['FURIA'],['FURIA','LOUD','Juventus Gaming White']);assert.deepEqual(J(p.teams),['FURIA','LOUD'],'documented teams with partial rosters play; Tier 2 never');assert.ok(p.absent.includes('RED Canids')&&!p.absent.includes('LOUD'),'absent participants reported, not replaced');}
// 5. Data validation: shipped data valid; duplicates and missing sources rejected.
assert.deepEqual(J(L.validate()),[]);
assert.ok(L.validate({X:{region:'R',tier:1,seasons:{'2026':{teams:['A','A'],source:{url:'https://x',published:'2026-01-01'}}}}}).some(e=>/repetida/.test(e)));
assert.ok(L.validate({X:{region:'R',tier:1,seasons:{'2026':{teams:['A'],source:{url:'http://x'}}}}}).some(e=>/fonte/.test(e)));
// 6. Deterministic and save-compatible: same input, same season; an existing season is not rebuilt.
{assert.deepEqual(J(E.initial('paiN Gaming').season.teams),J(E.initial('paiN Gaming').season.teams));
 const s=old.initial('paiN Gaming'),before=J(s.season.teams);E.seasonInfo(s);assert.deepEqual(J(s.season.teams),before,'season in progress untouched');}
// 7. Other regions (request 2): Tier 1 teams meet only their documented league; absent names reported.
for(const [team,lg] of [['T1','LCK'],['G2 Esports','LEC'],['Bilibili Gaming','LPL'],['Cloud9','LCS'],['GAM Esports','LCP']]){const s=E.initial(team),set=new Set(L.LEAGUES[lg].seasons['2026'].teams);
 assert.equal(s.season.league.name,lg,team);assert.ok(s.season.teams.length>=4,team+' has a league');assert.ok(s.season.teams.every(id=>set.has(id)),team+': only '+lg+' teams');}
assert.ok(E.initial('Cloud9').season.league.absent.includes('Dignitas'),'missing catalogue name reported as absent');
assert.equal(E.initial('T1 Esports Academy').season.league.tier,2,'Korean Academy plays the access division');
// 8. International events: documented participation only; showmatch teams excluded.
{const ap=J(L.appearances('Karmine Corp'));assert.deepEqual(ap.map(x=>x.event+':'+x.stages.join('/')),['MSI:Evento','Worlds:Play-In/Main Event']);
 assert.deepEqual(J(L.appearances('LOUD')).map(x=>x.event),['First Stand']);assert.deepEqual(J(L.appearances('Juventus Gaming White')),[]);
 assert.ok(!JSON.stringify(L.INTERNATIONAL).includes('MSI 2026)'),'showmatch teams are not participants');
 for(const e of L.INTERNATIONAL['2026']){assert.ok(e.source.url.startsWith('https://lol.fandom.com/wiki/'),e.name);for(const t of Object.values(e.stages))assert.equal(new Set(t).size,t.length,e.name)}}
// 9. Academy links only from a shared documented organisation; disbanded teams leave the access division.
{const A=J(L.academies());assert.ok(A.some(x=>x.main==='T1'&&x.academy==='T1 Esports Academy'),'T1 Academy documented');
 assert.deepEqual(J(L.academyOf('Nongshim RedForce')),['Nongshim Esports Academy']);assert.equal(L.mainOf('MVK Esports Academy'),'MVK Esports');
 assert.equal(L.mainOf('paiN Gaming Academy'),null,'no documented organisation: no link, never from the name');
 assert.ok(A.every(x=>x.main!==x.academy&&!L.tier1('Korea').teams.includes(x.academy)),'an Academy is never a Tier 1 participant');
 assert.equal(L.status('Vivo Keyd Stars Academy').disbanded,true);assert.equal(L.status('Equipe Inexistente'),null);
 const p=L.pick('Brazil','Juventus Gaming White',['Juventus Gaming White','Vivo Keyd Stars Academy','INTZ']);assert.ok(!p.teams.includes('Vivo Keyd Stars Academy'),'disbanded excluded');assert.ok(p.teams.includes('INTZ'));}
console.log('league-base ok');
