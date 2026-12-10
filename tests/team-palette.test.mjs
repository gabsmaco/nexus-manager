// Team palette (plan 100, item I): every club with kit data gets text and accent colours that read (>= 4.5:1), no gold accent, neutral kit for unknown clubs, deterministic.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c=vm.createContext({window:{},console:{log(){},warn(){}}});const run=f=>vm.runInContext(readFileSync(f,'utf8'),c,{filename:f});
run('team-kits-data.js');run('team-palette.js');
const W=c.window,P=W.NexusTeamPalette,K=W.NEXUS_KITS;
// contrast math: known WCAG values
assert.ok(Math.abs(P.ratio('#000000','#ffffff')-21)<0.01);assert.ok(Math.abs(P.ratio('#777777','#ffffff')-4.48)<0.05);assert.equal(P.ratio('nope','#fff'),1);
assert.equal(P.readable('#ffffff'),'#111111');assert.equal(P.readable('#0b0b0b'),'#ffffff');
// lift only when needed and never past white
assert.equal(P.lift('#ffffff'),'#ffffff');const dark=P.lift('#1a1a1a');assert.ok(P.ratio(dark,'#100d0e')>=4.5);
// gold detection: the club yellow of Vivo Keyd's crest is gold, a red is not
assert.equal(P.isGold('#f4c20d'),true);assert.equal(P.isGold('#d4202c'),false);assert.equal(P.isGold('#2cff6b'),false);
let n=0,bad=[];
for(const name of Object.keys(K)){const p=P.of(name);n++;
 if(p.ratioFg<4.5)bad.push(name+' texto '+p.ratioFg.toFixed(2));
 if(p.ratioAccent<4.5)bad.push(name+' acento '+p.ratioAccent.toFixed(2));
 if(P.isGold(p.accent))bad.push(name+' acento dourado '+p.accent);
 if(P.ratio(p.onAccent,p.accent)<4.5)bad.push(name+' sobre o acento');}
assert.deepEqual(JSON.parse(JSON.stringify(bad)),[],'contraste/dourado: '+bad.slice(0,6).join('; '));
// the 8 CBLOL clubs are all present in the table
for(const t of ['paiN Gaming','LOUD','RED Canids','Vivo Keyd Stars','FURIA','INTZ','Flamengo Esports','Fluxo W7M']){assert.ok(K[t],t+' sem paleta na tabela')}
// unknown club: neutral, flagged as generic, never an invented club colour
const u=P.of('Clube Que Nao Existe');assert.equal(u.from,'generic');assert.equal(u.main,'#2b2a2e');
// deterministic and DOM-safe
assert.equal(JSON.stringify(P.of('LOUD')),JSON.stringify(P.of('LOUD')));
const root={style:{m:{},setProperty(k,v){this.m[k]=v}},dataset:{}};P.apply('LOUD',root);assert.ok(root.style.m['--team-accent']&&root.style.m['--team-fg']);
const before=JSON.stringify(root.style.m);root.style.m={};P.apply('LOUD',root);assert.equal(JSON.stringify(root.style.m),'{}','apply is idempotent for the same team');
assert.equal(P.apply('LOUD',{}),null);
console.log('team-palette: ok ('+n+' clubes com paleta)');
// ---- brand gradient (MSG-094) ----
{
 const c2=vm.createContext({window:{},console:{log(){},warn(){}}});const run2=f=>vm.runInContext(readFileSync(f,'utf8'),c2,{filename:f});
 run2('real-base.js');run2('team-kits-data.js');run2('team-palettes-data.js');run2('team-palette.js');
 const Q=c2.window.NexusTeamPalette,PAL=c2.window.NEXUS_TEAM_PALETTES,TEAMS=c2.window.NEXUS_REAL.teams;
 const hexRe=/^#[0-9a-fA-F]{6}$/;
 // every club has a palette; white on mid >= 4.5 for 100%; hex only; tile is white or tint
 const miss=TEAMS.filter(t=>!PAL[t.name]).map(t=>t.name);assert.equal(miss.length,0,'clubes sem paleta: '+miss.slice(0,5).join(', '));
 const bad=[];for(const [n,p] of Object.entries(PAL)){for(const k of ['top','mid','base'])if(!hexRe.test(p[k]))bad.push(n+' '+k);if(Q.ratio('#ffffff',p.mid)<4.5)bad.push(n+' contraste '+Q.ratio('#ffffff',p.mid).toFixed(2));if(!['white','tint'].includes(p.tile))bad.push(n+' tile');if(p.tile==='tint'&&!hexRe.test(p.tileBg||''))bad.push(n+' tileBg');if(Q.isGold(p.mid)||Q.isGold(p.top))bad.push(n+' dourado')}
 assert.equal(bad.length,0,'paletas fora da regra: '+bad.slice(0,6).join('; '));
 // the 8 CBLOL palettes match the measured table (+/- 2 in HSL lightness of the mid)
 const lightness=h=>{const a=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),mx=Math.max(...a),mn=Math.min(...a);return (mx+mn)/2*100};
 const T={'LOUD':'#095526','paiN Gaming':'#8F0E2C','LØS':'#AB400A','FURIA':'#242F5C','RED Canids':'#8A0D1F','Fluxo W7M':'#68169C','Vivo Keyd Stars':'#461F96','Leviatan':'#1B60A1'};
 for(const [n,mid] of Object.entries(T)){assert.ok(PAL[n],n+' ausente');assert.ok(Math.abs(lightness(PAL[n].mid)-lightness(mid))<=2,n+' fora de +/-2 em L');assert.equal(PAL[n].mid.toLowerCase(),mid.toLowerCase())}
 // tiles of the arts: tinted for LOUD, LØS, Fluxo, Leviatan; white for the others
 for(const n of ['LOUD','LØS','Fluxo W7M','Leviatan'])assert.equal(PAL[n].tile,'tint',n);for(const n of ['paiN Gaming','FURIA','RED Canids','Vivo Keyd Stars'])assert.equal(PAL[n].tile,'white',n);
 // the rule itself: derived mid stays in the allowed band and always passes contrast, even for awkward hues
 for(let h=0;h<360;h+=15)for(const s of [20,60,100]){const d=Q.derive(h,s);assert.ok(Q.ratio('#ffffff',d.mid)>=4.5,'derive H'+h+' S'+s);const L=lightness(d.mid);assert.ok(L>=7&&L<=38,'L do mid '+L.toFixed(1)+' em H'+h)}
 assert.equal(JSON.stringify(Q.derive(200,70)),JSON.stringify(Q.derive(200,70)));
 // lookup tolerant to accents/case; unknown club -> graphite, never invented
 assert.equal(Q.brand('loud').mid,'#095526');assert.equal(Q.brand('Clube Que Nao Existe'),null);assert.equal(Q.of('Clube Que Nao Existe').mid,Q.GRAPHITE.mid);
 // crest tile follows the rule and is plain markup (no inline handlers)
 const tint=Q.crest('LOUD','<img src="x">'),white=Q.crest('FURIA','<img src="y">');assert.match(tint,/data-tile="tint"/);assert.match(tint,/--tc-bg:#085426/);assert.match(white,/data-tile="white"/);assert.ok(!/ on\w+=/.test(tint+white));
 console.log('team-palette brand: ok ('+Object.keys(PAL).length+' clubes)');
}
