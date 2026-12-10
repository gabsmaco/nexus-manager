// Engine calibration (owner 7450186628, ChatGPT 7450261129): a small strength gap must not decide the match on its own.
// Before: 2-3 points gave ~75% wins, 8 points 98%, 12 points 100%. Now the simulated rate follows the engine forecast
// (logistic, /9) closely: legitimate advantage kept, upsets still possible. Same squads except for the overall, fixed seeds.
import assert from 'node:assert/strict';
import {loadEngine} from '../server/rooms-server.mjs';
const {E,K}=loadEngine();
const rng=seed=>{let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}};
const teams=[...new Set(E.D.players.map(p=>p.team))].filter(Boolean);
const best=t=>Object.fromEntries(K.ROLES.map(r=>[r,E.D.players.filter(x=>x.team===t&&x.role===r&&E.P[x.id]).sort((a,b)=>E.rating(b)-E.rating(a))[0]]));
const pool=teams.map(best).filter(s=>K.ROLES.every(r=>s[r])).slice(0,12);assert.ok(pool.length>=8,'enough real squads');
const sq=(s,o)=>Object.fromEntries(K.ROLES.map(r=>[r,{...s[r],overall:o}]));
const rate=(gap,n)=>{let w=0;for(let i=0;i<n;i++){const m=E.squadMatch({blue:sq(pool[i%pool.length],72+gap),red:sq(pool[(i*5+3)%pool.length],72)},rng(1000+i*7+gap));assert.ok(!m.error,m.error);w+=m.win?1:0}return w/n};
const r0=rate(0,40),r8=rate(8,40);
assert.ok(r0>.3&&r0<.7,'equal squads stay open: '+r0);
assert.ok(r8>.6&&r8<.92,'8 points is an edge, not a certainty (was 98%): '+r8);
assert.equal(rate(8,6),rate(8,6),'deterministic for the same seeds');
console.log('engine-calibration ok · vitória com 0 pontos '+Math.round(r0*100)+'% · com 8 pontos '+Math.round(r8*100)+'% (antes 98%)');
