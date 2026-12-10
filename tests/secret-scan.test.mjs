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
// Firebase WEB key exception (owner decision 2026-12-10): ONLY login-config.js, ONLY the exact key shape
{const key=real.google,cfg='window.NEXUS_LOGIN={firebase:{"apiKey":"'+key+'","authDomain":"x.firebaseapp.com","projectId":"x"}};';
 assert.deepEqual(scanText(cfg,'dist/login-config.js').filter(x=>x.block),[],'the web key in login-config.js (dist) passes');
 assert.deepEqual(scanText(cfg,'.cache/publish-tree/dist/login-config.js').filter(x=>x.block),[],'also in the publish tree');
 // negative controls: the SAME key anywhere else still blocks, in both forms
 assert.ok(scanText(cfg,'dist/app.js').some(x=>x.block),'same key in another file blocks');
 assert.ok(scanText('const k="'+key+'"','dist/login-config.js.bak').some(x=>x.block),'a look-alike file name blocks');
 assert.ok(scanText('const k="'+key+'"','dist/other/login-config.json').some(x=>x.block),'a different extension blocks');
 assert.ok(scanText('x = "'+key+'"','server/x.mjs').some(x=>x.block));
 // negative controls inside login-config.js: any OTHER credential still blocks
 const panda='Zq8Xw2Lm9Rt4Vb7Nc1Kd5Hy3Pj6Fs0Ga8Ue2Qb7Wm4Lx9Rt1Vk3Hn5Jd';
 assert.ok(scanText('window.NEXUS_LOGIN={firebase:{"apiKey":"'+panda+'"}};','dist/login-config.js').some(x=>x.block),'a PandaScore-style token as apiKey in login-config.js blocks');
 assert.ok(scanText('window.X={"secret":"'+panda+'"};','dist/login-config.js').some(x=>x.block),'a secret assignment in login-config.js blocks');
 assert.ok(scanText('const t="'+real.gh+'";'+cfg,'dist/login-config.js').some(x=>x.block&&x.rule!=='google-api-key'),'a GitHub token next to the web key blocks');
 assert.ok(scanText('const t="'+real.aws+'";'+cfg,'dist/login-config.js').some(x=>x.block),'an AWS key next to the web key blocks');
}
// synthetic fixtures in tests/ are allowed, explicitly
assert.deepEqual(scanText("['ghp_ABCDEFGHIJKLMNOPQRSTUVWX0123456789ab','AKIAAAAAAAAAAAAAAAAA','-----BEGIN RSA PRIVATE KEY-----']",'tests/sanitize.test.mjs').filter(x=>x.block),[]);
// personal data is reported, not blocked; allowlisted addresses pass
const pd=scanText('contato: fulano.real@gmail.com · (71) 98765-4321','docs/x.md');assert.ok(pd.some(x=>x.rule==='email'&&!x.block));
assert.deepEqual(scanText('84+bot@users.noreply.github.com noreply@anthropic.com','x.md'),[]);
// the repository today: no blocking finding in tracked files
const t=scanTree();assert.ok(t.files>200);assert.deepEqual(t.findings.filter(x=>x.block),[],'blocking findings in tracked files');
console.log(`secret-scan ok: ${t.files} arquivos rastreados sem credenciais; valores sempre mascarados`);
