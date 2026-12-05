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
// retention of the monitor's own profile: only rebuildable caches are removed, only inside a dom-panel-edge folder
{const {pruneProfile,PRUNE}=await import('../tools/open-after-release.mjs');const fs=await import('node:fs'),os=await import('node:os'),path=await import('node:path');
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'nx-prune-')),prof=path.join(base,'dom-panel-edge');
 for(const d of ['component_crx_cache','Default/Cache','Default/Local Storage'])fs.mkdirSync(path.join(prof,d),{recursive:true});
 fs.writeFileSync(path.join(prof,'component_crx_cache','a.bin'),Buffer.alloc(2048));fs.writeFileSync(path.join(prof,'Default','Local Storage','keep.db'),'x');fs.writeFileSync(path.join(prof,'Default','Preferences'),'{}');
 const r=pruneProfile(prof);if(r.freed<2048)throw new Error('freed '+r.freed);
 if(fs.existsSync(path.join(prof,'component_crx_cache'))||fs.existsSync(path.join(prof,'Default','Cache')))throw new Error('cache kept');
 if(!fs.existsSync(path.join(prof,'Default','Local Storage','keep.db'))||!fs.existsSync(path.join(prof,'Default','Preferences')))throw new Error('user state removed');
 const other=path.join(base,'Documents');fs.mkdirSync(path.join(other,'component_crx_cache'),{recursive:true});if(pruneProfile(other).skipped!=='perfil inesperado'||!fs.existsSync(path.join(other,'component_crx_cache')))throw new Error('other folder touched');
 if(PRUNE.some(p=>/Local Storage|Cookies|Preferences|IndexedDB/.test(p)))throw new Error('state in prune list');
 fs.rmSync(base,{recursive:true,force:true});console.log('open-after-release ok: retenção do perfil do monitor só remove cache recriável, nunca estado nem outra pasta')}
