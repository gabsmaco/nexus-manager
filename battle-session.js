// DOM Battle: "fight first, save later" (decision D1). Builds what the simulator needs from the draft and decides whether
// the fight's result may be saved. Pure: no save writes, no UI, no network. The caller saves ONLY when ok===true;
// otherwise it uses the current engine and tells the player why.
(function(root){
  "use strict";
  const node=typeof module!=="undefined"&&module.exports;
  const C=node?require("./battle-contract.js"):root.DomBattleContract;
  const M=node?require("./battle-mapping.js"):root.DomBattleMapping;
  const P=node?require("./battle-col-provider.js"):root.DomColProvider;
  const SIGILS=Object.freeze(["riftstep","mend"]);
  const style=p=>({sigils:[...SIGILS],bot:p.role==="jungle"?"jungler":"laner"});
  const KITS=Object.freeze(Object.fromEntries(Object.values(M.POOLS).flat().map(k=>[k,true])));
  // rating stays off (D2) until the seed test passes: the caller must ask for it explicitly
  function setup(input,{rating=false}={}){
    const request=C.prepare(input),plan=M.plan(request.roster);
    const picks=request.roster.map(p=>({name:p.slot,team:p.side==="blue"?0:1,championId:plan.mapping(p.championId),...style(p),lanes:[P.LANES[p.role]]}));
    const mods=rating?request.roster.map(p=>{const m=M.modifier(p.overall);return {hpMul:m,dmgMul:m}}):undefined;
    return Object.freeze({request,declared:plan.declared,mapping:plan.mapping,seed:request.seed,picks,mods});
  }
  async function settle(session,result){
    try{
      // the replay must be of the match that was asked for, rating multipliers included
      if(JSON.stringify(result?.record?.domSeatMods??null)!==JSON.stringify(session.mods??null))throw new Error("SESSION_MODS_MISMATCH");
      const provider=P.provider({runFastMatch:()=>result,orchard:{},champions:KITS,sigils:{riftstep:true,mend:true},bots:{laner:true,jungler:true},seatPolicy:style,policyVersion:session.mods?"dom1-rating":"dom1"});
      const outcome=await C.adapter(provider,session.mapping)(session.request);
      return Object.freeze({ok:true,outcome});
    }catch(e){return Object.freeze({ok:false,reason:String(e&&e.message||e)})}
  }
  const api=Object.freeze({setup,settle});
  if(node)module.exports=api;else root.DomBattleSession=api;
})(typeof globalThis!=="undefined"?globalThis:this);
