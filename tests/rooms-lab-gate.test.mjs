// Lote D (chat review): the simulated local test of Salas is a laboratory tool; players without ?lab=1 never get the button and the action refuses.
import assert from 'node:assert/strict';import fs from 'node:fs';
const ui=fs.readFileSync(new URL('../ui-rooms.js',import.meta.url),'utf8');
assert.ok(/const labMode=\(\)=>/.test(ui),'labMode exists');
assert.ok(ui.includes("labMode()?btn('Abrir teste local de salas','rmlocalon'"),'the button is only rendered in lab mode');
assert.ok(ui.includes("if(a==='rmlocalon'){if(!labMode())return;"),'the action refuses outside lab mode');
assert.ok(!/\$\{btn\('Abrir teste local de salas'/.test(ui),'no unconditional button');
const fn=new Function('location',ui.match(/const labMode=[^\n]*/)[0]+';return labMode()');
assert.equal(fn({search:''}),false);assert.equal(fn({search:'?x=1'}),false);assert.equal(fn({search:'?lab=1'}),true);assert.equal(fn({search:'?a=1&lab=1'}),true);assert.equal(fn({search:'?lab=10'}),false);
console.log('rooms-lab-gate: ok');
