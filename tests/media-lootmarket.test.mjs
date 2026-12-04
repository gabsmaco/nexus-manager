// media-lootmarket: only exact name matches download; approximate/ambiguous go to review; only real image bytes are kept
import assert from 'node:assert/strict';
import {match,imageKind,pickFile,loose,approved} from '../tools/media-lootmarket.mjs';

const dirs=new Set(['team-liquid','t1','gen-g','g2-esports','fnatic','fnatic-academy','keyd-stars','vivo-keyd-stars-academy','dplus','dplus-kia']);
assert.deepEqual(match({name:'Team Liquid'},dirs),{kind:'exact',dir:'team-liquid'});
assert.deepEqual(match({name:'T1',id:'t1'},dirs),{kind:'exact',dir:'t1'});
assert.deepEqual(match({name:'Vivo Keyd Stars Academy'},dirs),{kind:'exact',dir:'vivo-keyd-stars-academy'});
assert.deepEqual(match({name:'Fnatic Gaming'},dirs),{kind:'approx',dir:'fnatic'},'suffix-only difference needs review');
assert.equal(match({name:'G2 Gaming'},dirs).kind,'none','names of 3 chars or less never match approximately');
assert.equal(match({name:'Unknown Squad'},dirs).kind,'none');
assert.equal(match({name:'GenG Esports'},new Set(['geng-gaming','geng-team'])).kind,'ambiguous','several candidates are never auto-picked');
assert.equal(loose('Fnatic Esports'),'fnatic');
// image signatures, size cap, no HTML pages or SVG
const png=Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),Buffer.alloc(20)]);
assert.equal(imageKind(png),'png');
assert.equal(imageKind(Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(20)])),'jpg');
assert.equal(imageKind(Buffer.from('RIFF\0\0\0\0WEBPVP8 '+'x'.repeat(10),'latin1')),'webp');
assert.equal(imageKind(Buffer.from('<!DOCTYPE html><html>404</html>')),null);
assert.equal(imageKind(Buffer.from('<svg onload="x()"></svg>')),null);
assert.equal(imageKind(Buffer.concat([png,Buffer.alloc(3*1024*1024)])),null,'size cap');
assert.equal(pickFile('t1',['t1/t1-logo.png','t1/t1-old.png']),'t1/t1-logo.png');
assert.equal(pickFile('t1',['t1/alt.png']),'t1/alt.png');
assert.equal(pickFile('t1',['t1/a.png','t1/b.png']),null,'several images without the canonical name: review');
// approved approximate pairs only: same name AND same folder; 'revisar' or another folder never downloads
{const rows=[{t:{name:'Magaza Esports'},m:{kind:'approx',dir:'magaza'}},{t:{name:'Myth Esports'},m:{kind:'approx',dir:'myth'}},{t:{name:'Anubis Gaming'},m:{kind:'approx',dir:'anubis-old'}},{t:{name:'T1'},m:{kind:'exact',dir:'t1'}}];
 const rv={items:{'Magaza Esports':{dir:'magaza',verdict:'aprovado'},'Myth Esports':{dir:'myth',verdict:'revisar'},'Anubis Gaming':{dir:'anubis',verdict:'aprovado'},'T1':{dir:'t1',verdict:'aprovado'}}};
 assert.deepEqual(approved(rows,rv).map(r=>r.t.name),['Magaza Esports']);assert.deepEqual(approved(rows,null),[])}
console.log('media-lootmarket ok: só correspondência exata baixa; aproximadas e ambíguas para revisão; só bytes de imagem reais');
