// Crests and staff photos from Wikidata + Wikimedia Commons (CHATGPT-REVIEW 7412540176: research authorised sources;
// the Leaguepedia image CDN refuses with HTTP 403 and is NOT worked around). Only files whose Commons licence is public
// domain, CC0, CC BY or CC BY-SA are accepted; author, licence and page are recorded. Logos stay trademarks: private
// use only (logos/ and photos/ are outside Git), nothing is published; rights stay "pendente" until the owner authorises.
// Identity: the Wikidata item must be found by the exact name AND be described as esports/League of Legends; any
// ambiguity is skipped and reported, never guessed.
//   node tools/wikidata-media.mjs scan     -> discovery only (no download), writes .cache/wikidata-media/scan.json
//   node tools/wikidata-media.mjs fetch    -> downloads accepted files to .cache/lp-media/raw and records provenance
//   then: NEXUS_BROWSER=<edge> node tools/lp-media-apply.mjs   (existing converter, WebP at the game's paths)
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=process.env.DOM_DATA_ROOT||join(dirname(fileURLToPath(import.meta.url)),'..');
const OUT=join(ROOT,'.cache','wikidata-media'),RAW=join(ROOT,'.cache','lp-media','raw'),PROV=join(ROOT,'docs','business','media-provenance.json');
const UA={'user-agent':'nexus-manager-private-media-audit/1.0 (private, non-commercial)'};
const WAIT=Number(process.env.WD_WAIT_MS)||3000; // measured: ~1 req/s hit HTTP 429 after ~45 requests
export const LICENCE_OK=/^(public domain|pd\b|pd-|cc0|cc[- ]by(-sa)?[- ]\d)/i;
// generic words (organisation, team, club) are NOT identity: 2026-12-04 'BvP' matched 'Indian right-wing organisation'
export const TEAM_DESC=/e-?sports?|gaming|video ?games?|league of legends|jogos eletr[oô]nicos/i;
export const PERSON_DESC=/league of legends|e-?sports?|professional gamer|pro gamer|coach|treinador|jogador profissional|streamer/i;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){for(let i=0;i<2;i++){const r=await fetch(url,{headers:UA});if(r.status===429){await sleep(15000);continue}if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}throw new Error('HTTP 429')}
const wd=p=>'https://www.wikidata.org/w/api.php?format=json&origin=*&'+new URLSearchParams(p);
const commons=p=>'https://commons.wikimedia.org/w/api.php?format=json&origin=*&'+new URLSearchParams(p);
// exact-name candidates described as esports; returns {id,desc} or {skip:reason}
// a nickname is not identity (2026-12-04: staff 'Godv (Matías Cesaretti)' matched a Chinese player also called GodV):
// when our record carries the real name in parentheses, every word of it must appear in the item's label, aliases or
// description; otherwise the candidate is skipped, never guessed
export function realNameCheck(t,item){const m=/\(([^)]+)\)\s*$/.exec(String(t?.name||''));if(!m||t.kind==='crest')return null;
 const n=x=>String(x||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();const hay=n([item?.label,...(item?.aliases||[]),item?.description].join(' '));
 return n(m[1]).split(/\s+/).filter(w=>w.length>1).every(w=>hay.includes(w))?null:'nome real não confere com o item'}
export function pick(results,name,re){
 const n=s=>String(s||'').trim().toLowerCase();
 const exact=(results||[]).filter(r=>n(r.label)===n(name)||(r.aliases||[]).some(a=>n(a)===n(name))||n(r.match?.text)===n(name));
 const ok=exact.filter(r=>re.test(r.description||''));
 if(ok.length===1)return {id:ok[0].id,desc:ok[0].description};
 return {skip:ok.length>1?'mais de um item com esse nome':exact.length?'item sem descrição de esports':'nenhum item com esse nome exato'};
}
export function licenceOf(meta){const l=meta?.LicenseShortName?.value||'';return {licence:l,ok:LICENCE_OK.test(l.trim()),author:String(meta?.Artist?.value||'').replace(/<[^>]+>/g,'').trim().slice(0,200)||null,
 trademark:/trademark/i.test(meta?.Restrictions?.value||'')||/logo/i.test(meta?.ObjectName?.value||''),licenceUrl:meta?.LicenseUrl?.value||null}}
