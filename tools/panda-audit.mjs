// League audit against PandaScore (owner's order of 2026-12-08). Read only: writes a report to .cache/panda/ and changes
// nothing in the game. The token comes from the PANDASCORE_TOKEN variable and is never printed or stored. Responses are
// cached on disk, with a pause between requests (free plan).
//   node tools/panda-audit.mjs
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {load} from './engine-audit.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),OUT=join(ROOT,'.cache','panda');
const WANT={CBLOL:/^cblol$/i,LCK:/^lck$/i,LPL:/^lpl$/i,LEC:/^lec$/i,LCS:/^(lcs|lta north)$/i,LCP:/^lcp$/i};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const norm=n=>String(n||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[øØ]/g,'o').toLowerCase().replace(/[^a-z0-9]/g,'');

async function get(path){
 const file=join(OUT,'raw',path.replace(/[^a-z0-9]+/gi,'_')+'.json');
 if(existsSync(file))return JSON.parse(readFileSync(file,'utf8'));
 const token=process.env.PANDASCORE_TOKEN;if(!token)throw new Error('PANDASCORE_TOKEN não está definido neste terminal');
 const r=await fetch('https://api.pandascore.co'+path,{headers:{Authorization:'Bearer '+token,Accept:'application/json','User-Agent':'league-audit'}});
 if(!r.ok)throw new Error('PandaScore '+r.status+' em '+path.split('?')[0]);
 const body=await r.json();writeFileSync(file,JSON.stringify(body));await sleep(1200);return body;
}

mkdirSync(join(OUT,'raw'),{recursive:true});
const E=load(),players=Object.values(E.P||{});
const c=vm.createContext({window:{}});vm.runInContext(readFileSync(join(ROOT,'league-base.js'),'utf8'),c);
const LEAGUES=(c.window.NexusLeagues||c.NexusLeagues).LEAGUES;
const ids=Object.keys(E.T),byName=new Map(ids.map(id=>[norm(E.T[id].name||id),id]));
const leagues=[];for(let page=1;page<=10;page++){const l=await get('/lol/leagues?per_page=100&page='+page);leagues.push(...l);if(l.length<100)break}
const report={at:new Date().toISOString(),leagues:{}};
for(const [key,re] of Object.entries(WANT)){
 const same=leagues.filter(l=>re.test(l.name)),league=same[0];
 if(!league){report.leagues[key]={error:'liga não encontrada na PandaScore'};continue}
 // latest regular stage already started (not the playoffs, not a preseason event with guests)
 const all=[];for(const l of same)all.push(...await get(`/leagues/${l.id}/tournaments?sort=-begin_at&per_page=30`));
 const list=all.filter(t=>t.begin_at&&t.begin_at<report.at).sort((a,b)=>b.begin_at.localeCompare(a.begin_at));
 const main=list.find(t=>/regular|group|round|season/i.test(t.name)&&!/playoff|elimination|final|qualif|promotion|play-?in/i.test(t.name))||list[0];
 if(!main){report.leagues[key]={error:'sem torneio'};continue}
 const recentNames=list.slice(0,6).map(t=>[t.serie?.full_name,t.name,t.begin_at.slice(0,10)].filter(Boolean).join(' '));
 const rosters=await get(`/tournaments/${main.id}/rosters`).catch(e=>({error:e.message}));
 const entries=rosters.rosters||[];
 const mine=LEAGUES[key]?.seasons?.['2026']?.teams||[];
 const teams=entries.map(t=>{const id=byName.get(norm(t.name))||null;
  const theirs=(t.players||[]).map(p=>({nick:p.name,role:p.role||null,active:p.active!==false}));
  const ours=id?players.filter(p=>p.team===id).map(p=>p.name||p.id):[];
  const has=new Set(ours.map(norm)),their=new Set(theirs.map(p=>norm(p.nick)));
  return {panda:t.name,ours:id,players:theirs,gamePlayers:ours,missingInGame:theirs.filter(p=>!has.has(norm(p.nick))).map(p=>p.nick),extraInGame:ours.filter(n=>!their.has(norm(n)))}});
 const pandaIds=new Set(teams.map(t=>t.ours).filter(Boolean));
 report.leagues[key]={league:league.name,recent:recentNames,tournament:[main.serie?.full_name,main.name].filter(Boolean).join(' · '),begin:main.begin_at,image:league.image_url||null,
  rosterError:rosters.error||null,teams,gameOnly:mine.filter(n=>!pandaIds.has(n)),teamsTotal:{game:mine.length,panda:teams.length}};
}
writeFileSync(join(OUT,'liga-audit.json'),JSON.stringify(report,null,1));
for(const [k,l] of Object.entries(report.leagues)){
 if(l.error){console.log(`\n${k}: ${l.error}`);continue}
 console.log(`\n== ${k} · ${l.tournament} (${l.begin.slice(0,10)}) · jogo ${l.teamsTotal.game} × PandaScore ${l.teamsTotal.panda}${l.rosterError?' · '+l.rosterError:''}`);
 if(l.gameOnly.length)console.log('  só no jogo: '+l.gameOnly.join(', '));
 for(const t of l.teams)console.log(`  ${t.panda}${t.ours?'':' [FORA DO CATÁLOGO]'}: PandaScore ${t.players.length}, jogo ${t.gamePlayers.length}`+(t.missingInGame.length?` · falta: ${t.missingInGame.join(', ')}`:'')+(t.extraInGame.length?` · sobra: ${t.extraInGame.join(', ')}`:''));
}
