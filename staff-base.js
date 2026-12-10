// Real coaching-staff base (step 1 of the staff market, ROADMAP). Facts and gameplay are kept apart:
// - facts (staff-data.js, NEXUS_STAFF_DATA): stable id, nick, public name if known, roles, region, employment status,
//   club history with source. No real salaries. Absence of information is DESCONHECIDO, never "free".
// - gameplay (attributes()): simulated 1-100 ratings derived deterministically from the documented history, with a
//   confidence level; always labelled as simulated and never a personal judgement.
(function(root){
 const ROLES={head:'Treinador principal',assistant:'Treinador assistente',strategic:'Treinador estratégico',positional:'Treinador de posição',analyst:'Analista',performance:'Preparador de performance',manager:'Gerente de equipe'};
 const STATUS={EMPREGADO:'Empregado',LIVRE_CONFIRMADO:'Livre (confirmado)',DESCONHECIDO:'Situação desconhecida',APOSENTADO:'Aposentado',RUMOR:'Rumor'};
 const ATTR={experience:'Experiência',draft:'Estratégia e draft',analysis:'Análise de adversário',training:'Treino e desenvolvimento',management:'Comunicação e gestão'};
 const isObj=o=>o&&typeof o==='object'&&!Array.isArray(o),day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v),https=u=>typeof u==='string'&&/^https:\/\//.test(u);
 const empty=()=>({schema:1,updatedAt:null,people:{}});
 // MediaWiki ignores the case of a title's first letter: "lp:abc" and "lp:Abc" are one wiki page, so one person.
 // The capitalised id stays; the other becomes an alias so saved careers still resolve it. Other case differences
 // (Shaquinn/ShaQuinn) are different pages and stay apart.
 const pageId=id=>String(id).replace(/^lp:(.)/,(m,c)=>'lp:'+c.toUpperCase());
 function samePage(data){
  if(!isObj(data?.people))return data;
  const people={...data.people},aliases={};
  for(const [id,p] of Object.entries(data.people)){
   const to=pageId(id),q=people[to];if(to===id||!isObj(p)||!isObj(q)||!Array.isArray(p.history)||!Array.isArray(q.history))continue;
   people[to]={...q,roles:[...new Set([...(q.roles||[]),...(p.roles||[])])],history:[...p.history,...q.history].sort((a,b)=>String(a?.from).localeCompare(String(b?.from)))};
   delete people[id];aliases[id]=to;
  }
  return {...data,people,aliases};
 }
 const DATA=samePage(isObj(root.NEXUS_STAFF_DATA)?root.NEXUS_STAFF_DATA:empty());
 // Returns a list of problems; never throws (corrupted input is reported, not fatal).
 function validate(data){
  const out=[];if(!isObj(data)||!isObj(data.people))return ['people ausente'];
  for(const [key,p] of Object.entries(data.people)){
   const at='pessoa '+key;if(!isObj(p)){out.push(at+': não é objeto');continue}
   if(p.id!==key)out.push(at+': id diferente da chave');
   if(typeof p.nick!=='string'||!p.nick.trim())out.push(at+': nick ausente');
   if(!Array.isArray(p.roles)||!p.roles.length||p.roles.some(r=>!ROLES[r]))out.push(at+': funções inválidas');
   if(!STATUS[p.status])out.push(at+': situação inválida');
   if('salary' in p||'weekly' in p)out.push(at+': salário real não é importado');
   const hist=Array.isArray(p.history)?p.history:null;if(!hist){out.push(at+': histórico ausente');continue}
   for(const [i,x] of hist.entries()){if(!isObj(x)||typeof x.team!=='string'||!x.team||!ROLES[x.role]||!day(x.from)||(x.to!=null&&!day(x.to))||(x.to&&x.to<x.from))out.push(at+`: histórico ${i} inválido`)}
   const open=hist.filter(x=>isObj(x)&&x.to==null).map(x=>x.team);
   // One person cannot hold incompatible links at the same time.
   if(new Set(open).size>1)out.push(at+': vínculos simultâneos em equipes diferentes');
   if(p.status==='EMPREGADO'&&(typeof p.team!=='string'||!p.team))out.push(at+': EMPREGADO exige equipe');
   if(p.status==='EMPREGADO'&&open.length&&open[0]!==p.team)out.push(at+': equipe atual difere do vínculo aberto');
   if(['LIVRE_CONFIRMADO','APOSENTADO'].includes(p.status)&&(p.team||open.length))out.push(at+': livre ou aposentado não pode ter vínculo aberto');
   if(['EMPREGADO','LIVRE_CONFIRMADO','APOSENTADO'].includes(p.status)&&!(isObj(p.source)&&https(p.source.url)&&day(p.source.published)))out.push(at+': situação afirmada exige fonte com link e data');
  }
  return out;
 }
 const people=(data=DATA)=>isObj(data?.people)?Object.values(data.people).filter(isObj):[];
 const byId=(id,data=DATA)=>{const k=data?.aliases?.[id]||id;return isObj(data?.people?.[k])?data.people[k]:null};
 // Only confirmed free agents can be offered a contract without a club negotiation.
 const freeAgents=(data=DATA)=>people(data).filter(p=>p.status==='LIVRE_CONFIRMADO');
 function unit(t){let h=2166136261;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>13;h=Math.imul(h,1274126177);return ((h^(h>>>16))>>>0)/4294967296}
 const clamp=v=>Math.max(1,Math.min(100,Math.round(v)));
 // Simulated ratings. Experience grows with documented years and clubs; each role adds its specialty. A small
 // id-derived offset (±3) separates people with identical histories. Sparse history => low confidence.
 const SPEC={head:{management:10,draft:8},assistant:{training:6,management:4},strategic:{draft:12,analysis:4},positional:{training:10},analyst:{analysis:12,draft:4},performance:{training:8,management:4},manager:{management:12}};
 function attributes(p,today='2026-12-02'){
  if(!isObj(p)||!Array.isArray(p.history))return null;
  const hist=p.history.filter(x=>isObj(x)&&day(x.from));
  const years=hist.reduce((n,x)=>n+Math.max(0,(Date.parse(x.to||today)-Date.parse(x.from))/31557600000),0);
  const clubs=new Set(hist.map(x=>x.team)).size;
  // Seniority lifts every attribute a little; it mostly amplifies the specialties of the documented roles (first
  // real batch: a long-tenured performance coach rated above head coaches in draft under the old flat formula).
  const base=38+Math.min(8,years*2)+Math.min(6,clubs*2),amp=1+Math.min(1,years/4);
  const out={};for(const k of Object.keys(ATTR))out[k]=base;
  out.experience=clamp(35+Math.min(55,years*7+clubs*2));
  for(const r of new Set([...(p.roles||[]),...hist.map(x=>x.role)]))for(const [k,v] of Object.entries(SPEC[r]||{}))out[k]+=v*amp;
  for(const k of Object.keys(ATTR))if(k!=='experience')out[k]=clamp(out[k]+(unit(p.id+':'+k)-.5)*6);
  const confidence=hist.length>=3&&years>=3?'alta':hist.length>=2||years>=1.5?'média':'baixa';
  return {simulated:true,confidence,years:Math.round(years*10)/10,clubs,values:out};
 }
 // Filtered, stably sorted list for the staff screen: role (any of the person's roles), status, team, free text over
 // nick, name and current/past teams. Employed first, then documented seniority, then nick.
 const RANK={EMPREGADO:0,LIVRE_CONFIRMADO:1,RUMOR:2,DESCONHECIDO:3,APOSENTADO:4};
 function query(opts={},data=DATA){
  const o=isObj(opts)?opts:{},q=String(o.q||'').trim().toLowerCase();
  return people(data).filter(p=>(!o.role||(p.roles||[]).includes(o.role))&&(!o.status||p.status===o.status)&&(!o.team||p.team===o.team)&&(!q||[p.nick,p.name,p.team,...(Array.isArray(p.history)?p.history:[]).map(x=>x&&x.team)].filter(Boolean).join(' ').toLowerCase().includes(q)))
   .map(p=>({p,a:attributes(p)})).sort((x,y)=>(RANK[x.p.status]??9)-(RANK[y.p.status]??9)||(y.a?.years||0)-(x.a?.years||0)||String(x.p.nick).localeCompare(String(y.p.nick))).map(x=>x.p);
 }
 // Side-by-side comparison of up to 3 people; per attribute, the best value(s) are flagged.
 function compare(ids,data=DATA){
  const list=[...new Set(Array.isArray(ids)?ids:[])].map(id=>byId(id,data)).filter(p=>p&&attributes(p)).slice(0,3).map(p=>({id:p.id,nick:p.nick,attr:attributes(p)}));
  const best={};for(const k of Object.keys(ATTR)){const m=Math.max(...list.map(x=>x.attr.values[k]));best[k]=list.filter(x=>x.attr.values[k]===m).map(x=>x.id)}
  return {people:list,best};
 }
 const teams=(data=DATA)=>[...new Set(people(data).map(p=>p.team).filter(Boolean))].sort();
 root.NexusStaff={ROLES,STATUS,ATTR,data:DATA,validate,people,byId,freeAgents,attributes,empty,query,compare,teams,samePage};
})(typeof window!=='undefined'?window:globalThis);
