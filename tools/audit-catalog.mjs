// Catalogue audit (CHATGPT-REVIEW 7362840088, P1 step 2). Offline, read-only: never changes data.
// The tier of a team is DERIVED from the documented `league` field of its current LINEUP players (staff excluded:
// a coach's league reflects their own career), never from
// its name. Checks unique IDs, players pointing at missing teams, teams without region, shared short codes, empty teams,
// and conflicts between the documented Tier 1 participation (league-base.js) and the players' leagues.
// Usage: node tools/audit-catalog.mjs [--md docs/data/CATALOG-AUDIT.md]
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

export const TIER1_LEAGUES=new Set(['Circuit Brazilian League of Legends','LoL Champions Korea','Tencent LoL Pro League','LoL EMEA Championship','League of Legends Championship Series','League of Legends Championship Pacific']);
export function load(root=new URL('..',import.meta.url)){
 const ctx=vm.createContext({window:{}});const run=f=>vm.runInContext(readFileSync(new URL(f,root),'utf8'),ctx,{filename:f});
 run('real-base.js');for(let i=0;i<7;i++)run(`real-players-${i}.js`);try{run('team-org-data.js')}catch{}run('league-base.js');
 try{run('event-data.js')}catch{}
 try{run('staff-data.js')}catch{}
 return {R:ctx.window.NEXUS_REAL,L:ctx.window.NexusLeagues,EV:ctx.window.NEXUS_EVENT_DATA||null,S:ctx.window.NEXUS_STAFF_DATA||null};
}
// Staff checks (staff-data.js): unique ids, EMPREGADO linked to a team missing from the catalogue or without current
// players, and nicks that differ only by case or accents (possible duplicate: flagged, never merged).
export function staffAudit(S,R){
 if(!S)return null;const P=Array.isArray(S.people)?S.people:Object.values(S.people||{}),T=new Map(R.teams.map(t=>[t.id,t]));
 const ids=P.map(p=>p.id),dupIds=ids.filter((x,i)=>ids.indexOf(x)!==i),norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
 const by={};for(const p of P)(by[norm(p.nick)]??=[]).push(p.id);
 const emp=P.filter(p=>p.status==='EMPREGADO'&&p.team);
 return {people:P.length,duplicateIds:[...new Set(dupIds)],employedMissingTeam:emp.filter(p=>!T.has(p.team)).map(p=>p.id+' → '+p.team),employedNoRoster:emp.filter(p=>T.has(p.team)&&!R.players.some(x=>x.team===p.team)).map(p=>p.id+' → '+p.team),similarNicks:Object.values(by).filter(a=>a.length>1)};
}
export function audit({R,L,EV=null,S=null}){
 const reg=id=>EV?Object.entries(EV.events).filter(([,e])=>e.teams.includes(id)).map(([p])=>p):[];
 const T=new Map(R.teams.map(t=>[t.id,t])),count=(a,k)=>a.reduce((o,x)=>(o[k(x)]=(o[k(x)]||0)+1,o),{});
 const dup=a=>Object.entries(count(a,x=>x)).filter(([,n])=>n>1).map(([k])=>k);
 const LINEUP=new Set(['top','jungle','mid','adc','sup']);
 const teams=R.teams.map(t=>{const ps=R.players.filter(p=>p.team===t.id),lg=Object.entries(count(ps.filter(p=>p.league&&LINEUP.has(p.role)),p=>p.league)).sort((a,b)=>b[1]-a[1]);
  const league=lg[0]?.[0]||null;return {id:t.id,region:t.region||null,players:ps.length,league,tier:league?(TIER1_LEAGUES.has(league)?1:2):null}});
 const short={};for(const t of R.teams)(short[t.short]??=[]).push(t.id);
 const conflicts=[];
 for(const l of Object.values(L.LEAGUES))for(const [year,s] of Object.entries(l.seasons))for(const id of s.teams){
  const t=teams.find(x=>x.id===id);
  if(!t)conflicts.push({team:id,league:l.name,year,issue:'participante documentado ausente do catálogo'});
  else if(!t.players)conflicts.push({team:id,league:l.name,year,issue:'sem jogadores atuais no catálogo'});
  else if(t.tier===2)conflicts.push({team:id,league:l.name,year,issue:`jogadores atuais registrados em ${t.league}`});
 }
 const listed=new Set(Object.values(L.LEAGUES).flatMap(l=>Object.values(l.seasons).flatMap(s=>s.teams)));
 const unlisted=teams.filter(t=>t.tier===1&&!listed.has(t.id)&&Object.values(L.LEAGUES).some(l=>l.region===t.region));
 return {
  staff:staffAudit(S,R),
  org:L.academies?{academies:L.academies(),disbanded:R.teams.filter(t=>L.status(t.id)?.disbanded).map(t=>t.id),notFound:R.teams.filter(t=>!L.status(t.id)).length}:null,
  registrations:EV?{source:EV.source,events:Object.keys(EV.events).length,attempted:EV.attempted}:null,reg,
  totals:{teams:R.teams.length,players:R.players.length},
  errors:{duplicateTeamIds:dup(R.teams.map(t=>t.id)),duplicatePlayerIds:dup(R.players.map(p=>p.id)),missingTeams:[...new Set(R.players.filter(p=>p.team&&!T.has(p.team)).map(p=>p.team))],leagueData:[...L.validate()],duplicateStaffIds:S?staffAudit(S,R).duplicateIds:[]},
  warnings:{noRegion:teams.filter(t=>!t.region).map(t=>t.id),sharedShort:Object.entries(short).filter(([,a])=>a.length>1).map(([k,a])=>({short:k,teams:a})),empty:teams.filter(t=>!t.players).map(t=>t.id),conflicts,tier1NotListed:unlisted.map(t=>({team:t.id,registrations:reg(t.id)}))},
  byTier:count(teams,t=>t.tier===null?'sem dado':'Tier '+t.tier),teams
 };
}
function md(a){
 const L=x=>x.length?x.map(v=>'- '+(typeof v==='string'?v:JSON.stringify(v))).join('\n'):'- nenhum';
 return `# Auditoria do catálogo (gerada por \`node tools/audit-catalog.mjs --md\`)

Só leitura: nada foi alterado. O tier de cada equipe vem do campo \`league\` dos jogadores atuais (Leaguepedia, CC BY-SA 3.0), nunca do nome. Equipes sem jogadores atuais ficam sem tier.

- Equipes: ${a.totals.teams}; jogadores: ${a.totals.players}.
- Por tier derivado: ${Object.entries(a.byTier).map(([k,n])=>k+' '+n).join(', ')}.

## Erros (precisam ser zero)
- IDs de equipe repetidos: ${a.errors.duplicateTeamIds.length}
- IDs de jogador repetidos: ${a.errors.duplicatePlayerIds.length}
- Jogadores apontando para equipe inexistente: ${a.errors.missingTeams.length}
- Problemas em \`league-base.js\`: ${a.errors.leagueData.length}

## Conflitos com a participação documentada
${L(a.warnings.conflicts)}

## Equipes com jogadores de liga Tier 1 sem participação registrada na região
Com as inscrições coletadas (\`event-data.js\`, ${a.registrations?a.registrations.events+' páginas':'não coletadas'}), sem inferir resultado:
${L(a.warnings.tier1NotListed.map(x=>x.team+': '+(x.registrations.length?x.registrations.join('; '):'sem inscrição coletada')))}

## Avisos (verificar na fonte; nenhum foi corrigido por inferência)
### Sem região (${a.warnings.noRegion.length})
${L(a.warnings.noRegion)}

### Sigla compartilhada
${L(a.warnings.sharedShort.map(x=>x.short+': '+x.teams.join(', ')))}

### Sem jogadores atuais
${L(a.warnings.empty)}
${a.org?`
## Organização e status (\`team-org-data.js\`, Leaguepedia Teams)
Vínculo de Academy só quando duas equipes compartilham OrganizationPage documentada e só uma é participante Tier 1. Nenhum vínculo vem do nome.
### Academy documentadas
${L(a.org.academies.map(x=>x.academy+' → '+x.main+' ('+x.org+')'))}

### Extintas (IsDisbanded); ficam fora da divisão de acesso
${L(a.org.disbanded)}

- Equipes sem página encontrada na tabela Teams: ${a.org.notFound}.
`:''}
${a.staff?`
## Comissão técnica (\`staff-data.js\`, ${a.staff.people} pessoas)
Histórico documentado nunca é apagado. Os itens abaixo pedem revisão na fonte; nada foi fundido nem alterado.
### EMPREGADO em equipe ausente do catálogo
${L(a.staff.employedMissingTeam)}

### EMPREGADO em equipe sem jogadores atuais
${L(a.staff.employedNoRoster)}

### Apelidos que diferem só por maiúsculas ou acentos (possível duplicidade)
${L(a.staff.similarNicks.map(x=>x.join(', ')))}
`:''}`;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const a=audit(load()),i=process.argv.indexOf('--md');
 if(i>0)writeFileSync(process.argv[i+1]||'docs/data/CATALOG-AUDIT.md',md(a));
 console.log(JSON.stringify({totals:a.totals,errors:Object.fromEntries(Object.entries(a.errors).map(([k,v])=>[k,v.length])),conflicts:a.warnings.conflicts.length,noRegion:a.warnings.noRegion.length,tier1NotListed:a.warnings.tier1NotListed.map(x=>x.team)}));
 process.exit(Object.values(a.errors).some(v=>v.length)?1:0);
}
