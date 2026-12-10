// Lote L: the per-file provenance manifest covers EVERY crest/photo on disk (and the pack), removes nothing, and never calls an unknown origin "documented".
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,existsSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const out=join(mkdtempSync(join(tmpdir(),'prov-')),'m.json');execFileSync(process.execPath,['tools/media-provenance-files.mjs',out],{stdio:'pipe'});
const m=JSON.parse(readFileSync(out,'utf8')),paths=new Set(m.items.map(i=>i.path));
for(const d of ['logos','photos'])if(existsSync(d))for(const f of readdirSync(d))assert.ok(paths.has(d+'/'+f),'missing in manifest: '+d+'/'+f);
assert.equal(m.total,m.items.length);assert.equal(m.documentada+m.naoDocumentada,m.total);
for(const i of m.items)assert.ok(i.status==='documentada'?!!i.fonte:i.status.startsWith('origem não documentada'),'status '+i.path);
assert.ok(m.note.includes('NÃO significa que seja ilegítimo')&&m.note.includes('Nada foi removido'));
// the committed manifest is generated on the owner's machine (logos/ is not in Git); compare only where the same files exist
if(existsSync('logos')){const committed=JSON.parse(readFileSync('docs/business/media-provenance-files.json','utf8'));assert.equal(committed.total,m.total,'run node tools/media-provenance-files.mjs and commit the manifest');}
console.log('media-provenance-files: ok ('+m.total+' arquivos, '+m.documentada+' com fonte registrada)');
