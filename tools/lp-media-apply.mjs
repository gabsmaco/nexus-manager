// Converts the images fetched by tools/lp-media.mjs (.cache/lp-media/raw) to WebP at the paths the game already uses:
// team crests -> the team's localLogoPath (logos/*.webp, fit in 256x256, transparency kept); staff photos ->
// photos/staff-*.webp (square, 256x256, centred on the upper part where the face usually is). Both folders are outside Git.
//   NEXUS_BROWSER=<edge> node tools/lp-media-apply.mjs
// Decoding/encoding happens in a headless Edge canvas (no new dependency). The raw files are only read as images.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readProv} from './lp-media.mjs';

const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),RAW=join(ROOT,'.cache','lp-media','raw');
const P=readProv(),items=Object.entries(P.items).filter(([,v])=>v.file&&v.dest&&existsSync(join(RAW,v.file))&&/^(logos|photos)\/[-a-z0-9_.]+\.webp$/.test(v.dest));
if(!items.length){console.log('nada para converter');process.exit(0)}
const {chromium}=await import(pathToFileURL(join(ROOT,'live-demo','node_modules','playwright-core','index.mjs')).href);
const browser=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
let ok=0,fail=[];
try{
 const page=await browser.newPage();await page.setContent('<!DOCTYPE html><body></body>');
 for(const [k,v] of items){
  const b=readFileSync(join(RAW,v.file)),mime={png:'image/png',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif'}[v.file.split('.').pop()];
  const out=await page.evaluate(async({data,mime,crest})=>{
   const img=new Image();img.src=`data:${mime};base64,${data}`;try{await img.decode()}catch{return {error:'não decodificou'}}
   const S=256,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');g.imageSmoothingQuality='high';
   if(crest){const k=Math.min(S/img.width,S/img.height)*.92,w=img.width*k,h=img.height*k;g.drawImage(img,(S-w)/2,(S-h)/2,w,h)}
   else{const side=Math.min(img.width,img.height),sx=(img.width-side)/2,sy=img.height>img.width?Math.min(img.height-side,(img.height-side)*.15):0;g.drawImage(img,sx,sy,side,side,0,0,S,S)}
   const blob=await new Promise(o=>c.toBlob(o,'image/webp',.9));if(!blob||blob.type!=='image/webp')return {error:'sem codificador webp'};
   const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return {data:btoa(s),w:img.width,h:img.height};
  },{data:b.toString('base64'),mime,crest:v.kind==='crest'});
  if(out.error){fail.push(k+': '+out.error);continue}
  const dest=join(ROOT,v.dest);mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,Buffer.from(out.data,'base64'));v.source={w:out.w,h:out.h};ok++;
 }
}finally{await browser.close()}
console.log(`convertidos ${ok}/${items.length}`+(fail.length?' · falhas: '+fail.slice(0,5).join(' | '):''));
