// Lote F (MSG-137 item 1, audit A2): the nickname rules must be the REAL barrier (the client check is a convenience). No Firebase emulator here, so this reads the rules,
// rebuilds their regexes in JS and checks them against nickname.js: charset, blocked terms, key form, one nickname per account, no listing.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const N=createRequire(import.meta.url)('../nickname.js'),R=readFileSync('firebase/firestore.rules','utf8').replace(/\r\n/g,'\n');
const nb=R.slice(R.indexOf('match /nicknames/{key}'),R.indexOf('match /users/{uid}'));
assert.match(nb,/allow list: if false/,'the book cannot be listed (no uid<->nickname pairs)');assert.match(nb,/allow get: if request\.auth != null/);
assert.ok(!/allow read/.test(nb),'no blanket read on nicknames');
assert.ok(/ownsKey\(key, request\.resource\.data\)/.test(nb)&&/getAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(request\.auth\.uid\)\)\.data\.key == key/.test(R),'nickname tied to users/{uid}.key (one nickname per account)');
assert.ok(/!badKey\(key\)/.test(nb),'blocked terms checked in the rules');
// rebuild the regexes from the rules text
const BS=String.fromCharCode(92),nameRe=new RegExp(R.match(/name\.matches\('([^']+)'\)/)[1].split(BS+BS).join(BS),'u');
const bad=R.match(/return key\.matches\('\.\*\(([^)]*)\)\.\*'\) \|\| key in \[([^\]]*)\]/);assert.ok(bad,'badKey found');
const longRe=new RegExp('.*('+bad[1]+').*'),shortSet=new Set(bad[2].split(',').map(s=>s.trim().replace(/'/g,'')));
const keyRe=/^[a-z0-9]{3,16}$/;
const blocked=JSON.parse(readFileSync('nickname.js','utf8').match(/const BLOCKED=(\[[^\]]*\])/)[1].replace(/'/g,'"'));
for(const w of blocked){if(w.length>=5)assert.ok(longRe.test(w)||longRe.test('x'+w+'x'),'rules block '+w);else assert.ok(shortSet.has(w),'rules block (whole key) '+w)}
const rulesAllow=name=>{const t=N.validate(name);const k=N.key(name.replace(/\s+/g,' ').trim());const n=name.replace(/\s+/g,' ').trim();return nameRe.test(n)&&n.length>=3&&n.length<=16&&keyRe.test(k)&&!longRe.test(k)&&!shortSet.has(k)};
// valid names accepted by both
for(const n of ['Coach Mazu','Ayu','João_Silva','mid.lane','Zé-do-Top','Kaiser99','Treinadora Ana'])assert.equal(N.validate(n).ok,true,n+' (client)'),assert.equal(rulesAllow(n),true,n+' (rules)');
// hostile names refused by the rules even if the client is bypassed
for(const n of ['<img src=x onerror=1>','a<b>c','  ','ab','x'.repeat(17),'Admin','Moderador Joao','Suporte Riot','merda','ñ$%','Jo\u0000ao','javascript:alert(1)'])assert.equal(rulesAllow(n),false,'rules must refuse: '+JSON.stringify(n));
// whatever the client accepts must also pass the rules (no valid player locked out)
for(const n of ['Coach Mazu','Ayu','João_Silva','Pedro 10','Lucas.Top','Kaiser99','Amanda_Mid'])if(N.validate(n).ok)assert.equal(rulesAllow(n),true,'client-valid but refused by rules: '+n);
// takedown list: any signed-in player reads, only the owner's account (admins/<uid>) writes, with a bounded shape
{const tb=R.slice(R.indexOf('match /config/takedown'),R.indexOf('match /admins/{uid}')),pubB=tb.slice(0,tb.indexOf('match /config/takedown-private')),prvB=tb.slice(tb.indexOf('match /config/takedown-private'));
 const pubCode=pubB.split(String.fromCharCode(10)).filter(x=>!x.trim().startsWith('//')).join(' ');
 assert.ok(pubB.includes('allow read: if true'),'public list readable by guests');assert.ok(!/audit|reason/.test(pubCode),'public doc holds no audit/reason');
 assert.ok(prvB.includes('allow read: if request.auth != null && exists(/databases/$(database)/documents/admins/'),'private doc: owner reads only');
 assert.ok(tb.includes('allow write: if request.auth != null'));
 assert.ok(tb.includes('exists(/databases/$(database)/documents/admins/$(request.auth.uid))'),'write needs the admins/<uid> document');
 assert.ok(tb.includes("hasOnly(['items', 'audit', 'updatedAt'])"));assert.ok(tb.includes('items.size() <= 500'));assert.ok(tb.includes('audit.size() <= 200'));
 const open=R.split(String.fromCharCode(10)).filter(x=>/allow (read|write): if true/.test(x));
 assert.deepEqual(open.length,1,'the ONLY open rule is the public takedown list (read): '+open.join('|'));assert.ok(/allow read: if true/.test(open[0]),'and it is a read, never a write')}
console.log('firestore-rules: ok');
