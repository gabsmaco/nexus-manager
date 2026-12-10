// Local diagnostics: the text is built from a plain snapshot, says when the browser does not report something instead of
// inventing a number, and never carries a nickname, an e-mail or save content. The module is loaded with stand-in globals.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx={console,addEventListener(){},document:{readyState:'complete',getElementById:()=>null,querySelector:()=>null,addEventListener(){}},performance:{getEntriesByType:()=>[]},navigator:{userAgent:'Mozilla/5.0 Chrome/120.0.0.0 Safari/537.36'},screen:{width:1920,height:1080}};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(readFileSync(new URL('../ui-diag.js',import.meta.url),'utf8'),ctx);
const D=ctx.NexusDiag;assert.ok(D&&typeof D.text==='function');
const full={version:'abc1234',browser:'Chrome/120.0.0.0',screen:'1366×768',nav:{dcl:812.4,load:1530},long:{source:'long-animation-frame',count:3,worst:140},heap:52428800,storage:{usage:5242880,quota:1073741824},save:2097152,backups:4,errors:0};
const t=D.text(full);
for(const re of [/Versão: abc1234/,/Carga da página: DOM pronto 812 ms · carga completa 1530 ms/,/Quadros longos: 3 desde que a página abriu · pior 140 ms \(long-animation-frame\)/,/Memória do JavaScript: 50 MB/,/Armazenamento do navegador: 5\.0 MB de 1024 MB/,/Tamanho do save \(aprox\.\): 2\.0 MB/,/Cópias de segurança: 4/,/Erros na página: 0/,/Sem apelido, e-mail nem conteúdo do save/])assert.match(t,re,String(re));
// what the browser does not report is said so, never invented
const bare=D.text({long:{source:'',count:0,worst:0},errors:2});
for(const re of [/Versão: build local/,/Quadros longos: este navegador não informa/,/Memória do JavaScript: este navegador não informa/,/Armazenamento do navegador: este navegador não informa/,/Tamanho do save \(aprox\.\): sem save/,/Erros na página: 2/])assert.match(bare,re,String(re));
assert.doesNotMatch(t+bare,/@|apelido:|e-mail:/i,'no personal data in the text');
assert.equal(D.rows(full).length,10);
console.log('diag: ok');
