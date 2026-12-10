// Security and cache headers (02-MSG-066): vercel.json carries exactly what tools/web-headers.mjs builds, the security set is
// complete, the CSP is report-only (it must not be able to break the game), and no code file gets a long-lived cache.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webHeaders,vercelWith,CSP} from '../tools/web-headers.mjs';
const conf=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
assert.deepEqual(conf.headers,webHeaders(),'vercel.json headers are the generated ones (run: node tools/web-headers.mjs --write)');
const all=Object.fromEntries(webHeaders().find(r=>r.source==='/(.*)').headers.map(x=>[x.key,x.value]));
for(const k of ['Strict-Transport-Security','X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Permissions-Policy','Cross-Origin-Opener-Policy','Content-Security-Policy-Report-Only'])assert.ok(all[k],k);
assert.equal(all['X-Content-Type-Options'],'nosniff');assert.equal(all['X-Frame-Options'],'DENY');
assert.match(all['Permissions-Policy'],/camera=\(\)/);assert.match(all['Permissions-Policy'],/microphone=\(\)/);assert.match(all['Permissions-Policy'],/geolocation=\(\)/);
assert.equal(all['Cross-Origin-Opener-Policy'],'same-origin-allow-popups','the Google sign-in popup keeps working');
assert.equal('Content-Security-Policy' in all,false,'the CSP is report-only until a full session shows no violations');
// the policy lists what the game uses and nothing wider
assert.match(CSP,/default-src 'self'/);assert.match(CSP,/frame-ancestors 'none'/);assert.match(CSP,/object-src 'none'/);
assert.doesNotMatch(CSP,/'unsafe-eval'/);assert.doesNotMatch(CSP,/script-src[^;]*\*[^.]/,'no wildcard script source');
assert.match(CSP,/ddragon\.leagueoflegends\.com/);assert.match(CSP,/gstatic\.com/);assert.match(CSP,/firebaseapp\.com/);
const cc=src=>(webHeaders().find(r=>r.source===src)||{headers:[]}).headers.find(x=>x.key==='Cache-Control')?.value;
assert.match(cc('/'),/max-age=0, must-revalidate/);assert.match(cc('/index.html'),/max-age=0, must-revalidate/);assert.equal(cc('/version.json'),'no-store');
assert.match(cc('/(.*)\\.(js|css|json|md)'),/max-age=0, must-revalidate/);
for(const r of webHeaders()){const v=r.headers.find(x=>x.key==='Cache-Control')?.value||'';assert.doesNotMatch(v,/immutable/,r.source+': files keep their names between releases, so never immutable');
 if(/js|css/.test(r.source))assert.doesNotMatch(v,/max-age=[1-9]/,r.source+': code is always revalidated');new RegExp('^'+r.source.replace(/\(\.\*\)/g,'.*')+'$')}
// the merge keeps the rewrite and adds the headers
const m=vercelWith({rewrites:[{source:'/api/:path*',destination:'https://a.trycloudflare.com/api/:path*'}]});
assert.equal(m.rewrites.length,1);assert.deepEqual(m.headers,webHeaders());
console.log('web-headers: ok');
