// Team palettes (plan 100, item I; MSG-094). RUNS ONLY ON THIS PC / CI: reads the local logos (logos/, never in git) once, in a headless browser
// (it can decode .webp; Node alone cannot), measures per logo the dominant brand hue (ignoring white, black and low-saturation greys) and how
// light the logo is, derives the brand gradient with the shared rule in team-palette.js, and writes ONLY hex + tile type to team-palettes-data.js.
// The 8 CBLOL palettes measured from the @ratotolol arts (MSG-094 table) override the derived ones. Idempotent: same logos -> same file.
// No logo or no chroma -> neutral graphite (never a random or invented colour).
//   NEXUS_BROWSER="<edge/chrome>" NEXUS_PLAYWRIGHT=live-demo/node_modules/playwright-core/index.mjs node tools/team-palettes.mjs [--write] [--report]
import vm from 'node:vm';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),WRITE=process.argv.includes('--write'),REPORT=process.argv.includes('--report');
const ctx=vm.createContext({window:{},console:{log(){},warn(){}}});
vm.runInContext(readFileSync(join(ROOT,'real-base.js'),'utf8'),ctx);
vm.runInContext(readFileSync(join(ROOT,'team-palette.js'),'utf8'),ctx);
const TEAMS=ctx.window.NEXUS_REAL.teams,PAL=ctx.window.NexusTeamPalette;
// MSG-094 measured table (top / mid / base) + the tile the arts use (tint colour measured, or white)
const MEASURED={
 'LOUD':{top:'#24AF4C',mid:'#095526',base:'#04240F',tile:'tint',tileBg:'#085426'},
 'paiN Gaming':{top:'#D03557',mid:'#8F0E2C',base:'#30050F',tile:'white'},
 'LØS':{top:'#DF8A3A',mid:'#AB400A',base:'#421404',tile:'tint',tileBg:'#9A4203'},
 'FURIA':{top:'#6072B2',mid:'#242F5C',base:'#0E122F',tile:'white'},
 'RED Canids':{top:'#CD384E',mid:'#8A0D1F',base:'#461B22',tile:'white'},
 'Fluxo W7M':{top:'#B227A6',mid:'#68169C',base:'#441E4F',tile:'tint',tileBg:'#531793'},
 'Vivo Keyd Stars':{top:'#8759D3',mid:'#461F96',base:'#1B0A41',tile:'white'},
 'Leviatan':{top:'#60A3D8',mid:'#1B60A1',base:'#082547',tile:'tint',tileBg:'#1E5D92'}};
function measureInPage(b64){
 return new Promise(res=>{const im=new Image();im.onload=()=>{try{const N=48,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.clearRect(0,0,N,N);
  const r=Math.min(N/im.width,N/im.height),w=im.width*r,h=im.height*r;x.drawImage(im,(N-w)/2,(N-h)/2,w,h);const d=x.getImageData(0,0,N,N).data;
  const bins=new Array(36).fill(0),sat=new Array(36).fill(0);let opaque=0,lumSum=0,chroma=0,corner=0;
  for(let i=0;i<d.length;i+=4){const a=d[i+3];if(a<128)continue;opaque++;const R=d[i]/255,G=d[i+1]/255,B=d[i+2]/255,mx=Math.max(R,G,B),mn=Math.min(R,G,B),l=(mx+mn)/2,dl=mx-mn,s=dl?dl/(1-Math.abs(2*l-1)):0;
   lumSum+=0.2126*R+0.7152*G+0.0722*B;
   if(s<0.3||l<0.12||l>0.92)continue;let hh=mx===R?((G-B)/dl)%6:mx===G?(B-R)/dl+2:(R-G)/dl+4;hh*=60;if(hh<0)hh+=360;const k=Math.floor(hh/10)%36;bins[k]+=s;sat[k]+=s*s;chroma++}
  for(const [px,py] of [[0,0],[N-1,0],[0,N-1],[N-1,N-1]])if(d[(py*N+px)*4+3]>200)corner++;
  let best=0;for(let k=1;k<36;k++)if(bins[k]>bins[best])best=k;const tot=bins.reduce((p,q)=>p+q,0);
  // circular smoothing: take the dominant bin and its neighbours
  const nb=[(best+35)%36,best,(best+1)%36];let hx=0,hy=0,ws=0;for(const k of nb){const ang=(k*10+5)*Math.PI/180;hx+=Math.cos(ang)*bins[k];hy+=Math.sin(ang)*bins[k];ws+=bins[k]}
  const H=(Math.atan2(hy,hx)*180/Math.PI+360)%360,S=ws?Math.min(1,(sat[best]/(bins[best]||1))):0;
  res({opaque,chromaFrac:opaque?chroma/opaque:0,H:Math.round(H),S:Math.round(S*100),lum:opaque?+(lumSum/opaque).toFixed(3):null,opaqueCorners:corner,domShare:tot?+(bins[best]/tot).toFixed(2):0})}catch(e){res({error:String(e)})}};
  im.onerror=()=>res({error:'decode'});im.src=b64})}
