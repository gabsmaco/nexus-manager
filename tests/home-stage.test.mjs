// Home stage: the centre spot prefers a starter with a real portrait; the overall shown is never changed by the photo.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../ui-home.js',import.meta.url),'utf8');
const m=src.match(/const filled=slots\.filter\(x=>x\.p\)\.sort\(([^;]*?)\),star=filled\[0\]\?\.r;/);assert.ok(m,'centre ordering present');
const cmp=new Function('return '+m[1])();
const P=(id,ov,photo)=>({r:id,p:{overall:ov,photo}});
assert.equal([P('a',90,null),P('b',80,'x.png'),P('c',85,'y.png')].sort(cmp)[0].r,'c','best overall among those with a photo');
assert.equal([P('a',90,null),P('b',80,null)].sort(cmp)[0].r,'a','nobody with a photo: best overall as before');
assert.match(src,/<b>\$\{x\.p\.overall\}<\/b>/,'overall shown unchanged');
console.log('home-stage ok: centro do palco prefere atleta com retrato; overall inalterado');
