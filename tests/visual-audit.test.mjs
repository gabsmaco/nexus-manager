// Visual batch (2026-12-04): staff portrait identity rule, audit counts, and opponents built from documented rosters.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {staffPortraits,audit,loadData,packNames} from '../tools/visual-audit.mjs';

// 1. identity rule: same nickname is not enough; a shared team or region is required
{const D={players:[{id:'Tockers',team:'paiN Gaming',region:'Brazil',history:[{team:'INTZ'}],localPhotoPath:'photos/tockers.webp'},{id:'Djoko',team:'X',region:'Korea',localPhotoPath:'photos/djoko.webp'}],teams:[]};
 const S={people:{a:{id:'lp:tockers',nick:'Tockers',region:'Brazil',history:[{team:'INTZ'}]},b:{id:'lp:djoko',nick:'Djoko',region:'Brazil',history:[{team:'Y'}]},c:{id:'lp:ghost',nick:'Nobody'}}};
 const r=staffPortraits(D,S,['photos/tockers.webp','photos/djoko.webp']);
 assert.deepEqual(r.map,{'lp:tockers':'photos/tockers.webp'});assert.deepEqual(r.ambiguous,['lp:djoko']);
 // a missing file is never mapped
 assert.deepEqual(staffPortraits(D,S,[]).map,{})}

// 2. audit on the real catalogue: no broken paths, no identity mismatches, generated staff map matches the rule
{const {D,S}=loadData();const files=packNames(readFileSync('nexus-portraits.zip'));const a=audit({D,S,files});
 const tot=k=>Object.values(a.players).reduce((s,r)=>s+r[k],0);
 assert.equal(tot('total'),D.players.length);assert.equal(tot('broken'),0);assert.equal(a.mismatch.length,0);
 const ctx={window:{}};vm.runInNewContext(readFileSync('staff-photos.js','utf8'),ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.NEXUS_STAFF_PHOTOS)),a.staffMap,'staff-photos.js desatualizado: rode node tools/visual-audit.mjs --write');
 assert.equal(a.staffMap['lp:tockers'],'photos/tockers.webp')}

// 3. opponents: an offseason player with team:null belongs to the club through its documented roster list
{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js'])vm.runInContext(readFileSync(f,'utf8'),c);
 const E=c.window.NexusEngine,s=E.initial('LOUD');
 const t=E.D.teams.find(t=>(t.roster||[]).some(id=>E.P[id]&&!E.P[id].team));
 if(t){const id=t.roster.find(id=>E.P[id]&&!E.P[id].team);assert.equal(E.clubOf(s,id),t.id);assert.equal(E.clubOf(s,E.P[id]),t.id,'aceita objeto ou id')}
 // ownership still wins over the roster list
 const any=E.D.players.find(p=>p.team);s.career.ownership[any.id]=null;assert.equal(E.clubOf(s,any.id),null)}
console.log('visual-audit ok');
