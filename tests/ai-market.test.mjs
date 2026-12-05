import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({window:{},console});
for(const f of ['data.js','engine.js'])vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
const E=ctx.window.NexusEngine;
const players=[
{id:'own',team:'USER',role:'top',rating:99},{id:'protected',team:null,role:'mid',rating:99},
{id:'star',team:'A',role:'top',rating:90},{id:'reserve',team:'A',role:'top',rating:82},
{id:'weak',team:'B',role:'top',rating:60},{id:'free',team:null,role:'jungle',rating:80},
{id:'outside',team:'OUT',role:'mid',rating:99}];
function run(){const ownership={},budgets={A:200000,B:200000};const moves=E.planAiMarket({players,clubs:['USER','A','B'],user:'USER',protectedIds:['own','protected'],ownership,budgets,rating:p=>p.rating,price:()=>100000});return {ownership,budgets,moves}}
const a=run(),b=run();assert.equal(JSON.stringify(a),JSON.stringify(b));
assert.equal(a.ownership.reserve,'B');assert.equal(a.ownership.free,'A');
for(const id of ['own','protected','star','outside'])assert.equal(a.ownership[id],undefined);
assert.equal(a.budgets.A,275000);assert.equal(a.budgets.B,100000);
assert.equal(new Set(a.moves.map(m=>m.id)).size,a.moves.length);
const s=E.initial();const roster=JSON.stringify(s.roster),money=s.money;
const club=s.season.teams.find(t=>t!==s.team);assert.ok(club);
const victim=E.D.players.find(p=>p.team===club&&p.role==='top');assert.ok(victim);
s.career.ownership[victim.id]=null;
const moves=E.aiMarket(s,2);assert.ok(moves.length>0);
assert.equal(JSON.stringify(s.roster),roster);assert.equal(s.money,money);
assert.ok(moves.every(m=>E.clubOf(s,m.id)===m.to&&m.to!==s.team));
const snapshot=JSON.stringify(s);assert.equal(E.aiMarket(s,2).length,0);assert.equal(JSON.stringify(s),snapshot);
const reload=JSON.parse(snapshot);assert.equal(JSON.stringify(E.marketNews(reload)),JSON.stringify(E.marketNews(s)));
console.log('NEXUS: mercado IA, orçamento, proteção de elenco, determinismo e persistência OK');
