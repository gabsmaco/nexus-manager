import assert from 'node:assert/strict';
import '../sr-geometry.js';
const S=globalThis.NexusSR,near=(a,b,t)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=t;
// Red side is the reflection of blue within a small tolerance (in-game tables are not perfectly mirrored).
assert(near(S.reflect(S.blue.nexus),S.red.nexus,300),'nexus mirrors');
// Point reflection swaps the side lanes: blue top <-> red bot (same physical lane seen from the other base).
const flip={top:'bot',mid:'mid',bot:'top'};
for(const l of ['top','mid','bot'])assert(near(S.reflect(S.blue.inhibitor[l]),S.red.inhibitor[flip[l]],400),'inhibitor '+l);
for(const l of ['top','mid','bot'])S.blue.tower[l].forEach((t,i)=>assert(near(S.reflect(t),S.red.tower[flip[l]][i],900),'tower '+l+i));
assert(near(S.reflect(S.pits.dragon),S.pits.baron,500),'dragon and baron are mirrored');
assert.equal(S.blue.tower.top.length+S.blue.tower.mid.length+S.blue.tower.bot.length+S.blue.tower.nexus.length,11,'11 towers per side');
for(const p of [S.blue.nexus,S.red.nexus,S.pits.dragon,S.pits.baron])assert(p[0]>0&&p[0]<S.SPAN&&p[1]>0&&p[1]<S.SPAN);
assert.equal(S.timers.baron[0],1200);
console.log('sr-geometry ok');
