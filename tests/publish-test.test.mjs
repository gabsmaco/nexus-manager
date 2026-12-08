// The test-site extras: version stamp and the /online page that only ever links a Quick Tunnel.
import assert from 'node:assert/strict';
import {stamp,onlinePage} from '../tools/publish-test.mjs';
assert.match(stamp('<body></body>','TESTE <x> · versão abc'),/versão abc<\/div><\/body>$/);
assert.doesNotMatch(stamp('<body></body>','<x>'),/<x>/,'the note is escaped');
const on=onlinePage('https://um-dois.trycloudflare.com','08/12, 09:20');
assert.match(on,/href="https:\/\/um-dois\.trycloudflare\.com"/);assert.match(on,/código de convite/);assert.match(on,/sem afiliação/);
for(const bad of [undefined,'https://example.com','javascript:alert(1)','https://a.trycloudflare.com"><script>']){
 const p=onlinePage(bad,'');assert.match(p,/desligadas/);assert.doesNotMatch(p,/class="go"|<script/);
}
console.log('publish-test: ok');
