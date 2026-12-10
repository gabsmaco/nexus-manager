// Lote L (MSG-137 item 6): per-file origin manifest for portraits and crests. READ-ONLY on the media: nothing is moved, hidden or removed.
// Lists logos/*, photos/* and the entries of nexus-portraits.zip (names only, same stored-ZIP walk as build.mjs); a file is "documentada" only when
// docs/business/media-provenance.json names it (dest) with a source page; everything else is "origem não documentada" (honest label, not a verdict).
// Usage: node tools/media-provenance-files.mjs [out=docs/business/media-provenance-files.json]
import {readFileSync,readdirSync,existsSync,writeFileSync} from 'node:fs';
const out=process.argv[2]||'docs/business/media-provenance-files.json';
const prov=JSON.parse(readFileSync('docs/business/media-provenance.json','utf8')).items||{};
const byDest=new Map();for(const [k,v] of Object.entries(prov))if(v&&v.dest)byDest.set(v.dest,{key:k,page:v.page||null,image:v.image||null,none:v.none||null});
const files=[];
for(const d of ['logos','photos'])if(existsSync(d))for(const f of readdirSync(d).sort())files.push({path:d+'/'+f,group:d==='logos'?'escudo':'foto'});
const pack=[];
if(existsSync('nexus-portraits.zip')){const b=readFileSync('nexus-portraits.zip');let o=0;while(o+30<=b.length&&b.readUInt32LE(o)===0x04034b50){const comp=b.readUInt32LE(o+18),nl=b.readUInt16LE(o+26),xl=b.readUInt16LE(o+28);pack.push(b.toString('ascii',o+30,o+30+nl));o+=30+nl+xl+comp}}
for(const p of pack)if(!files.some(x=>x.path===p))files.push({path:p,group:'retrato (pacote V12)'});
const items=files.map(f=>{const d=byDest.get(f.path);return d&&d.page&&!d.none?{...f,status:'documentada',fonte:d.page}:{...f,status:'origem não documentada'+(d&&d.none?' (a coleta falhou: '+d.none+')':'')}});
const count=s=>items.filter(i=>i.status.startsWith(s)).length;
const byGroup={};for(const i of items){const g=byGroup[i.group]||(byGroup[i.group]={total:0,documentada:0});g.total++;if(i.status==='documentada')g.documentada++}
const doc={schema:1,generatedBy:'node tools/media-provenance-files.mjs',note:'Manifesto por arquivo. "origem não documentada" significa que o repositório não registra a fonte daquele arquivo; NÃO significa que seja ilegítimo. Nada foi removido ou ocultado. Pedidos de remoção: página de contato (assunto Denúncia/Remoção).',total:items.length,documentada:count('documentada'),naoDocumentada:count('origem'),porGrupo:byGroup,items};
writeFileSync(out,JSON.stringify(doc,null,1)+'\n');console.log(JSON.stringify({total:doc.total,documentada:doc.documentada,naoDocumentada:doc.naoDocumentada,porGrupo:byGroup}))
