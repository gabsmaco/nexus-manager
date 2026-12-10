// Lote C: the data report is READ-ONLY and its numbers are consistent (and match what the audit found for the two counts that share a definition).
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const o=JSON.parse(execFileSync(process.execPath,['tools/data-sanitize-report.mjs','--today','2026-12-10'],{encoding:'utf8'}));
const L=o['...dos quais agente livre pela regra proposta (ultima passagem ha ate 540 dias)'],S=o['...dos quais sem vinculo recente'];
assert.equal(L+S,o.semTimeSemMarcaDeInativo,'the two groups add up');assert.ok(o.semTimeSemMarcaDeInativo>=600&&o.semTimeSemMarcaDeInativo<=650,'625 sem time e sem marca (auditoria): '+o.semTimeSemMarcaDeInativo);
assert.ok(o.contratosVencidosComTimeAtual>=200&&o.contratosVencidosComTimeAtual<=225,'211 contratos vencidos (auditoria): '+o.contratosVencidosComTimeAtual);
const src=readFileSync('tools/data-sanitize-report.mjs','utf8');assert.ok(!/writeFileSync\((?!'docs\/dev\/DATA-SANITIZE-REPORT\.md')/.test(src),'the tool writes only its own report');
console.log('data-sanitize-report: ok');
