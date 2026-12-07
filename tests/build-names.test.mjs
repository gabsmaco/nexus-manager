// Guard against deleting something the game uses (owner 05-PROMPT-006): every file the build ships must exist, and the
// protected assets (team logos, player and staff portraits, champion art, the approved look) must keep their loaders.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const build=readFileSync('build.mjs','utf8');
const names=JSON.parse(/const names=(\[.*?\]);/s.exec(build)[1]);
const missing=names.filter(n=>!existsSync(n));
assert.deepEqual(missing,[],'build.mjs lists files that do not exist: '+missing.join(', '));
// loaders of the approved visuals: removing one of these would silently drop logos or portraits
const PROTECTED=['photo-local.js','media-apply.js','staff-photos.js','champion-art.js','ui-icons.js','tokens.css','style.css','premium.css','ui-broadcast.css','data-switch.js'];
for(const f of PROTECTED){assert.ok(names.includes(f),f+' must stay in the build (approved visuals)');assert.ok(existsSync(f),f+' must exist')}
const html=readFileSync('index.html','utf8');
for(const f of ['photo-local.js','media-apply.js','staff-photos.js','champion-art.js'])assert.ok(html.includes(f),f+' must stay loaded by index.html');
console.log('build-names ok: '+names.length+' arquivos do build existem; carregadores de logos, retratos e arte protegidos');
