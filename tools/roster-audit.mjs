// Roster coverage audit (CHATGPT-REVIEW 7398812487, 7398839433). Read-only: reports, never fills anything in.
// For each region: documented Tier 1 participants (league-base.js) and their vacant positions, plus how many catalogue
// teams have a full lineup (the pool the season builder uses where no participant list is documented).
// Usage: node tools/roster-audit.mjs [--json]
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const R=['top','jungle','mid','adc','sup'];
export function audit(D,Lg){
 const by=id=>R.filter(r=>!D.players.some(p=>p.team===id&&p.role===r));
 const regions=[...new Set(D.teams.map(t=>t.region||'(sem região)'))].sort();
 return regions.map(region=>{
  const teams=D.teams.filter(t=>(t.region||'(sem região)')===region),full=teams.filter(t=>!by(t.id).length).length;
  const t1=Lg?.tier1?.(region)||null,known=new Set(D.teams.map(t=>t.id));
  const parts=t1?(t1.teams||t1.participants||[]).map(id=>({id,absent:!known.has(id),vacant:known.has(id)?by(id):R})):[];
  return {region,teams:teams.length,full,tier1:t1?{league:t1.league,year:t1.year,source:t1.source||null}:null,participants:parts,
   incomplete:parts.filter(p=>p.vacant.length).length};
 });
}
if(process.argv[1]&&process.argv[1].replace(/\\/g,'/').endsWith('tools/roster-audit.mjs')){
 const ctx=vm.createContext({window:{},console});const run=f=>vm.runInContext(readFileSync(f,'utf8'),ctx,{filename:f});
 run('data.js');run('real-base.js');for(let i=0;i<7;i++)run('real-players-'+i+'.js');ctx.window.NEXUS_DATA=ctx.window.NEXUS_REAL;
 for(const f of ['leaguepedia-data.js','leaguepedia-adapter.js','league-base.js'])run(f);
 const out=audit(ctx.window.NEXUS_DATA,ctx.window.NexusLeagues);
 if(process.argv.includes('--json')){console.log(JSON.stringify(out,null,1));process.exit(0)}
 for(const r of out){
  console.log(`${r.region}: ${r.full}/${r.teams} clubes com as 5 posições`+(r.tier1?` · ${r.tier1.league} ${r.tier1.year}: ${r.incomplete} de ${r.participants.length} participantes incompletos`:' · sem lista de participantes documentada'));
  for(const p of r.participants.filter(p=>p.vacant.length))console.log(`  ${p.id}${p.absent?' (ausente do catálogo)':''}: vagas ${p.vacant.join(', ')}`);
 }
}
