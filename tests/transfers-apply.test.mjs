import assert from 'node:assert/strict';
import {classify,MAX_PER_RUN,domain,loadCatalogue} from '../tools/transfers-apply.mjs';
const cat={teams:[{id:'A'},{id:'B'}],players:[{id:'Foo',nick:'Foo',team:'A'},{id:'Bar (X)',nick:'Bar',team:'A'},{id:'Bar (Y)',nick:'Bar',team:'B'},{id:'Free',nick:'Free',team:null}]};
const ok=[{name:'Clube',url:'https://club.gg/x',official:true},{name:'Imprensa',url:'https://news.com/y'}];
const e=(o)=>Object.assign({id:'e'+Math.random(),player:'Foo',from:'A',to:'B',status:'OFICIAL',season:'2027',sources:ok},o);
const why=(o)=>classify([e(o)],cat).ignored[0].why;
assert.deepEqual(classify([e({})],cat).applied.map(m=>[m.id,m.from,m.to]),[['Foo','A','B']],'safe class applies');
assert.match(why({sources:[{url:'https://club.gg/x',official:true}]}),/2 fontes/);
assert.match(why({sources:[{url:'https://a.com/1'},{url:'https://b.com/2'}]}),/oficial/);
assert.match(why({sources:[{url:'https://a.com/1',official:true},{url:'https://www.a.com/2'}]}),/2 fontes/,'same domain is not independent');
assert.match(why({season:'2026'}),/2027/);assert.match(why({to:null}),/destino/);assert.match(why({to:'Z'}),/fora do catálogo/);
assert.match(why({player:'Nobody'}),/fora do catálogo/);assert.match(why({player:'Bar'}),/ambíguo/);
assert.match(why({from:'B'}),/origem/);assert.match(why({player:'Free'}),/origem/);
assert.match(why({status:'XYZ'}),/desconhecido/);
for(const s of ['LEAK','RUMOR']){const r=classify([e({status:s})],cat);assert.equal(r.applied.length,0,s+' never moves');assert.equal(r.rumors.length,1)}
assert.equal(classify([e({id:'d'}),e({id:'d'})],cat).applied.length,1,'repeated id');
const many=Array.from({length:MAX_PER_RUN+1},(_,i)=>e({id:'m'+i}));
const h=classify(many,cat);assert.equal(h.applied.length,0);assert.equal(h.held.count,MAX_PER_RUN+1,'over the cap holds everything');
assert.equal(domain('https://www.Foo.com/a'),'foo.com');assert.equal(domain('lixo'),'');
// the shipped data file never moves anybody without an official source
const real=JSON.parse((await import('node:fs')).readFileSync(new URL('../docs/dev/transfers-2027.json',import.meta.url),'utf8'));
const rr=classify(real.entries,loadCatalogue());
for(const m of rr.applied)assert.ok(real.entries.find(x=>x.id===m.entry).sources.some(s=>s.official===true),'applied move without official source: '+m.entry);
console.log('transfers-apply: ok');
