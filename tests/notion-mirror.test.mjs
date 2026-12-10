// Notion mirror of the DOM Monitor (owner's decision 7440028996): the page body never carries private addresses,
// e-mails, tokens or local paths; open owner decisions are listed, answered ones marked; stale reads are flagged.
import assert from 'node:assert/strict';
import {render,sanitize,bodyHash} from '../tools/notion-mirror.mjs';

assert.equal(sanitize('veja https://gab.tail79eb93.ts.net:8443/api'),'veja https://[endereço privado]/api');
assert.equal(sanitize('ip 100.64.1.2:47620 e 192.168.0.10'),'ip [endereço privado] e [endereço privado]');
assert.equal(sanitize('dono ana.b@example.com'),'dono [e-mail]');
assert.equal(sanitize('token ghp_abcdefghijklmnop1234 e ntn_abcdefghijklmn123'),'token [segredo] e [segredo]');
assert.equal(sanitize('em C:\\Users\\alice\\nexus-manager\\x.json'),'em [caminho local]');

const now=Date.parse('2026-12-05T15:30:00Z');
const st={now:'2026-12-05T15:29:30Z',status:{label:'PRODUZINDO',why:'teste'},progress:{done:38,total:64},
 owner:[{ask:'Pergunta aberta?',recomendacao:'faça A',opcoes:['A','B'],impacto:'nada'},{ask:'Já decidida?',answer:{option:'B'}}],
 intel:{explain:{building:[{faz:'Algo em ana@example.com',melhora:'x'}]}},incidents:{atuais:[{erro:'falha em 100.1.2.3',estado:'aberto'}]},
 agents:[{name:'Claude',role:'dev',title:'trabalhando',at:'2026-12-05T15:29:00Z'}],recentCommits:[{sha:'abc1234def',subject:'commit'}]};
const b=render(st,now);
assert.match(b,/\*\*Pergunta aberta\?\*\*/);assert.match(b,/Opção: A/);assert.match(b,/Já decidida\? → \*\*B\*\*/);
assert.match(b,/38 de 64/);assert.doesNotMatch(b,/example\.com|100\.1\.2\.3/,'sanitised');assert.doesNotMatch(b,/desatualizado/);
assert.match(render({...st,owner:[]},now),/Você não precisa fazer nada agora/);
// A frozen page must not look live: no relative times, no always-green icon, and it says when to distrust it.
{const page=render(st,now);assert.doesNotMatch(page,/\(agora\)|\(há \d|🟢/);assert.match(page,/Leitura do painel: \d\d\/\d\d às \d\d:\d\d/);assert.match(page,/mais de 20 minutos/);}
assert.match(render(st,now+10*60e3),/Estado desatualizado/,'a read older than 5 min is flagged');
assert.equal(bodyHash(render(st,now)),bodyHash(render(st,now+30e3)),'the read time alone does not count as a change');
assert.notEqual(bodyHash(b),bodyHash(render({...st,progress:{done:39,total:64}},now)));
assert.match(render({...st,progress:{done:38,total:64,superseded:2}},now),/2 substituída\(s\) por decisão do titular ficam fora da conta/,'the count says what it leaves out (Muse 7441116017)');
assert.match(render({},now),/Estado: \*\*N\/D\*\*/,'empty state does not crash');
{const v=render({...st,versions:{producao:'aaa1111',demo:{sha:'c64ae10',date:'05/12/2026 14:11'},head:'bdc25e6'}},now);
 assert.match(v,/Produção \(pública\): aaa1111/);assert.match(v,/Demo privada instalada: c64ae10/);assert.match(v,/HEAD\): bdc25e6 \(ainda não promovido à demo\)/,'production, demo and HEAD told apart (ChatGPT P1 painel)')}
console.log('notion-mirror ok: página sem endereço privado, e-mail, segredo ou caminho; decisões abertas e respondidas; leitura velha sinalizada');
