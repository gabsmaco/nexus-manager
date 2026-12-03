// Pre-publication check for PR comments (GEMINI-REVIEW 7393455512): secrets and personal data block the post.
// Synthetic values are assembled at runtime so no secret-looking literal is versioned.
import assert from 'node:assert/strict';
import {check} from '../tools/pr-post.mjs';
const ok='## CLAUDE-REVIEW — x\n\nAutor: Claude Code. HEAD abc1234. Teste 47/47, 3,5% por carta, PR #1, comentário 7393455512.';
assert.deepEqual(check(ok),[]);
const r=n=>'A1b2C3d4E5f6G7h8I9j0K1l2M3n4'.slice(0,n);
const cases={
 'token GitHub':'gh'+'p_'+r(28),
 'token GitHub (fine-grained)':'github'+'_pat_'+r(26),
 'chave de API':'s'+'k-'+r(26),
 'chave privada':'-----BEGIN '+'OPENSSH PRIVATE KEY-----',
 'cabeçalho Authorization':'Authorization: Bear'+'er '+r(28),
 'e-mail':'contato: fulano'+'@'+'exemplo.com.br',
 'telefone':'ligue (11) 9'+'8765-4321',
 'telefone +55':'+55 11 9'+'8765 4321',
};
for(const [name,v] of Object.entries(cases))assert.ok(check(ok+'\n'+v).length>0,name+' deveria bloquear');
// no false positives on project content: hashes, comment ids, percentages, dates, noreply co-author line, versions
for(const v of ['Co-Authored-By: Claude Opus 5.5 <noreply'+'@anthropic.com>','sha 8f9f738a1b2c3d4e5f60718293a4b5c6d7e8f901','2026-12-03T21:31:21Z','piso 1 GB, 300 páginas/s','id 7392904430 e 7393455512','v1.5.23','x/5 (3 de 5)'])
 assert.deepEqual(check(ok+'\n'+v),[],'falso positivo: '+v);
assert.deepEqual(check('sem prefixo'),['falta o prefixo de agente na 1ª linha']);
assert.deepEqual(check(''),['corpo vazio']);
assert.ok(check('## GEMINI-REVIEW\n'+'x'.repeat(65001)).some(p=>p.includes('limite')));
console.log('pr-post ok');