const exe=process.env.NEXUS_BROWSER;if(!exe){console.error('NEXUS_BROWSER ausente');process.exit(2)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(resolve(process.env.NEXUS_PLAYWRIGHT)).href:'playwright-core');
const br=await chromium.launch({executablePath:exe,headless:true});
const out={},rep=[];
try{
 const page=await br.newPage();await page.setContent('<html><body></body></html>');
 for(const t of TEAMS){
  const m=MEASURED[t.name]||MEASURED[t.id];
  if(m){out[t.name]={...m,from:'medida (artes @ratotolol)'};continue}
  const f=t.localLogoPath&&join(ROOT,t.localLogoPath);
  if(!f||!existsSync(f)){out[t.name]={...PAL.GRAPHITE};rep.push([t.name,'sem logo local']);continue}
  const ext=f.endsWith('.png')?'png':'webp',b64='data:image/'+ext+';base64,'+readFileSync(f).toString('base64');
  const r=await page.evaluate(measureInPage,b64);
  if(r.error||!r.opaque||r.chromaFrac<0.04){out[t.name]={...PAL.GRAPHITE,from:r.error?'graphite (erro)':'graphite (logo sem cor de marca)'};rep.push([t.name,r.error||'sem cromaticidade']);continue}
  const d=PAL.derive(r.H,r.S);
  // the product identity has no gold: a yellow/olive brand hue becomes neutral graphite instead
  if(PAL.isGold(d.mid)||PAL.isGold(d.top)){out[t.name]={...PAL.GRAPHITE,from:'graphite (tom dourado evitado)'};rep.push([t.name,'tom dourado evitado']);continue}
  // golden rule of the arts: light/neon logo -> tinted tile (darker than mid); dark or multicolour logo -> white tile
  const tint=r.lum!=null&&r.lum>=0.55&&r.domShare>=0.6;
  out[t.name]={top:d.top,mid:d.mid,base:d.base,tile:tint?'tint':'white',...(tint?{tileBg:d.base}:{}),from:'derivada do logo (H '+r.H+', S '+r.S+')'};
 }
}finally{await br.close()}
const names=Object.keys(out).sort((a,b)=>a.localeCompare(b));
const body=names.map(n=>' '+JSON.stringify(n)+':'+JSON.stringify(out[n])).join(',\n');
const text='/* Generated by tools/team-palettes.mjs (plan 100, item I). Hex only: no logo, art or layout of third parties. The 8 CBLOL palettes were measured by us from the\n   arts of @ratotolol (MSG-094, credited in DATA-CREDITS.md); the others derive from the dominant hue of the local logo with the same rule. Do not edit by hand. */\nwindow.NEXUS_TEAM_PALETTES={\n'+body+'\n};\n';
if(REPORT)for(const r of rep)console.log(r.join(' | '));
const kinds={};for(const n of names)kinds[out[n].from.split(' (')[0]]=(kinds[out[n].from.split(' (')[0]]||0)+1;
console.log(names.length+' clubes: '+JSON.stringify(kinds));
if(WRITE){writeFileSync(join(ROOT,'team-palettes-data.js'),text);console.log('team-palettes-data.js escrito')}else console.log('(simulação: use --write)');
