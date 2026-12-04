// tools/sync-tournament-players.mjs transforms (no network): request limits, grouping, dedupe, validation.
import assert from 'node:assert/strict';
const T=await import('../tools/sync-tournament-players.mjs');
assert.equal(T.validRequest({pages:['CBLOL/2026 Season/Split 2']}),'');
assert.match(T.validRequest({pages:[]}),/1 a 5/);assert.match(T.validRequest({pages:Array(6).fill('CBLOL/2026 Season/Cup')}),/1 a 5/);
assert.match(T.validRequest({pages:['a" OR 1=1']}),/inválida/);assert.match(T.validRequest({pages:['x%y/abc']}),/inválida/);
const page='CBLOL/2026 Season/Split 2';
const rows=[{Team:'LOUD',Player:'Xyno',Role:'Mid',OverviewPage:page},{Team:'LOUD',Player:'Xyno',Role:'Mid',OverviewPage:page},
 {Team:'LOUD',Player:'Curty',Role:'Top',OverviewPage:page},{Team:'FURIA',Player:'Ayu',Role:'Bot',OverviewPage:page},
 {Team:'',Player:'X',OverviewPage:page},{Team:'paiN Gaming',Player:'Y',Role:'Jungle',OverviewPage:'CBLOL/2026 Season/Cup'}];
const e=T.toPage(page,rows,'2026-12-04');
assert.deepEqual(Object.keys(e.teams),['FURIA','LOUD']);
assert.deepEqual(e.teams.LOUD,[{player:'Curty',role:'top'},{player:'Xyno',role:'mid'}]);assert.equal(e.teams.FURIA[0].role,'adc');
assert.match(e.url,/^https:\/\/lol\.fandom\.com\/wiki\/CBLOL\/2026_Season\/Split_2$/);
let d=T.merge(T.emptyData(),page,e,'2026-12-04');assert.deepEqual(T.validate(d),[]);
// empty answer: attempted, nothing stored or guessed
d=T.merge(d,'LCK/2026 Season/Cup',T.toPage('LCK/2026 Season/Cup',[],'2026-12-04'),'2026-12-04');
assert.equal(d.pages['LCK/2026 Season/Cup'],undefined);assert.deepEqual(d.attempted['LCK/2026 Season/Cup'],{day:'2026-12-04',teams:0});
assert.deepEqual(T.fromScript(T.toScript(d)),d);
const bad=JSON.parse(JSON.stringify(d));bad.pages[page].teams.LOUD.push({player:'Xyno',role:'mid'});bad.pages[page].collected='ontem';
assert.equal(T.validate(bad).length,2);
console.log('tournament-players-sync ok');
