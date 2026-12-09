// Trainer nickname rules (login): length, characters, offensive terms without the "Computador"/"Fagner" false positives,
// and the uniqueness key that folds case, accents, separators and look-alike digits.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const N=createRequire(import.meta.url)('../nickname.js');
const ok=n=>N.validate(n).ok,msg=n=>N.validate(n).msg;
assert.equal(msg('ab'),'Use pelo menos 3 caracteres.');assert.equal(msg('  a  '),'Use pelo menos 3 caracteres.');
assert.match(msg('x'.repeat(17)),/no máximo 16/);assert.ok(ok('x'.repeat(16)));
assert.match(msg('###'),/só letras/);assert.match(msg('<b>x</b>'),/só letras/);assert.match(msg('123'),/pelo menos uma letra/);
for(const good of ['Coach Mazu','Zé Pedro','Computador','Fagner','Hancock','Dickson','Raphael','Mazu_10','ana.lu'])assert.ok(ok(good),good);
for(const bad of ['puta','Pu ta','p0rra','merd4','Fuck_You','NAZI','admin','Suporte Riot','k.k.k'])assert.equal(ok(bad),false,bad);
assert.equal(N.validate('  Coach   Mazu ').name,'Coach Mazu','spaces are collapsed');
assert.equal(N.key('Coach  Mazu'),N.key('coach.mazu'));assert.equal(N.key('C0ach_Mazu'),N.key('Coach Mazu'));assert.equal(N.key('Zé'),N.key('ze'));
assert.notEqual(N.key('Coach Mazu'),N.key('Coach Mazo'));
console.log('nickname: ok');
