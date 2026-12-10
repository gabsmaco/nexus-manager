// Event registration collector transforms (offline fixtures, no network).
import assert from 'node:assert/strict';
import {validRequest,toEvents,merge,emptyEvents,validate,toScript,fromScript,pageUrl} from '../tools/sync-events.mjs';
import {readFileSync,existsSync} from 'node:fs';
assert.equal(validRequest({events:['CBLOL/2026']}),'');
assert.match(validRequest({events:[]}),/lista/);
assert.match(validRequest({events:['a','b','c','d','e','f']}),/lista/);
assert.match(validRequest({events:['x" OR 1=1']}),/inválido/,'quotes rejected');
assert.match(validRequest({events:['CBLOL//2026']}),/inválido/);
const rows=[{Team:'LOUD',OverviewPage:'CBLOL/2026 Season/Split 1'},{Team:'FURIA',OverviewPage:'CBLOL/2026 Season/Split 1'},{Team:'LOUD',OverviewPage:'CBLOL/2026 Season/Split 1'},
 {Team:'Juventus Gaming White',OverviewPage:'LigaGG/CELOL Série A/2026 Season/Split 1'},{Team:'',OverviewPage:'CBLOL/2026 Season/Split 2'},{Team:'X',OverviewPage:'Outro/2026'}];
const ev=toEvents('CBLOL/2026',rows,'2026-12-03');
assert.deepEqual(Object.keys(ev),['CBLOL/2026 Season/Split 1'],'only the requested prefix, no empty team');
assert.deepEqual(ev['CBLOL/2026 Season/Split 1'].teams,['FURIA','LOUD'],'unique and sorted');
assert.equal(pageUrl('LigaGG/CELOL Série A/2026 Season'),'https://lol.fandom.com/wiki/LigaGG/CELOL_S%C3%A9rie_A/2026_Season');
let d=merge(emptyEvents(),'CBLOL/2026',ev,'2026-12-03');d=merge(d,'Inexistente/2027',{},'2026-12-03');
assert.deepEqual(d.attempted['Inexistente/2027'],{day:'2026-12-03',found:0},'empty result recorded as attempted, never filled');
assert.equal(Object.keys(d.events).length,1);
assert.deepEqual(validate(d),[]);
assert.ok(validate({...d,events:{p:{teams:['A','A'],url:'https://lol.fandom.com/wiki/p',collected:'2026-12-03'}}}).some(e=>/repetidas/.test(e)));
assert.ok(validate({...d,events:{p:{teams:['A'],url:'http://x',collected:'x'}}}).some(e=>/fonte/.test(e)));
assert.deepEqual(fromScript(toScript(d)),d,'round trip');
const merged=merge(d,'CBLOL/2026',toEvents('CBLOL/2026',[{Team:'paiN Gaming',OverviewPage:'CBLOL/2026 Season/Split 1'}],'2026-12-04'),'2026-12-04');
assert.deepEqual(merged.events['CBLOL/2026 Season/Split 1'].teams,['paiN Gaming'],'a new collection replaces the page, never mixes dates');
assert.deepEqual(d.events['CBLOL/2026 Season/Split 1'].teams,['FURIA','LOUD'],'merge does not mutate');
if(existsSync('event-data.js'))assert.deepEqual(validate(fromScript(readFileSync('event-data.js','utf8'))),[],'shipped event data valid');
console.log('events-sync ok');
