// ux-dedup-nav (owner 7439052752): a single live-match screen. Partida never draws a second copy of the DOM Arena;
// starting the match opens the Arena (same instance, no new clock or replay); "Ir ao pós-jogo" returns to Partida;
// the Arena shows "AO VIVO" only for the career match just started, otherwise a labelled replay.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ph=readFileSync(new URL('../ui-draft-phase.js',import.meta.url),'utf8'),ar=readFileSync(new URL('../dom-arena.js',import.meta.url),'utf8');
const live=/function liveView\(\)\{([\s\S]*?)\n function /.exec(ph);assert.ok(live,'liveView exists');
assert.doesNotMatch(live[1],/NexusArena\.view/,'Partida does not render the Arena a second time');
assert.match(live[1],/'go','arena'/,'Partida points to the Arena while live');assert.match(live[1],/'mfpost'/,'and can skip to the post-game');
assert.match(ph,/a==='pbarena'&&flow&&flow\.stage==='live'\)\{go\('arena'\)/,'starting the match opens the Arena');
assert.match(ph,/a==='mfreplay'\)\{[^\n]*go\('arena'\)/,'replay of the match opens the Arena');
assert.match(ph,/a==='mfpost'\)\{[^\n]*if\(page!=='pickban'\)\{go\('pickban'\)/,'post-game from the Arena returns to Partida');
assert.match(ar,/const careerLive=\(\)=>\{[^\n]*!external&&[^\n]*f\.stage==='live'&&f\.key===keyOf\(latest\(\)\)/,'live only for the current career match, never a room replay');
assert.match(ar,/views\.arena=\(\)=>careerLive\(\)\?arenaView\('live'\):arenaView\('replay'\)/);
console.log('match-screen-unified ok: partida ao vivo só na DOM Arena; Partida fica com preparação, draft e pós-jogo');
