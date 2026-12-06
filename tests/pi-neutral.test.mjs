// PI-neutral build (pi-neutro): with NEXUS_PI_NEUTRAL the champion art makes no Data Dragon request and returns no
// URL (the UI draws its monograms); the default build keeps the current behaviour. media-apply attaches nothing when
// the hosted media list is empty, which is what build.mjs --pi-neutro writes.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const load=(neutral)=>{let fetched=0;const w={NEXUS_DATA:{champions:[{key:'ahri',name:'Ahri'}]},NEXUS_PI_NEUTRAL:neutral||undefined};
 const ctx=vm.createContext({window:w,localStorage:{getItem:()=>'14.1.1',setItem(){}},fetch:()=>{fetched++;return new Promise(()=>{})},console});
 vm.runInContext(readFileSync('champion-art.js','utf8'),ctx);return {w,fetched:()=>fetched}};
const n=load(true);assert.equal(n.w.NexusChampionIcon('ahri'),null);assert.equal(n.w.NexusChampionSplash('ahri'),null);assert.equal(n.fetched(),0,'no request in neutral mode');
const d=load(false);assert.match(d.w.NexusChampionIcon('ahri'),/ddragon.*Ahri\.png/);assert.ok(d.fetched()>=1);
// media-apply with an empty hosted list attaches no photo or logo
const data={mode:'real',players:[{id:'p',localPhotoPath:'photos/p.webp'}],teams:[{id:'t',localLogoPath:'logos/t.png'}]};
const c2=vm.createContext({window:{NEXUS_DATA:data,NEXUS_HOSTED_MEDIA:[],NEXUS_PI_NEUTRAL:true}});vm.runInContext(readFileSync('media-apply.js','utf8'),c2);
assert.equal(data.players[0].photo,undefined);assert.equal(data.teams[0].logo,undefined);
// build.mjs keeps the flag wired (no build run here: it rewrites dist/)
const b=readFileSync('build.mjs','utf8');assert.ok(/--pi-neutro/.test(b)&&/NEXUS_PI_NEUTRAL=true/.test(b));
console.log('build neutra a PI ok');
