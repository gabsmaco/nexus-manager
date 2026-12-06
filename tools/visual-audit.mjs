// Visual coverage audit (DOM-TEASER-02 / CHATGPT-REVIEW 7400875892): EVERY record, no sampling.
//   node tools/visual-audit.mjs [--write]   -> docs/dev/VISUAL-AUDIT.md
// Categories: players (by league), coaching staff (by role), teams (crest). For each: total, with an image in the
// local collection, missing, rights pending, broken reference. Identity rule for staff portraits: the staff nickname
// must equal a catalogue player id with a portrait AND that player must share a team (history) or region with the
// staff member; otherwise the portrait is NOT used (ambiguous). Nothing is downloaded; nothing is inferred.
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
// file names are ASCII slugs of the id: accents stripped, letters without an ASCII base (đ) dropped
const slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
// portrait pack file names (stored ZIP; names read from the local headers, same format build.mjs verifies)
export function packNames(buf){const out=[];let o=0;while(o+30<=buf.length&&buf.readUInt32LE(o)===0x04034b50){const n=buf.readUInt16LE(o+26),x=buf.readUInt16LE(o+28),c=buf.readUInt32LE(o+18);out.push(buf.toString('ascii',o+30,o+30+n));o+=30+n+x+c}return out}
export function loadData(root=ROOT){
 const ctx=vm.createContext({window:{},console:{log(){},warn(){}}});
 for(const f of ['data.js','real-base.js',...Array.from({length:7},(_,i)=>'real-players-'+i+'.js'),'staff-data.js'])vm.runInContext(readFileSync(join(root,f),'utf8'),ctx);
 return {D:ctx.window.NEXUS_REAL,S:ctx.window.NEXUS_STAFF_DATA};
}
// staff -> portrait path, only with identity evidence (shared team in history, or same region)
export function staffPortraits(D,S,files){
 const byId=new Map(D.players.map(p=>[norm(p.id),p])),have=new Set(files),out={},ambiguous=[];
 for(const st of Object.values(S.people||{})){
  const p=byId.get(norm(st.nick));if(!p)continue;const path=p.localPhotoPath;if(!path||!have.has(path))continue;
  const teams=new Set([...(p.history||[]).map(h=>norm(h.team)),norm(p.team),norm(p.teamLast)].filter(Boolean));// empty fields are not evidence
  const shared=(st.history||[]).some(h=>norm(h.team)&&teams.has(norm(h.team)))||(!!norm(st.team)&&teams.has(norm(st.team)));
  const region=p.region&&st.region&&norm(p.region)===norm(st.region);
  if(shared||region)out[st.id]=path;else ambiguous.push(st.id);
 }
 return {map:out,ambiguous};
}
export function audit({D,S,files}){
 const have=new Set(files);
 const players={};
 for(const p of D.players){const k=p.league||p.region||'?';const r=players[k]??={total:0,image:0,missing:0,broken:0};r.total++;
  if(!p.localPhotoPath)r.missing++;else if(have.has(p.localPhotoPath))r.image++;else r.missing++;
  if(p.localPhotoPath&&!/^photos\/[-a-zA-Z0-9_.]+\.webp$/.test(p.localPhotoPath))r.broken++}
 // a portrait file whose name does not belong to any player is an orphan (possible wrong association)
 const used=new Set(D.players.map(p=>p.localPhotoPath)),orphans=files.filter(f=>!used.has(f));
 // identity: the file name should be the player id (normalised); otherwise flagged for review
 const mismatch=D.players.filter(p=>p.localPhotoPath&&have.has(p.localPhotoPath)&&slug(p.localPhotoPath.replace(/^photos\/|\.webp$/g,''))!==slug(p.id)).map(p=>p.id);
 const sp=staffPortraits(D,S,files),staff={};
 for(const st of Object.values(S.people||{}))for(const role of st.roles||['?']){const r=staff[role]??={total:0,image:0,missing:0,employed:0,employedImage:0};r.total++;
  if(sp.map[st.id])r.image++;else r.missing++;if(st.status==='EMPREGADO'){r.employed++;if(sp.map[st.id])r.employedImage++}}
 const teams={};
 for(const t of D.teams){const k=t.region||'?';const r=teams[k]??={total:0,crestFile:0,fallback:0};r.total++;if(t.localLogoPath&&have.has(t.localLogoPath))r.crestFile++;else r.fallback++}
 return {players,staff,teams,orphans,mismatch,staffMap:sp.map,ambiguous:sp.ambiguous};
}
// Staff photos fetched from Leaguepedia by tools/lp-media.mjs: the person's own page is the identity evidence.
export function lpStaffMap(prov){const out={};for(const v of Object.values(prov?.items||{}))if(v&&v.kind==='staff'&&v.id&&v.file&&/^photos\/staff-[-a-z0-9_.]+\.webp$/.test(v.dest||''))out[v.id]=v.dest;return Object.fromEntries(Object.entries(out).sort())}
export const readLpProv=()=>{const f=join(ROOT,'docs/business/media-provenance.json');return existsSync(f)?JSON.parse(readFileSync(f,'utf8')):{items:{}}};
export function report(a,meta){
 const sum=o=>Object.values(o).reduce((s,r)=>{for(const k in r)s[k]=(s[k]||0)+r[k];return s},{});
 const tbl=(o,cols)=>['| grupo | '+cols.join(' | ')+' |','|'+'---|'.repeat(cols.length+1),...Object.entries(o).sort((x,y)=>y[1].total-x[1].total).map(([k,r])=>'| '+k+' | '+cols.map(c=>r[c]??0).join(' | ')+' |'),'| **total** | '+cols.map(c=>'**'+(sum(o)[c]??0)+'**').join(' | ')+' |'].join('\n');
 return `# Auditoria visual — cobertura de imagens (todos os registros)\n\nGerado por \`node tools/visual-audit.mjs --write\` em ${meta.date}. Base: catálogo do repositório, \`staff-data.js\` e o pacote local \`nexus-portraits.zip\` (${meta.files} retratos, SHA-256 fixado em build.mjs). Nada foi baixado.\n\n**Direitos:** a origem e a autorização do pacote de retratos V12 e de qualquer escudo estão **pendentes de decisão do titular** (gate PI, tarefa pi-gate). Toda imagem abaixo conta como "pendente de direitos" para uso público; a build \`--pi-neutro\` remove todas.\n\n## Jogadores por liga\nimage = retrato presente no acervo local; missing = sem retrato (fallback próprio com iniciais, rotulado); broken = caminho inválido.\n\n${tbl(a.players,['total','image','missing','broken'])}\n\n- Retratos órfãos (arquivo sem jogador): ${a.orphans.length}${a.orphans.length?' — '+a.orphans.slice(0,20).join(', '):''}\n- Nome de arquivo diferente do id do jogador (revisar identidade): ${a.mismatch.length}${a.mismatch.length?' — '+a.mismatch.slice(0,20).join(', '):''}\n\n## Comissão técnica por função\nRetrato usado só quando o apelido coincide com um jogador do catálogo com retrato **e** há evidência de identidade (time em comum no histórico ou mesma região). Casos sem evidência ficam sem retrato: ${a.ambiguous.length}${a.ambiguous.length?' ('+a.ambiguous.join(', ')+')':''}.\n\n${tbl(a.staff,['total','image','missing','employed','employedImage'])}\n\n## Times — escudos\ncrestFile = arquivo de escudo no acervo; fallback = escudo provisório original gerado em código (forma, cores e monograma próprios), rotulado "escudo oficial pendente de autorização".\n\n${tbl(a.teams,['total','crestFile','fallback'])}\n\n## Limites\n- Esta auditoria verifica presença, caminho e identidade por id/apelido; **não** verifica se a pessoa da foto é a pessoa certa (isso exige revisão visual: amostra antes/depois enviada ao Gemini).\n- Nenhum escudo oficial existe no repositório; nenhum foi copiado de terceiros.\n`;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const files=packNames(readFileSync(join(ROOT,'nexus-portraits.zip'))).concat(...['photos','logos'].map(d=>existsSync(join(ROOT,d))?readdirSync(join(ROOT,d)).map(f=>d+'/'+f):[]));
 const {D,S}=loadData(),a=audit({D,S,files}),md=report(a,{date:new Date().toISOString().slice(0,10),files:files.length});
 if(process.argv.includes('--write')){writeFileSync(join(ROOT,'docs/dev/VISUAL-AUDIT.md'),md);writeFileSync(join(ROOT,'staff-photos.js'),'/* Staff portraits from the local collection, only with identity evidence. Generated by tools/visual-audit.mjs. */\nwindow.NEXUS_STAFF_PHOTOS='+JSON.stringify(a.staffMap)+';\n/* Staff photos from Leaguepedia (private use; docs/business/media-provenance.json); shown only when the file is hosted. */\nwindow.NEXUS_STAFF_PHOTOS_LP='+JSON.stringify(lpStaffMap(readLpProv()))+';\n');console.log('docs/dev/VISUAL-AUDIT.md e staff-photos.js gravados')}
 else console.log(md);
}
