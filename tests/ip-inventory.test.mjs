// IP inventory generator: manifest parsing, external hosts per published file, and the required warnings.
import assert from 'node:assert/strict';
import {manifest,hosts,render} from '../tools/ip-inventory.mjs';
assert.deepEqual(manifest('x;const names=["a.js","b.css"];y'),['a.js','b.css']);assert.deepEqual(manifest('nada'),[]);
const h=hosts(['a.js','b.css','c.png'],f=>({'a.js':'u="https://ddragon.leagueoflegends.com/x" w="http://www.w3.org/2000/svg"','b.css':'@import url(https://cdn.example.org/f.css)'})[f]||'');
assert.deepEqual(h,{'cdn.example.org':['b.css'],'ddragon.leagueoflegends.com':['a.js']},'w3.org ignored; images not scanned');
const md=render({names:['a.js'],hostMap:h,D:{players:[{localPhotoPath:'p'}],teams:[{localLogoPath:'l'}],champions:[1,2]},at:'2026-12-03'});
for(const re of [/conflita com a política oficial/,/não documentada por arquivo/,/Não é parecer jurídico/,/ddragon\.leagueoflegends\.com/,/decisão do titular/])assert.match(md,re);
console.log('ip-inventory ok');
