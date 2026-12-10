// The test-site extras: version stamp and the /online page that only ever links a Quick Tunnel.
import assert from 'node:assert/strict';
import {stamp,onlinePage,oneLink,loginConfig} from '../tools/publish-test.mjs';
assert.match(stamp('<body></body>','TESTE <x> · versão abc'),/versão abc · <a href="contato\.html"[^>]*>Contato<\/a> · <a href="privacidade\.html"[^>]*>Privacidade<\/a><\/div><\/body>$/);
assert.match(stamp('<body></body>','x'),/body\{padding-bottom:\d+px\}/,'the page keeps room so the stamp never covers the footer text');
assert.doesNotMatch(stamp('<body></body>','<x>'),/<x>/,'the note is escaped');
assert.match(stamp('<head></head><body></body>','x','abc1234'),/<meta name="nexus-version" content="abc1234"><\/head>/,'the running version is stamped for the update notice');
assert.doesNotMatch(stamp('<head></head><body></body>','x'),/nexus-version/,'no version, no meta');assert.doesNotMatch(stamp('<head></head><body></body>','x','"><script>'),/nexus-version/,'only a hex version is stamped');
const on=onlinePage('https://um-dois.trycloudflare.com','08/12, 09:20');
assert.match(on,/href="https:\/\/um-dois\.trycloudflare\.com"/);assert.match(on,/código de convite/);assert.match(on,/sem afiliação/);
for(const bad of [undefined,'https://example.com','javascript:alert(1)','https://a.trycloudflare.com"><script>']){
 const p=onlinePage(bad,'');assert.match(p,/desligadas/);assert.doesNotMatch(p,/class="go"|<script/);
}
// one link: only a Quick Tunnel is ever forwarded to
const one=oneLink('https://um-dois.trycloudflare.com');
assert.equal(JSON.parse(one.vercel).rewrites[0].destination,'https://um-dois.trycloudflare.com/api/:path*');
assert.match(one.config,/NEXUS_ROOMS_API="\/api"/);assert.match(one.online,/url=\//);
for(const bad of [undefined,'https://example.com','https://a.trycloudflare.com/x"'])assert.equal(oneLink(bad),null);
console.log('publish-test: ok');
const fbc={apiKey:'k',authDomain:'x-1.firebaseapp.com',projectId:'x-1',appId:'1:2:web:3',measurementId:'G-X',storageBucket:'x-1.firebasestorage.app'};
assert.match(loginConfig(fbc),/^window\.NEXUS_LOGIN=\{firebase:\{.*\}\};\n$/);assert.doesNotMatch(loginConfig(fbc),/measurementId|G-X/,'analytics is not shipped');
assert.equal(loginConfig({...fbc,authDomain:'evil.example.com'}),null,'only a firebaseapp.com auth domain');assert.equal(loginConfig({...fbc,appId:''}),null);assert.equal(loginConfig(null),null);
console.log('publish-test login: ok');
