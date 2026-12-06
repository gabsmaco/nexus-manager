// DOM Battle Engine: isolated, side-effect-free integration boundary.
// This is a DOM-owned contract, not a port of Claude of Legends.
// No save writes, rewards, network calls, fallback rerolls or UI side effects.
(function(root){
  "use strict";
  const ROLES=Object.freeze(["top","jungle","mid","adc","sup"]);
  const MODES=new Set(["career","ut-offline","ut-online"]);
  const nonempty=v=>typeof v==="string"&&v.trim().length>0&&v.length<=128;
  const uint=v=>Number.isInteger(v)&&v>=0&&v<=0xffffffff;
  const finiteRating=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=100;
  function fail(code){throw new Error(code);}
  function prepare(input){
    if(!input||!nonempty(input.matchId)||!MODES.has(input.mode)||!uint(input.seed))fail("INVALID_MATCH");
    const slots=new Set(),picks=new Set(),players=new Set(),roster=[];
    if(!Array.isArray(input.roster)||input.roster.length!==10)fail("INVALID_ROSTER");
    for(const side of ["blue","red"])for(const role of ROLES){
      const rows=input.roster.filter(p=>p&&p.side===side&&p.role===role);
      if(rows.length!==1)fail("INVALID_SLOT");
      const p=rows[0],slot=side+":"+role,player=side+":"+p.playerId;
      if(!nonempty(p.playerId)||!nonempty(p.championId)||!finiteRating(p.overall)||picks.has(p.championId)||players.has(player)||slots.has(slot))fail("INVALID_PICK");
      slots.add(slot);picks.add(p.championId);players.add(player);
      roster.push(Object.freeze({slot,side,role,playerId:p.playerId,championId:p.championId,overall:p.overall}));
    }
    if(!nonempty(input.blueTactic)||!nonempty(input.redTactic))fail("INVALID_TACTIC");
    return Object.freeze({schema:1,matchId:input.matchId,mode:input.mode,seed:input.seed,roster:Object.freeze(roster),blueTactic:input.blueTactic,redTactic:input.redTactic});
  }
  function adapter(provider, mapping, authority="local"){
    if(!provider||!nonempty(provider.version)||typeof provider.run!=="function"||typeof provider.supports!=="function"||typeof mapping!=="function")fail("INVALID_PROVIDER");
    if(authority!=="local"&&authority!=="server")fail("INVALID_AUTHORITY");
    return async function(input){
      const req=prepare(input);
      // Caller on trusted backend must also authenticate and validate roster ownership.
      if(req.mode==="ut-online"&&authority!=="server")fail("SERVER_REQUIRED");
      const mapped=req.roster.map(p=>{
        const m=mapping(p.championId,p.role);
        if(!nonempty(m)||provider.supports(m)!==true)fail("UNSUPPORTED_CHAMPION:"+p.championId);
        return Object.freeze({...p,engineChampionId:m});
      });
      // Do not silently map distinct draft picks onto the same engine champion.
      if(new Set(mapped.map(p=>p.engineChampionId)).size!==10)fail("AMBIGUOUS_MAPPING");
      const result=await provider.run(Object.freeze({...req,roster:Object.freeze(mapped)}));
      if(!result||!["blue","red",null].includes(result.winner)||!uint(result.ticks)||result.ticks===0||
         !result.replay||typeof result.replay!=="object"||!nonempty(result.contentVersion))fail("INVALID_RESULT");
      if(result.winner===null)fail("MATCH_CAP_UNRESOLVED"); // explicit league-specific adjudication required
      if(!Array.isArray(result.players)||result.players.length!==10)fail("INVALID_STATS");
      const stats=new Map(), validSlots=slotsFor(req);
      for(const p of result.players){
        if(!p||!validSlots.has(p.slot)||stats.has(p.slot)||!uint(p.kills)||!uint(p.deaths)||!uint(p.assists))fail("INVALID_STATS");
        stats.set(p.slot,Object.freeze({slot:p.slot,kills:p.kills,deaths:p.deaths,assists:p.assists}));
      }
      return Object.freeze({schema:1,matchId:req.matchId,mode:req.mode,seed:req.seed,engineVersion:provider.version,contentVersion:result.contentVersion,winner:result.winner,ticks:result.ticks,players:Object.freeze(req.roster.map(p=>stats.get(p.slot))),replay:result.replay});
    };
  }
  const slotsFor=req=>new Set(req.roster.map(p=>p.slot));
  const api=Object.freeze({ROLES,prepare,adapter});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.DomBattleContract=api;
})(typeof globalThis!=="undefined"?globalThis:this);
