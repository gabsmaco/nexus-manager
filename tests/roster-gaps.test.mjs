// elenco-0-dados: remaining roster gaps per league, and the incremental path for registered players missing from the
// catalogue (a Leaguepedia profile collected with sync_leaguepedia.py --new-player is added by the adapter as "lp:<page>"
// and then fills the registered position). Nothing inferred: no birthdate means no age; unknown teams stay null.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {gaps,report,loadAll} from '../tools/roster-gaps.mjs';
// 1. real data: every collected page is reported; totals add up; each missing player is a real registration
{const all=loadAll(),g=gaps(all);const pages=Object.keys(all.data.pages);assert.equal(g.length,pages.length);
 for(const x of g){assert.ok(!x.error,x.error);assert.equal(x.complete+x.incomplete.length,x.teams);
  for(const m of x.missing)assert.ok(all.data.pages[x.page].teams[m.team].some(r=>r.player===m.player&&r.role===m.role),'inscrição inexistente: '+m.player)}
 const md=report(g,'2026-12-04');assert.match(md,/não é elenco 2027/);assert.match(md,/Nada foi inferido/);for(const x of g)assert.ok(md.includes(x.page))}
// 2. a new profile joins the catalogue through the adapter and fills the registered position, with facts only
{const c=vm.createContext({window:{}});
 const base={players:[{id:'Alpha',name:'Alpha',role:'top',team:'Team X'},{id:'Beta',name:'Beta',role:'jungle',team:'Team X'},{id:'Gamma',name:'Gamma',role:'mid',team:'Team X'},{id:'Delta',name:'Delta',role:'sup',team:'Team X'}],teams:[{id:'Team X',name:'Team X',region:'Brazil'}]};
 c.window.NEXUS_DATA=base;
 c.window.NEXUS_LEAGUEPEDIA={source:'fixture',retrievedAt:'2026-12-04',profiles:[{OverviewPage:'Newbie (Test Person)',ID:'Newbie',Role:'Bot',Team:'Team X',Birthdate:'',Country:'Brazil'}],history:{},teams:[],images:{}};
 for(const f of ['leaguepedia-adapter.js','roster-snapshot.js'])vm.runInContext(readFileSync(f,'utf8'),c);
 const added=base.players.find(p=>p.id==='lp:Newbie (Test Person)');assert.ok(added,'perfil novo adicionado');
 assert.equal(added.role,'adc');assert.equal(added.team,'Team X');assert.equal(added.birthdate,null,'sem birthdate: nada estimado');assert.equal(added.age,undefined);
 const data={pages:{'L/2026/S2':{collected:'2026-12-04',teams:{'Team X':[{player:'Alpha',role:'top'},{player:'Beta',role:'jungle'},{player:'Gamma',role:'mid'},{player:'Newbie (Test Person)',role:'adc'},{player:'Delta',role:'sup'},{player:'Ghost',role:'sup'}]}}}};
 const r=c.window.NexusRosterSnapshot.fromRegistrations(base.players,data,'L/2026/S2');
 assert.equal(r.complete,1);assert.equal(r.teams['Team X'].lineup.adc,'lp:Newbie (Test Person)');
 assert.equal(JSON.stringify(r.missing),JSON.stringify([{team:'Team X',player:'Ghost',role:'sup'}]),'quem não está no catálogo continua listado, nunca substituído')}
// 3. collection status comes only from the snapshot
{const {status}=await import('../tools/roster-gaps.mjs');const lp={profiles:[{OverviewPage:'R',IsRetired:'1'},{OverviewPage:'A',IsRetired:'0'}],attempted:['R','A','X']};
 assert.match(status(lp,'R'),/aposentado/);assert.equal(status(lp,'A'),'perfil coletado');assert.match(status(lp,'X'),/título exato/);assert.equal(status(lp,'Y'),'ainda não coletado')}
console.log('roster-gaps ok');
