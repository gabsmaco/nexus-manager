// Visual batch (2026-12-04): staff portrait identity rule, audit counts, and opponents built from documented rosters.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {staffPortraits,audit,loadData,packNames,lpStaffMap,readLpProv} from '../tools/visual-audit.mjs';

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
 assert.equal(a.staffMap['lp:tockers'],'photos/tockers.webp');
 // Leaguepedia staff photos: map derived only from the versioned provenance, only staff with a downloaded file
 assert.equal(JSON.stringify(ctx.window.NEXUS_STAFF_PHOTOS_LP||{}),JSON.stringify(lpStaffMap(readLpProv())),'staff-photos.js desatualizado (LP)');
 assert.deepEqual(lpStaffMap({items:{a:{kind:'staff',id:'lp:x',file:'x.png',dest:'photos/staff-x.webp'},b:{kind:'staff',id:'lp:y',dest:'photos/staff-y.webp'},c:{kind:'crest',id:'T1',file:'t.png',dest:'logos/t1.webp'},d:{kind:'staff',id:'lp:z',file:'z.png',dest:'../evil.webp'}}}),{'lp:x':'photos/staff-x.webp'})}

// 3. opponents: clubOf accepts an id or a player object (an object once made every club look empty and filled
//    matches with "Reserva IA"); explicit ownership (null included) wins; a complete opponent fields no synthetic id
{const c=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js')])vm.runInContext(readFileSync(f,'utf8'),c);c.window.NEXUS_DATA=c.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','ratings.js','draft-planner.js','engine.js'])vm.runInContext(readFileSync(f,'utf8'),c);
 const E=c.window.NexusEngine,s=E.initial('KT Rolster'),R=['top','jungle','mid','adc','sup'];
 const p=E.D.players.find(x=>x.team==='T1'&&R.includes(x.role));assert.equal(E.clubOf(s,p.id),'T1');assert.equal(E.clubOf(s,p),'T1','aceita objeto ou id');
 const o=E.next(s);const ep=Object.values(E.draftTools.enemyPlayers(s));
 assert.equal(new Set(E.D.players.filter(x=>E.clubOf(s,x)===o.id&&R.includes(x.role)).map(x=>x.role)).size,5,'adversário de teste completo no catálogo');
 assert.equal(ep.filter(x=>String(x.id).startsWith('ai-')).length,0,'nenhum id sintético contra adversário completo');
 assert.ok(ep.every(x=>E.clubOf(s,x)===o.id),'todos os escalados pertencem ao adversário');
 // a transfer recorded in the save moves the player: he no longer plays for the old club
 const other=E.D.teams.find(t=>t.id!==o.id&&t.id!==s.team&&t.region===E.T[o.id].region).id;
 s.career.ownership[ep[0].id]=other;assert.equal(E.clubOf(s,ep[0]),other);assert.ok(!Object.values(E.draftTools.enemyPlayers(s)).some(x=>x.id===ep[0].id))}
console.log('visual-audit ok');
