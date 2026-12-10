// Public contact page (MSG-135/136): the project address is dombeyel@gmail.com, assembled by script (not plain in the HTML);
// four prefilled subjects; copy button; credits without source-code details; the owner's personal address appears nowhere that ships.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const page=readFileSync(new URL('../contato.html',import.meta.url),'utf8');
assert.ok(!page.includes('dombeyel@gmail.com'),'address must not be plain text in the HTML');
assert.ok(page.includes("'dombeyel','gmail.com'"),'address assembled from parts');
for(const s of ['Feedback','Bug','Denúncia/Remoção','URGENTE'])assert.ok(page.includes('data-s="'+s+'"'),'subject '+s);
assert.ok(page.includes('[DOM Esports Manager] '),'subject prefix for the owner filter');
assert.ok(page.includes('id="cp"')&&page.includes('Copiar e-mail'),'copy button');
for(const w of ['Leaguepedia','CC BY-SA','PandaScore','Soundridemusic','Data Dragon','Sem afiliação'])assert.ok(page.includes(w),'credit '+w);
assert.ok(!/src\/|\.mjs|\.js\b|commit|token|apiKey|github\.com/i.test(page.replace(/<script[\s\S]*<\/script>/,'')),'no internal paths, commits or keys in the visible page');
const build=readFileSync(new URL('../build.mjs',import.meta.url),'utf8');assert.match(build,/"contato\.html"/);
assert.match(readFileSync(new URL('../ui-logs.js',import.meta.url),'utf8'),/contato\.html/,'link from Settings');
assert.match(readFileSync(new URL('../privacidade.html',import.meta.url),'utf8'),/lidas pelo responsável/,'privacy text about messages');
const PERSONAL='borges'+'0607';
for(const f of ['index.html','contato.html','privacidade.html','ui-logs.js','ui-login.js','ui-rooms.js','build.mjs','tools/publish-test.mjs'])assert.ok(!readFileSync(new URL('../'+f,import.meta.url),'utf8').includes(PERSONAL),'personal address in '+f);
console.log('contact-page: ok');
