// ut-visual-cartas: every rarity is recognisable without colour: distinct silhouette+border+texture signature and a
// distinct gem; the face uses the variables; no new raw colours (textures reuse --edge).
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../ui-ut.css',import.meta.url),'utf8'),js=readFileSync(new URL('../ui-ut.js',import.meta.url),'utf8'),career=readFileSync(new URL('../ui-newcareer.js',import.meta.url),'utf8');
const R=['BRONZE','PRATA','OURO','ELITE','FLASH'],sig={};
for(const r of R){const rules=[...css.matchAll(new RegExp('\.ut-'+r+'\{([^}]*)\}','g'))].map(m=>m[1]).join(';');
 const v=k=>(rules.match(new RegExp('--ut-'+k+':([^;]+)'))||[])[1]?.trim()||'none';sig[r]=[v('line'),v('cut'),v('tex')].join('|');
 if(r!=='BRONZE')assert.ok(!/#[0-9a-f]{3,8}\b/i.test(v('tex')),r+': texture reuses --edge, no raw colour')}
assert.equal(new Set(Object.values(sig)).size,R.length,'one non-colour signature per rarity: '+JSON.stringify(sig));
assert.match(css,/var\(--ut-tex[^)]*\)[^;]*,var\(--ut-bg/,'face layers the texture over the background');assert.match(css,/clip-path:var\(--ut-cut,none\)/);
// gems are original SVG icons now (icones-svg): five distinct icon ids, one per rarity
const gem=js.match(/RGEM=\{([^}]*)\}/)[1];assert.equal(new Set([...gem.matchAll(/IC\('(rar-[a-z]+)'\)/g)].map(m=>m[1])).size,5,'five distinct gems');
console.log('ut-visual ok: 5 raridades com recorte, borda e textura próprios (não só cor) e gema distinta');
// comparison: better side marked, missing data '—' (never invented), rarity shown by name; wired to the sheet
{const src=js.match(/ function compareRows\(a,b\)\{[\s\S]*?\n function compare\(/)[0].replace(/\n function compare\($/,'');
 const ORDER=['FLASH','ELITE','OURO','PRATA','BRONZE'],RANK=Object.fromEntries(ORDER.map((r,i)=>[r,5-i])),RLABEL={FLASH:'Flash',ELITE:'Elite',OURO:'Ouro',PRATA:'Prata',BRONZE:'Bronze'};
 const P={x:{stats:{kda:4.2,csm:9.1,gpm:420,dpm:610,games:20}},y:{stats:{kda:3.1}}};
 const f=new Function('P','RANK','RLABEL','ORDER',src+';return compareRows')(P,RANK,RLABEL,ORDER);
 const r=f({id:'x',rating:84,rarity:'OURO'},{id:'y',rating:88,rarity:'ELITE'}),by=k=>r.find(x=>x.k.startsWith(k));
 assert.equal(by('Nota').best,'b');assert.equal(by('Raridade').a,'Ouro');assert.equal(by('Raridade').b,'Elite');assert.equal(by('KDA').best,'a');
 assert.equal(by('CS/min').b,'—');assert.equal(by('CS/min').best,null,'missing data never wins');
 assert.match(js,/a==='utcmp'/);assert.match(js,/a==='utcmpgo'\)\{compare\(cmp,id\)/);
 console.log('ut-visual ok: comparação de cartas (melhor lado marcado, dado ausente fica —)')}
// ut-live-battle: "Batalha contra IA" is caught in the capture phase, simulated ONCE by the engine and handed to the
// DOM Arena with the real report; the result is announced at the end; without the Arena the old toast stays
{const h=js.slice(js.indexOf("closest('[data-a=\"cardplay\"]')"));assert.ok(h.length<js.length,'cardplay handler present');
 assert.equal((h.match(/E\.simulate\(/g)||[]).length,1,'one engine simulation per battle');assert.match(h,/stopImmediatePropagation\(\)/);assert.match(h,/\},true\);/,'capture phase');
 assert.match(h,/openExternal\(\{[^}]*report:r\.report/);assert.match(h,/onEnd:say/);assert.match(h,/if\(!ok\)\{say\(\)/);
 console.log('ut-visual ok: batalha contra IA abre na DOM Arena com o relatório real (uma simulação)')}
// attributes by lane: from the NEXUS heuristic over real stats, with sample size, confidence and the simulated label
{assert.match(js,/NexusRatings\?\.model\?\.evaluate\(/);const seg=js.slice(js.indexOf('Atributos por posição'),js.indexOf('Atributos por posição')+700);
 for(const k of ['estimativa do jogo','Fonte da nota','mesma posição','ev.games','ev.confidence','Não é medição oficial'])assert.ok(seg.includes(k),k);
 const vm=await import('node:vm');const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../ratings.js',import.meta.url),'utf8'),ctx);
 const model=ctx.NexusRatings.create([]),e=model.evaluate({role:'mid',stats:{games:0}});assert.equal(e.games,0);assert.equal(e.confidence,0,'no sample: zero confidence, never invented');
 assert.equal(e.attributes.length,6);console.log('ut-visual ok: atributos por posição com fonte, amostra e confiança')}
// playtest 2026-12-06: ages are completed years everywhere; team titles use the real schema ({n,lg,y,d}),
// never stringify an object into "[object Object]" on the club sheet.
{assert.match(career,/Math\.floor\(a\)/,'new-career age is completed years');
 assert.match(js,/Math\.floor\(a\)/,'UT card-sheet age is completed years');
 assert.match(career,/typeof x\?\.n==='string'\?x\.n:typeof x\?\.name==='string'\?x\.name:''/,'title name only accepts string schema fields');
 assert.match(career,/\.map\(titleName\)\.filter\(Boolean\)\.slice\(0,6\)\.map\(h\)/,'malformed titles are omitted, not stringified');
 assert.doesNotMatch(career,/x\?\.name\|\|x/,'no object fallback in title rendering');
 console.log('ut-visual ok: idade inteira e títulos pelo schema real, sem [object Object]')}
