// Adapter for the pinned MIT Claude of Legends simulation API.
// Upstream imports are supplied by the isolated host; this file imports no remote code.
// Does not select champions, settle matches or write saves.
(function(root){
  "use strict";
  const UPSTREAM="2378f1f9961fea84f6d6d1ba8965dffb9a1b04c6";
  const LANES=Object.freeze({top:"top",jungle:"jungle",mid:"mid",adc:"bot",sup:"bot"});
  const MAX_TICKS=48000;
  function provider({runFastMatch,orchard,champions,sigils,bots,seatPolicy,policyVersion,maxTicks=MAX_TICKS}={}){
    if(typeof runFastMatch!=="function"||!orchard||!champions||!sigils||!bots||typeof seatPolicy!=="function"||
       typeof policyVersion!=="string"||!/^[a-zA-Z0-9._-]{1,32}$/.test(policyVersion)||
       !Number.isInteger(maxTicks)||maxTicks<1||maxTicks>MAX_TICKS)throw new Error("COL_CONFIG");
    const own=(table,key)=>typeof key==="string"&&Object.prototype.hasOwnProperty.call(table,key);
    return Object.freeze({
      version:"col-"+UPSTREAM+"-"+policyVersion,
      supports:id=>own(champions,id),
      async run(req){
        // seatPolicy is a host-provided deterministic policy selector. Rating effects must be tested separately.
        const picks=req.roster.map(p=>{
          if(!own(champions,p.engineChampionId)||!own(LANES,p.role))throw new Error("COL_UNSUPPORTED_SEAT");
          const team=p.side==="blue"?0:1;
          const style=seatPolicy(p,req);
          if(!style||!Array.isArray(style.sigils)||style.sigils.length!==2||
             new Set(style.sigils).size!==2||style.sigils.some(id=>!own(sigils,id))||
             !own(bots,style.bot)||(p.role==="jungle")!==(style.bot==="jungler"))throw new Error("COL_INVALID_POLICY");
          // Use synthetic slot labels, not account names or personal data.
          return {name:p.slot,team,championId:p.engineChampionId,sigils:[...style.sigils],bot:style.bot,lanes:[LANES[p.role]]};
        });
        const out=await runFastMatch(orchard,{seed:req.seed,picks,maxTicks});
        if(!out||![0,1,null].includes(out.winner)||!Number.isInteger(out.ticks)||out.ticks<1||out.ticks>maxTicks||
           !out.record||out.record.seed!==req.seed||out.record.ticks!==out.ticks||out.record.version!==10||
           typeof out.record.content!=="string"||!out.record.content||!Array.isArray(out.record.picks)||out.record.picks.length!==10||
           !Array.isArray(out.record.checks)||out.record.checks.length!==Math.floor(out.ticks/200)||
           !Array.isArray(out.unitIds)||out.unitIds.length!==10||new Set(out.unitIds).size!==10||
           !Array.isArray(out.score)||out.score.length!==10)throw new Error("COL_INVALID_RESULT");
        const scores=new Map(out.score.map(s=>[s.unitId,s]));
        if(scores.size!==10)throw new Error("COL_DUPLICATE_SCORE");
        const players=req.roster.map((p,i)=>{
          const s=scores.get(out.unitIds[i]),pick=picks[i],recorded=out.record.picks[i];
          if(!s||s.team!==pick.team||s.championId!==pick.championId||!recorded||recorded.team!==pick.team||
             recorded.championId!==pick.championId||recorded.bot!==pick.bot||
             JSON.stringify(recorded.sigils)!==JSON.stringify(pick.sigils)||
             JSON.stringify(recorded.lanes)!==JSON.stringify(pick.lanes))throw new Error("COL_SCORE_MISMATCH");
          return {slot:p.slot,kills:s.kills,deaths:s.deaths,assists:s.assists};
        });
        return {winner:out.winner===null?null:out.winner===0?"blue":"red",ticks:out.ticks,contentVersion:out.record.content,players,replay:out.record};
      }
    });
  }
  const api=Object.freeze({UPSTREAM,LANES,MAX_TICKS,provider});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.DomColProvider=api;
})(typeof globalThis!=="undefined"?globalThis:this);
