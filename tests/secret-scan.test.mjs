// DOM PROTECTION: the secret scanner must catch real-looking credentials, keep values masked, allow only visibly
// synthetic fixtures in tests/, and the repository (tracked files) must have no blocking finding.
import assert from 'node:assert/strict';
import {scanText,scanTree} from '../tools/secret-scan.mjs';
const real={gh:'ghp_'+'Zq8Xw2Lm9Rt4Vb7Nc1Kd5Hy3Pj6Fs0Ga8Ue2'.slice(0,36),aws:'AKIA'+'Q7XR2M9WZK4T8NVB',google:'AIza'+'SyB8x2Lq9Wm4Rt7Vz1Nc5Kd3Hy6Pj0Fs8Ga',
 pk:'-----BEGIN OPENSSH PRIVATE KEY-----\n'+'b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW'.repeat(2)};
for(const [k,v] of Object.entries(real)){const f=scanText('x = "'+v+'"','src/app.js');assert.ok(f.some(x=>x.block),'caught: '+k);
 assert.ok(f.every(x=>!x.hint.includes(v.slice(5,20))),'value masked: '+k)}
assert.ok(scanText('https://admin:'+'Zk7Pq2Lm9Vx4Rt1N'+'@db.example.net/x','server/x.mjs').some(x=>x.rule==='url-credentials'));
assert.ok(scanText("api_key: '"+'Hn5Jw8Bq3Xc7Mv1Ld9'+"'",'config.js').some(x=>x.rule==='generic-secret-assignment'));
// the same real-looking values in tests/ still block (only visibly synthetic fixtures are allowed there)
assert.ok(scanText(real.gh,'tests/x.test.mjs').some(x=>x.block),'real-looking token in tests still blocks');
assert.ok(scanText(real.pk,'tests/x.test.mjs').some(x=>x.block),'private key WITH body in tests still blocks');
// the historical exact-value allowance is scoped to its own file: the same value elsewhere still blocks
assert.ok(scanText("api_key: '"+'Qw8Er2Ty6Ui0Op4As8Df'+"'",'server/x.mjs').some(x=>x.block),'allowance is path-scoped');
assert.ok(!scanText("api_key: '"+'Qw8Er2Ty6Ui0Op4As8Df'+"'",'tests/secret-scan.test.mjs').some(x=>x.block));
// synthetic fixtures in tests/ are allowed, explicitly
assert.deepEqual(scanText("['ghp_ABCDEFGHIJKLMNOPQRSTUVWX0123456789ab','AKIAAAAAAAAAAAAAAAAA','-----BEGIN RSA PRIVATE KEY-----']",'tests/sanitize.test.mjs').filter(x=>x.block),[]);
// personal data is reported, not blocked; allowlisted addresses pass
const pd=scanText('contato: fulano.real@gmail.com · (71) 98765-4321','docs/x.md');assert.ok(pd.some(x=>x.rule==='email'&&!x.block));
assert.deepEqual(scanText('84+bot@users.noreply.github.com noreply@anthropic.com','x.md'),[]);
// the repository today: no blocking finding in tracked files
const t=scanTree();assert.ok(t.files>200);assert.deepEqual(t.findings.filter(x=>x.block),[],'blocking findings in tracked files');
console.log(`secret-scan ok: ${t.files} arquivos rastreados sem credenciais; valores sempre mascarados`);
