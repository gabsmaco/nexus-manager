// DOM Battle: LoL champion -> COL kit, declared BEFORE the match (no silent substitution).
// Kit ids are from Claude of Legends (MIT, killian01/claude-of-legends): 13 kits for ~170 champions, so every pick is a
// substitute. The assignment is GLOBAL: the 10 seats always get 10 distinct kits, as battle-contract requires.
// Deterministic (depends only on the picks), pure, no side effects.
(function(root){
  "use strict";
  const POOLS=Object.freeze({top:["korrath","dain","ostrand"],jungle:["fenn","rhoka","dain"],mid:["sylra","elowen"],adc:["ashvyn","vesk","nisk"],sup:["maera","torv","ysmer"]});
  const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0}return h>>>0};
  const order=(championId,role)=>{const p=POOLS[role],k=hash(championId)%p.length;return p.map((_,i)=>p[(i+k)%p.length])};
  function plan(roster){
    if(!Array.isArray(roster)||roster.length!==10||roster.some(p=>!p||!POOLS[p.role]||!p.championId)||new Set(roster.map(p=>p.championId)).size!==10)throw new Error("MAPPING_INVALID_ROSTER");
    // canonical seat order (side, role), so the input order never changes the result
    const seats=[...roster].sort((a,b)=>(a.side+":"+a.role).localeCompare(b.side+":"+b.role)),used=new Set(),kit=new Map();
    const fill=i=>{if(i===seats.length)return true;const p=seats[i];
      for(const k of order(p.championId,p.role)){if(used.has(k))continue;used.add(k);kit.set(p.championId,k);if(fill(i+1))return true;used.delete(k);kit.delete(p.championId)}
      return false};
    if(!fill(0))throw new Error("MAPPING_NO_DISTINCT_KITS");
    return Object.freeze({
      declared:Object.freeze(seats.map(p=>Object.freeze({side:p.side,role:p.role,championId:p.championId,kit:kit.get(p.championId)}))),
      mapping:championId=>kit.get(championId)});
  }
  // PROPOSAL (not applied by the sim yet): player rating -> one multiplier for damage and health of that seat,
  // 75 = neutral, 0.4% per point, never beyond +-10%. Shown to the player with the kit list.
  const modifier=overall=>{if(!Number.isFinite(overall))throw new Error("MAPPING_INVALID_RATING");return Math.round(Math.min(1.1,Math.max(0.9,1+(overall-75)*0.004))*1000)/1000};
  const api=Object.freeze({POOLS,plan,modifier});
  if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.DomBattleMapping=api;
})(typeof globalThis!=="undefined"?globalThis:this);
