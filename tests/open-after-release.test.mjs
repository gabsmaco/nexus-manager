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
console.log('open-after-release ok: sem janelas duplicadas, demo em uso preservada, nada abaixo do piso de memória');
