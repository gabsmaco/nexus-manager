// Single bootstrap (7384436069): the first byte already carries the DOM shell; no legacy interface markup; the base
// render waits for boot.js, which loads last, renders once and shows a visible, save-safe error on failure.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verdict} from '../tools/boot-filmstrip.mjs';
const html=readFileSync('index.html','utf8'),body=html.slice(html.indexOf('<body'));
assert.match(html,/<html lang="pt-BR" data-boot="1">/);
assert.match(body,/^<body class="dm-h"><div class="topbar" data-dm="1"><button type="button" class="dm-brand" aria-label="Abrir o menu inicial do DOM Esports Manager"><svg class="dm-mark"/);
for(const legacy of ['wordmark','class="brand"','sidefoot','NEXUS','local-status'])assert.ok(!body.includes(legacy),'legacy markup in index.html: '+legacy);
assert.ok(body.includes('Dedicado ao meu filho, DOM.')&&body.includes('class="dm-boot" role="status"'),'dedication and accessible skeleton');
const scripts=[...body.matchAll(/<script(?: defer)? src="([^"]+)"/g)].map(m=>m[1]);
// load-time measurement 2026-12-04 (7 alternating runs, Edge): defer took the game to usable state from 764 to 637 ms
// with zero page errors; order is kept by the HTML spec. Every script stays deferred and none is inline.
assert.equal((body.match(/<script /g)||[]).length,(body.match(/<script defer src="/g)||[]).length,"every script deferred");assert.equal(scripts.at(-1),'boot.js');assert.equal(new Set(scripts).size,scripts.length,'no duplicated script');
assert.ok(readFileSync('build.mjs','utf8').includes('"boot.js"'));
assert.ok(readFileSync('app.js','utf8').includes('function render(){ if(typeof document!=="undefined"&&document.documentElement?.dataset?.boot)return;'));
const boot=readFileSync('boot.js','utf8');assert.ok(boot.includes('delete document.documentElement.dataset.boot')&&boot.includes('Seu save local não foi alterado')&&!/localStorage|save\(\)/.test(boot.replace(/Seu save local não foi alterado/,'')));
// filmstrip verdict
const v=verdict([{t:10,legacy:[]},{t:20,legacy:['wordmark']},{t:30,legacy:['wordmark','sem dm-h']}]);
assert.equal(v.legacyFrames,2);assert.equal(v.firstLegacy.t,20);assert.deepEqual(v.reasons,['wordmark','sem dm-h']);assert.equal(verdict([]).legacyFrames,0);
console.log('boot-shell ok');
