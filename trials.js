// Talent trials ("peneiras", ROADMAP P1 item 6). Wraps the public NexusEngine API; no engine core change.
// - Every candidate is FICTIONAL: a generated gamer tag (checked against the real catalogue so it never matches a real
//   player), no real name, no age or personal data. The interface labels them and every rating as simulated.
// - Flow: open a trial (budget = scouts + slots) → test matches narrow each estimate → committee opinion → shortlist
//   (max 3) → invite to the club's base (max 12 prospects) → close. Potential of a prospect is revealed gradually.
// - Deterministic: outcomes derive from a hash of team + trial id + candidate index; no Math.random.
// - Save: s.trials={version:1,seq,campaign,prospects[≤12],history[≤20]}, migrated idempotently from any old or broken value.
// - Promotion of a prospect to the main roster is a later step (the match engine only plays catalogue players).
(function(g){
 const E=g.NexusEngine;if(!E||E.trialsInfo)return;
 const ROLES=['top','jungle','mid','adc','sup'],isObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 const COST={scout:15000,slot:4000,invite:2000},MAX={matches:3,short:3,prospects:12,history:20};
 const A=['ka','ze','vo','ri','lu','ny','to','sa','mi','re','xa','do','fe','qu','ba','ty','ze','ro','ve','ki'],B=['lor','rin','vex','mak','dun','sil','nox','ter','pha','gon','lis','zar','dor','wyn','tek','mor'];
 function hash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
 const unit=str=>hash(str)/4294967296,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
 const D=()=>g.NEXUS_DATA||g.NEXUS_REAL||{players:[]};
 let realNames=null;const real=()=>realNames||(realNames=new Set(D().players.map(p=>String(p.name||'').toLowerCase())));
 function migrateTrials(s){
  if(!isObj(s.trials)||s.trials.version!==1)s.trials={version:1,seq:0,campaign:null,prospects:[],history:[]};
  const t=s.trials;if(!Number.isInteger(t.seq)||t.seq<0)t.seq=0;
  const okC=c=>isObj(c)&&typeof c.tid==='string'&&typeof c.tag==='string'&&ROLES.includes(c.role)&&Number.isFinite(c.now)&&Number.isFinite(c.pot)&&Number.isFinite(c.lo)&&Number.isFinite(c.hi);
  if(!isObj(t.campaign)||typeof t.campaign.id!=='string'||!Array.isArray(t.campaign.candidates))t.campaign=null;
  else{t.campaign.candidates=t.campaign.candidates.filter(okC);t.campaign.matches=cl(Number(t.campaign.matches)||0,0,MAX.matches);}
  t.prospects=(Array.isArray(t.prospects)?t.prospects:[]).filter(p=>okC(p)&&Number.isFinite(p.day)).slice(0,MAX.prospects);
  t.history=(Array.isArray(t.history)?t.history:[]).filter(h=>isObj(h)&&typeof h.id==='string'&&Number.isFinite(h.day)).slice(0,MAX.history);
  return t;
 }
 function tag(seed,taken){for(let k=0;k<20;k++){const h=hash(seed+':'+k),n=A[h%A.length]+B[(h>>>8)%B.length]+(k>4?String(h%90+10):''),name=n[0].toUpperCase()+n.slice(1);
  if(!real().has(name.toLowerCase())&&!taken.has(name.toLowerCase()))return name}return 'Prospecto'+(hash(seed)%9000+1000)}
 // Estimate of potential: a range around the truth, narrower with more scouts and more test matches. Deterministic noise.
 function estimate(c,width,seed){const off=(unit(seed)-.5)*width*.6,mid=c.pot+off;return {lo:cl(Math.round(mid-width/2),30,99),hi:cl(Math.round(mid+width/2),30,99)}}
 function opinion(c){const mid=(c.lo+c.hi)/2;return mid>=78?'Recomendado':mid>=68?'Observar':'Dispensar'}
 function charge(s,label,n){if(s.sandbox)return '';if(s.money<n)return 'Saldo insuficiente.';s.money-=n;const c=E.migrateCareer(s);c.spent=(Number(c.spent)||0)+n;c.ledger.unshift({day:s.day,label,amount:-n});if(c.ledger.length>150)c.ledger.length=150;return ''}
 E.migrateTrials=migrateTrials;
 E.trialCost=(scouts,slots)=>COST.scout*scouts+COST.slot*slots;
 E.trialOpen=function(s,scouts=1,slots=6){
  const t=migrateTrials(s);if(t.campaign)return 'Já existe uma peneira em andamento.';
  if(![1,2,3].includes(scouts)||![4,6,8].includes(slots))return 'Configuração de peneira inválida.';
  if(!s.sandbox&&E.migrateCareer(s).debt>0)return 'Quite a dívida salarial antes de abrir uma peneira.';
  const cost=E.trialCost(scouts,slots),err=charge(s,'Peneira de talentos (simulada)',cost);if(err)return err;
  t.seq++;const id='pn'+t.seq,taken=new Set([...t.prospects.map(p=>p.tag.toLowerCase())]),candidates=[],width=26-5*scouts;
  for(let i=0;i<slots;i++){const seed=s.team+':'+id+':'+i,now=Math.round(40+unit(seed+':n')*22),pot=cl(Math.round(now+8+unit(seed+':p')*30),50,95);
   const name=tag(seed,taken);taken.add(name.toLowerCase());const c={tid:id+'-'+i,tag:name,role:ROLES[hash(seed+':r')%5],now,pot,lo:0,hi:0,short:false,invited:false};Object.assign(c,estimate(c,width,seed+':e0'));candidates.push(c)}
  t.campaign={id,day:s.day,scouts,slots,cost,matches:0,candidates};s.log.unshift('Peneira '+id+' aberta com '+slots+' vagas');return '';
 };
 E.trialMatch=function(s){const t=migrateTrials(s),c=t.campaign;if(!c)return 'Nenhuma peneira em andamento.';if(c.matches>=MAX.matches)return 'Limite de partidas-teste atingido.';
  c.matches++;const width=Math.max(2,Math.round((26-5*c.scouts)*Math.pow(.55,c.matches)));
  for(const x of c.candidates)Object.assign(x,estimate(x,width,s.team+':'+x.tid+':e'+c.matches));return ''};
 E.trialShortlist=function(s,tid){const c=migrateTrials(s).campaign,x=c?.candidates.find(y=>y.tid===tid);if(!x)return 'Candidato indisponível.';
  if(!x.short&&c.candidates.filter(y=>y.short).length>=MAX.short)return 'A shortlist aceita até '+MAX.short+' nomes.';x.short=!x.short;return ''};
 E.trialInvite=function(s,tid){const t=migrateTrials(s),x=t.campaign?.candidates.find(y=>y.tid===tid);if(!x)return 'Candidato indisponível.';
  if(!x.short)return 'Coloque o candidato na shortlist antes de convidar.';if(x.invited)return 'Candidato já convidado.';
  if(t.prospects.length>=MAX.prospects)return 'A base aceita até '+MAX.prospects+' prospectos.';
  const err=charge(s,'Convite de peneira: '+x.tag+' (simulado)',COST.invite);if(err)return err;
  x.invited=true;t.prospects.unshift({tid:x.tid,tag:x.tag,role:x.role,now:x.now,pot:x.pot,lo:x.lo,hi:x.hi,day:s.day});s.log.unshift('Peneira: '+x.tag+' convidado para a base');return ''};
 E.trialClose=function(s){const t=migrateTrials(s),c=t.campaign;if(!c)return 'Nenhuma peneira em andamento.';
  t.history.unshift({id:c.id,day:s.day,cost:c.cost,candidates:c.candidates.length,invited:c.candidates.filter(x=>x.invited).length});t.history.length=Math.min(MAX.history,t.history.length);t.campaign=null;return ''};
 E.trialRelease=function(s,tid){const t=migrateTrials(s),n=t.prospects.length;t.prospects=t.prospects.filter(p=>p.tid!==tid);return t.prospects.length<n?'':'Prospecto indisponível.'};
 // Revealed range of a prospect: shrinks one point per side every 7 days in the base until the true potential shows.
 function revealed(s,p){const weeks=Math.max(0,Math.floor((s.day-p.day)/7)),step=(v)=>v<p.pot?Math.min(p.pot,v+weeks):Math.max(p.pot,v-weeks),lo=step(p.lo),hi=Math.max(lo,step(p.hi));return {lo,hi,exact:lo===hi}}
 E.trialsInfo=function(s){const t=migrateTrials(s),c=t.campaign;
  return {campaign:c?{id:c.id,day:c.day,scouts:c.scouts,slots:c.slots,cost:c.cost,matches:c.matches,maxMatches:MAX.matches,
    candidates:c.candidates.map(x=>({tid:x.tid,tag:x.tag,role:x.role,now:x.now,lo:x.lo,hi:x.hi,opinion:opinion(x),short:x.short,invited:x.invited}))}:null,
   prospects:t.prospects.map(p=>({tid:p.tid,tag:p.tag,role:p.role,now:p.now,day:p.day,...revealed(s,p)})),history:t.history.slice(0,5),limits:{...MAX},costs:{...COST}};
 };
 const init=E.initial;E.initial=function(...a){const s=init.apply(this,a);migrateTrials(s);return s};
})(typeof window!=='undefined'?window:globalThis);
