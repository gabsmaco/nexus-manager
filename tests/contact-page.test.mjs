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
// legal.html (Lote L, MSG-137/138): Riot notice, credits (incl. game-icons, three.js, Draco), copyright line, links; replaces the raw DATA-CREDITS.md link in the footer
{const legal=readFileSync(new URL('../legal.html',import.meta.url),'utf8');
 for(const w of ['não é endossado pela Riot Games','Leaguepedia','CC BY-SA 3.0','PandaScore','game-icons.net','CC BY 3.0','three.js','Draco','Soundridemusic','Todos os direitos reservados','Data Dragon','Denúncia/Remoção'])assert.ok(legal.includes(w),'legal: '+w);
 assert.ok(!legal.includes('dombeyel@')&&!legal.includes(PERSONAL),'no e-mail text in legal.html');
 assert.match(readFileSync(new URL('../index.html',import.meta.url),'utf8'),/href="legal\.html"/);assert.doesNotMatch(readFileSync(new URL('../index.html',import.meta.url),'utf8'),/href="DATA-CREDITS\.md"/);
 assert.match(readFileSync(new URL('../build.mjs',import.meta.url),'utf8'),/"legal\.html"/);
 const lic=readFileSync(new URL('../LICENSE',import.meta.url),'utf8');assert.match(lic,/Todos os direitos reservados/);assert.match(lic,/THIRD-PARTY-NOTICES/);
 const tp=readFileSync(new URL('../THIRD-PARTY-NOTICES.md',import.meta.url),'utf8');for(const w of ['three.js','Draco','game-icons.net','Leaguepedia','Data Dragon','PandaScore'])assert.ok(tp.includes(w),'third-party: '+w);
 assert.match(readFileSync(new URL('../vendor/three/addons/libs/draco/LICENSE',import.meta.url),'utf8'),/Apache License/);
 const rd=readFileSync(new URL('../README.md',import.meta.url),'utf8');assert.doesNotMatch(rd,/Repositório privado/);assert.doesNotMatch(rd,/^Código próprio/m);
 console.log('legal-page: ok')}
