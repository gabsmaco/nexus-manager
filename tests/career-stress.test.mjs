// Career stress invariants (tools/career-stress.mjs) on synthetic states: each rule catches its own violation and a
// consistent state passes. The multi-season runs themselves are manual and sequential (mem-guard), not part of this test.
import assert from 'node:assert/strict';
import {check,seedRng} from '../tools/career-stress.mjs';
const base=()=>({team:'LOUD',money:1e6,wins:3,losses:2,roster:['a','b','c','d','e','f'],
 career:{debt:0,contracts:Object.fromEntries('abcdef'.split('').map(id=>[id,{until:3,weekly:1000}])),ownership:{a:'LOUD',x1:'9z',x2:'9z',x3:'9z',x4:'9z',x5:'9z',y1:'Fluxo'}},
 season:{teams:['LOUD','9z','Fluxo'],table:{LOUD:{wins:3,losses:2},'9z':{wins:2,losses:3},Fluxo:{wins:0,losses:0}}}});
const L=['a','b','c','d','e'];
{const r=check(base(),{lineup:L});assert.deepEqual(r.violations,[]);assert.equal(r.metrics.aiRosterMin,1);assert.equal(r.metrics.aiShort,1,'Fluxo has fewer than 5')}
const bad=(fn,re,lineup=L)=>{const a=base();fn(a);const v=check(a,{lineup}).violations;assert.ok(v.some(x=>re.test(x)),re+' -> '+JSON.stringify(v))};
bad(a=>a.roster.push('a'),/repetido/);
bad(a=>{delete a.career.contracts.b},/contrato inválido: b/);
bad(a=>{a.career.ownership.c='9z'},/no elenco e também em 9z/);
bad(()=>{},/5 jogadores distintos/,['a','a','b','c','d']);
bad(()=>{},/fora do elenco: z/,['a','b','c','d','z']);
bad(a=>{a.money=NaN},/dinheiro/);
bad(a=>{a.career.debt=-1},/dívida/);
bad(a=>{delete a.season.table.Fluxo},/tabela com times diferentes/);
bad(a=>{a.season.table.LOUD.wins=-1},/linha inválida/);
bad(a=>{a.career.ownership.q=''},/dono inválido/);
{const r=seedRng(7),s=seedRng(7);assert.equal(r(),s(),'deterministic rng per seed')}
console.log('career-stress ok: invariantes (elenco, contratos, dono único, escalação, dinheiro, dívida, tabela) pegam cada violação');
// E.lineup returns [role, player] pairs; real club sizes override the ownership-only count
{const {lineupIds}=await import('../tools/career-stress.mjs');assert.deepEqual(lineupIds([['top',{id:'a'}],['mid',{id:'b'}]]),['a','b']);
 const r=check(base(),{lineup:[['top',{id:'a'}],['jungle',{id:'b'}],['mid',{id:'c'}],['adc',{id:'d'}],['sup',{id:'e'}]],clubSize:{LOUD:6,'9z':7,Fluxo:5}});
 assert.deepEqual(r.violations,[]);assert.equal(r.metrics.aiShort,0);assert.equal(r.metrics.aiRosterMin,5);console.log('career-stress ok: escalação em pares e elencos reais por clube')}
