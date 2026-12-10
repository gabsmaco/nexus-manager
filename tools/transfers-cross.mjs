// Cross the roster arts of @ratotolol (docs/dev/infographic-rosters-2027.json, a LEAK layer) with the catalogue (plan 100, item 5.1; MSG-094).
// Read-only report: for each name the art lists, is the player in the catalogue, and at which club NOW? "bate" (already there), "em outro clube", "sem cadastro", "ambiguo".
// It NEVER moves anybody and never marks anything OFICIAL: the art is a non-official source with attribution; only tools/transfers-apply.mjs (official source + 2 independent domains) moves players.
//   node tools/transfers-cross.mjs [--md]
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export function cross(art,cat){
 const byName=new Map();for(const p of cat.players||[]){const k=norm(p.name);if(!byName.has(k))byName.set(k,[]);byName.get(k).push(p)}
 const teamName=id=>((cat.teams||[]).find(t=>t.id===id)||{}).name||id||null;
 const rows=[];
 for(const [club,c] of Object.entries(art.clubs||{})){
  const groups=[['listed',c.listed||[]],['arriving',c.arriving||[]],['negotiating',c.negotiating||[]],['stays',(c.stays||[]).map(name=>({name}))]];
  for(const [kind,list] of groups)for(const x of list){
   const hits=byName.get(norm(x.name))||[];let state,at=null;
   if(!hits.length)state='sem cadastro';else if(hits.length>1)state='ambiguo ('+hits.length+' homonimos)';
   else{at=teamName(hits[0].team||null);state=hits[0].team===club||at===club?'bate (ja esta no clube)':(hits[0].team?'em outro clube':'sem clube')}
   rows.push({club,kind,name:x.name,role:x.role||null,state,at})}}
 return rows}
const isMain=process.argv[1]&&process.argv[1].endsWith('transfers-cross.mjs');
if(isMain){
 const ctx=vm.createContext({window:{},console:{log(){},warn(){}}});
 vm.runInContext(readFileSync(join(ROOT,'data.js'),'utf8'),ctx);vm.runInContext(readFileSync(join(ROOT,'real-base.js'),'utf8'),ctx);
 for(let i=0;i<7;i++)vm.runInContext(readFileSync(join(ROOT,'real-players-'+i+'.js'),'utf8'),ctx);
 const art=JSON.parse(readFileSync(join(ROOT,'docs/dev/infographic-rosters-2027.json'),'utf8')),rows=cross(art,ctx.window.NEXUS_REAL);
 const tot={};for(const r of rows){const k=r.state.split(' (')[0];tot[k]=(tot[k]||0)+1}
 console.log('Fonte: '+art.source.author+' (arte, nao oficial). '+rows.length+' nomes: '+JSON.stringify(tot));
 for(const r of rows)console.log(` ${r.club.padEnd(16)} ${r.kind.padEnd(11)} ${r.name.padEnd(10)} ${r.state}${r.at&&!r.state.startsWith('bate')?' -> hoje: '+r.at:''}`);
}