async function lookup(t){
 const name=t.kind==='crest'?t.name.replace(/ Academy$/,' Academy'):t.nick||t.name;
 const s=await get(wd({action:'wbsearchentities',search:name,language:'en',uselang:'en',type:'item',limit:'10'}));await sleep(WAIT);
 const p=pick(s.search,name,t.kind==='crest'?TEAM_DESC:PERSON_DESC);if(p.skip)return {skip:p.skip};
 const rn=realNameCheck(t,s.search.find(r=>r.id===p.id));if(rn)return {skip:rn};
 const e=await get(wd({action:'wbgetclaims',entity:p.id,property:t.kind==='crest'?'P154':'P18'}));await sleep(WAIT);
 const c=Object.values(e.claims||{})[0]?.[0]?.mainsnak?.datavalue?.value;if(!c)return {skip:'item sem '+(t.kind==='crest'?'logo (P154)':'foto (P18)'),item:p.id};
 const im=await get(commons({action:'query',titles:'File:'+c,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'320'}));await sleep(WAIT);
 const ii=Object.values(im.query?.pages||{})[0]?.imageinfo?.[0];if(!ii)return {skip:'arquivo ausente no Commons',item:p.id};
 const L=licenceOf(ii.extmetadata);if(!L.ok)return {skip:'licença não aceita: '+(L.licence||'?'),item:p.id,file:c};
 return {item:p.id,desc:p.desc,file:c,page:ii.descriptionurl,thumb:ii.thumburl||ii.url,...L};
}
async function main(mode){
 const LP=await import('./lp-media.mjs');const D=LP.load(),T=LP.targets(D),P=existsSync(PROV)?JSON.parse(readFileSync(PROV,'utf8')):{schema:1,items:{}};
 // only what still has no image: crests without a file, staff without a photo
 const kind=(process.argv.find(x=>x.startsWith('--kind='))||'').slice(7);
 const todo=T.filter(t=>!P.items[t.key]?.file&&(!kind||t.kind===kind));const staffById=new Map(D.staff.map(s=>[s.id,s]));
 for(const t of todo)if(t.kind==='staff')t.nick=staffById.get(t.id)?.nick||t.name;
 mkdirSync(OUT,{recursive:true});const scanF=join(OUT,'scan.json');const prev=existsSync(scanF)?JSON.parse(readFileSync(scanF,'utf8')):{};
 const res={...prev};let n=0;
 for(const t of todo){if(res[t.key]&&!process.argv.includes('--rescan'))continue;
  try{res[t.key]={kind:t.kind,name:t.nick||t.name,dest:t.dest,...await lookup(t)}}catch(e){res[t.key]={kind:t.kind,name:t.name,error:e.message};if(/429|403/.test(e.message)){delete res[t.key];console.log('limite do servidor; parando com respeito ao limite');break}}
  if(++n%10===0){writeFileSync(scanF,JSON.stringify(res,null,1));console.log('verificados',n,'/',todo.length)}}
 writeFileSync(scanF,JSON.stringify(res,null,1));
 const v=Object.values(res),acc=v.filter(x=>x.thumb);
 console.log(`alvos ${todo.length} · aceitos ${acc.length} (escudos ${acc.filter(x=>x.kind==='crest').length}, comissão ${acc.filter(x=>x.kind==='staff').length}) · ignorados ${v.filter(x=>x.skip).length} · erros ${v.filter(x=>x.error).length}`);
 if(mode!=='fetch')return;
 mkdirSync(RAW,{recursive:true});let got=0;
 for(const [key,x] of Object.entries(res)){if(!x.thumb||P.items[key]?.file||P.items[key]?.rejected)continue;// a rejection recorded by review is final
  const r=await fetch(x.thumb,{headers:UA});await sleep(WAIT);if(!r.ok){console.log('falhou',x.name,r.status);continue}
  const ext=(x.thumb.match(/\.(png|jpe?g|webp|gif)(?:$|\?)/i)?.[1]||'png').toLowerCase().replace('jpeg','jpg');const file='wd-'+key.replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.'+ext;
  writeFileSync(join(RAW,file),Buffer.from(await r.arrayBuffer()));
  P.items[key]={...P.items[key],kind:x.kind,name:x.name,dest:x.dest,file,none:undefined,source:'Wikimedia Commons via Wikidata',wikidata:'https://www.wikidata.org/wiki/'+x.item,commons:x.page,licence:x.licence,licenceUrl:x.licenceUrl,author:x.author,trademark:x.trademark,rights:'pendente (uso privado; marca registrada: publicação exige autorização do titular)',fetchedAt:new Date().toISOString()};
  got++}
 P.updatedAt=new Date().toISOString();writeFileSync(PROV+'.tmp',JSON.stringify(P,null,1)+'\n');renameSync(PROV+'.tmp',PROV);console.log('baixados',got);
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main(process.argv[2]||'scan');
