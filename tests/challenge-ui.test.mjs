// Weekly challenge screen (owner report 2026-12-07): fight first, result at the end, and the arena gets the challenge's
// own teams, never the career club.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
let handler,opened=null,lived=0;const store={},fields={chTactic:{value:'aggressive'}};
const result={win:false,kills:8,enemy:27,minutes:36,report:{feed:[]},draft:{}};
const ctx=vm.createContext({console,
 window:{NexusEngine:{P:{},D:{players:[]}},NexusChallenges:{KEY:'k',TACTICS:['balanced','aggressive'],migrate:x=>x||{attempts:{}},weekId:()=>'2026-W50',
   scenario:()=>({own:'9z Globant',opp:'T1',goal:'Vença',lineup:{},oppLineup:{}}),play:()=>({...result}),code:()=>'1.2026-W50.aggressive',parse:()=>({})},
  NexusArena:{openExternal:x=>{opened=x;return true},live:()=>{lived++}}},
 localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v}},document:{addEventListener:(t,f)=>{handler=f},getElementById:id=>fields[id]},
 h:String,btn:(label,a)=>`<button data-a="${a}">${label}</button>`,render:()=>{},nav:[],page:'challenges'});
vm.runInContext(readFileSync('ui-challenges.js','utf8'),ctx);
const click=a=>handler({target:{closest:()=>({dataset:{a}})},stopImmediatePropagation(){}}),view=()=>ctx.window.NEXUS_VIEWS.challenges();
click('chplay');
assert.equal(ctx.page,'arena','the fight opens right away');assert.equal(lived,1,'and starts playing');
assert.deepEqual(JSON.parse(JSON.stringify(opened.report.teams)),['9z Globant','T1'],'the arena gets both challenge teams');
assert.ok(!/Derrota|8 × 27/i.test(view()),'no spoiler before the end');assert.ok(view().includes('data-a="chreveal"'));
opened.onEnd();assert.ok(view().includes('Derrota · 8 × 27'),'result after the end');
click('chplay');assert.ok(!view().includes('8 × 27'),'hidden again for a new run');click('chreveal');assert.ok(view().includes('Derrota · 8 × 27'),'or on request');
console.log('challenge-ui ok: luta primeiro, resultado no fim, times do desafio');
