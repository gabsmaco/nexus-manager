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
