import fs from 'node:fs';
// open-after-release: never a duplicate window, never closes the demo in use, nothing below the memory floor.
import assert from 'node:assert/strict';
import {decide} from '../tools/open-after-release.mjs';
const base={memOk:true,panelUp:true,panelWindow:false,demoCurrent:'7e16fa2',demoRunning:null,launcher:'L'};
assert.deepEqual(decide(base),{monitor:'abrir janela',demo:'abrir versão 7e16fa2',notes:[]});
assert.match(decide({...base,panelWindow:true}).monitor,/já aberto/);
assert.match(decide({...base,demoRunning:'7e16fa2'}).demo,/já aberta/);
const old=decide({...base,demoRunning:'26d6948'});assert.match(old.demo,/mantida para não interromper/);assert.match(old.notes[0],/atalho/);
const low=decide({...base,memOk:false});assert.equal(low.monitor,null);assert.equal(low.demo,null);assert.match(low.notes[0],/memória/);
assert.match(decide({...base,demoCurrent:null}).demo,/nenhuma versão/);
assert.match(decide({...base,panelUp:false}).monitor,/guardião/);
// owner 2026-12-05: a new monitor version closes the current monitor and opens the updated one; the demo rule is unchanged
{const r=decide({memOk:true,panelUp:true,panelWindow:true,panelStale:true,demoCurrent:'b',demoRunning:'a',launcher:'x'});
 assert.match(r.monitor,/^versão nova/);assert.match(r.demo,/mantida para não interromper/);
 assert.equal(decide({memOk:true,panelUp:true,panelWindow:true,panelStale:false,demoCurrent:'b',demoRunning:'b',launcher:'x'}).monitor,'já aberto (nenhuma janela nova)');
 assert.match(decide({memOk:true,panelUp:false,panelWindow:true,panelStale:true,demoCurrent:null,launcher:null}).monitor,/fora do ar/);
 assert.equal(decide({memOk:false,panelUp:true,panelWindow:true,panelStale:true}).monitor,null,'below the memory floor nothing is closed or opened');
 const src=fs.readFileSync(new URL('../tools/open-after-release.mjs',import.meta.url),'utf8');
 assert.match(src,/notmatch 'keeper'/,'the keeper is never stopped');assert.match(src,/--app=http:\/\/127\.0\.0\.1:47620' -and \$_\.CommandLine -notmatch '--type='/,'only the monitor app window');
 assert.doesNotMatch(src,/launcher[^\n]*Stop-Process|Stop-Process[^\n]*launcher/,'the demo is never stopped')}
console.log('open-after-release ok: sem janelas duplicadas, demo em uso preservada, nada abaixo do piso de memória');
