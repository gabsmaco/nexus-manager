// MUSE-PLAYTEST-01 (2026-12-06, demo 154fa39 at 1044x671): the horizontal nav cut off the right-hand
// sections, compact mode hid both labels and icons, the club-sheet avatar overflowed its 32px column,
// and the REC chip covered the footer links.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const shell=readFileSync(new URL('../ui-shell.css',import.meta.url),'utf8');
const trace=readFileSync(new URL('../session-trace.js',import.meta.url),'utf8');
const staff=readFileSync(new URL('../ui-staff.css',import.meta.url),'utf8');
const home=readFileSync(new URL('../ui-home.css',import.meta.url),'utf8');
assert.match(shell,/\.nc-roster \.avatar\{width:32px;height:32px;margin:0\}/,'club-sheet avatar fits its column');
assert.match(shell,/body\.dm-h\.dm-collapsed \.nav\.dm-nav i\{display:block/,'compact nav keeps icons');
assert.match(shell,/@media \(max-width:1100px\)\{[\s\S]*?body\.dm-h \.nav\.dm-nav span\{display:none\}[\s\S]*?body\.dm-h \.nav\.dm-nav i\{display:block\}/,'narrow nav is icon-only, not cut off');
assert.match(trace,/bottom:56px/,'REC chip clears the footer');
assert.match(staff,/@media \(max-width:1180px\)\{\.cw-body\{grid-template-columns:minmax\(0,1fr\)\}/,'staff list stacks before names overlap');
assert.match(home,/\.v4-run\{display:flex;flex:0 0 auto;min-width:max-content/,'ticker items do not overlap');
console.log('playtest-visual ok: nav compacta/estreita com ícones, avatar da ficha e REC sem sobrepor o rodapé');
