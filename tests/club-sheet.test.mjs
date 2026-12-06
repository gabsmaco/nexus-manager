// clube-ficha (7389625476): one reusable club sheet. The new-career sheet opens read-only from the standings and the
// market: no "start career" action, it never changes s.team, and real facts keep their labels (simulated vs real).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sh=readFileSync(new URL('../ui-shell.js',import.meta.url),'utf8');
const nc=readFileSync(new URL('../ui-newcareer.js',import.meta.url),'utf8'),lg=readFileSync(new URL('../ui-league.js',import.meta.url),'utf8'),mk=readFileSync(new URL('../ui-market.js',import.meta.url),'utf8');
assert.match(nc,/function sheet\(x,ro=false\)/,'one sheet, with a read-only mode');
assert.match(nc,/\$\{ro\?btn\('Fechar','close','','primary'\):btn\('Voltar','ncback','','ghost'\)\+btn\('Começar carreira/,'read-only shows only Close');
assert.match(nc,/function openSheet\(id\)\{[^\n]*if\(!m\|\|!T\[id\]\)return false/,'unknown club: nothing opens');
assert.match(nc,/players:0,roles:0,str:null/,'a club without players in the data opens with blanks, nothing invented');
assert.doesNotMatch(/function openSheet[\s\S]*?window\.NexusClubSheet/.exec(nc)[0],/s\.team\s*=|E\.initial|save\(/,'opening the sheet never changes or saves the career');
assert.match(nc,/closest\?\.\('\[data-a="clubsheet"\]'\);if\(!b\|\|on\(\)\)return/,'inactive while choosing a new career (that flow has its own sheet)');
assert.match(lg,/data-a="clubsheet" data-id="\$\{h\(t\.id\)\}"/,'standings: club names open the sheet');
assert.match(mk,/data-a="clubsheet" data-id="\$\{h\(club\)\}"/,'market: the player\'s club opens the sheet; free agents stay plain text');
assert.match(nc,/Notas, força e dificuldade são simulações do jogo/,'simulated vs real labels kept');
assert.match(sh,/data-a="clubsheet" data-id="\$\{h\(s\.team\)\}"/,'header: the career club opens its sheet');
console.log('club-sheet ok: header, ficha do clube reutilizável, só leitura na classificação e no mercado, sem mudar a carreira');
