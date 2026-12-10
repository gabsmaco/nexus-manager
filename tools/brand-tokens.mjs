// Repeatable codemod (MSG-142): every brand-red literal in the CSS becomes one of the --br-* primitives (declared once in tokens.css),
// so a career theme only overrides those. Alpha literals become color-mix with the same alpha: the default rendering is identical.
// A literal stays when it means a match SIDE or a STATUS (decided by selector or property name). Usage: node tools/brand-tokens.mjs [--write|--skipped]
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const root=new URL('../',import.meta.url);
export const KEEP_SELECTOR=/\.red\b|\.rd\b|side-red|\.bad\b|danger|\.err\b|error|lose|loss|derrota|enemy|\.them\b|\.down\b|\.neg\b|\.rm-|\.foe\b/i;
export const KEEP_PROP=/^--(br-\d+|warn|danger|red|side-red)$/;
export function isBrandRed(six){
 const [r,g,b]=[0,2,4].map(i=>parseInt(six.slice(i,i+2),16)/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2;if(!d)return false;
 let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;
 return (h>=325||h<=12)&&d/(1-Math.abs(2*l-1))>.45&&l>.28&&l<.85;
}
const HEX=/#([0-9a-f]{6})([0-9a-f]{2})?(?![0-9a-f])/gi;
const pct=a=>+(parseInt(a,16)/255*100).toFixed(1);
// the list of primitives is what tokens.css declares; new colours are appended to it by --write
export function declared(tokens){return [...tokens.matchAll(/--br-(\d+):(#[0-9a-f]{6})/gi)].sort((a,b)=>a[1]-b[1]).map(m=>m[2].toLowerCase())}
export function convert(source,list,skipped){
 // comments are masked first: they may hold ; { } and colour examples
 const comments=[],css=source.replace(/\/\*[\s\S]*?\*\//g,m=>'\u0001'+(comments.push(m)-1)+'\u0001');
 const unmask=x=>x.replace(/\u0001(\d+)\u0001/g,(m,i)=>comments[i]),bare=x=>x.replace(/\u0001\d+\u0001/g,'');
 // walk declaration by declaration, knowing the selector of the innermost block
 let selector='';
 return unmask(css.split(/([{};])/).map((part,i,all)=>{
  if(all[i+1]==='{'){selector=part;return part}
  if(i%2)return part;
  const prop=(bare(part).match(/^\s*([-\w]+)\s*:/)||[])[1]||'';
  return part.replace(HEX,(m,c,a)=>{
   // #ff5d6c / #ff8595 / #ff8a96 are the red SIDE of a match (and --red / --danger): same meaning wherever written
   if(!isBrandRed(c)||/^(ff5d6c|ff8595|ff8a96)$/i.test(c))return m;
   if(KEEP_PROP.test(prop)||KEEP_SELECTOR.test(bare(selector))){skipped?.push(selector.trim().slice(-60)+' '+prop+' '+m);return m}
   const hex='#'+c.toLowerCase();let n=list.indexOf(hex);if(n<0){list.push(hex);n=list.length-1}
   const v='var(--br-'+(n+1)+')';
   return a?`color-mix(in srgb,${v} ${pct(a)}%,transparent)`:v;
  });
 }).join(''));
}
if(process.argv[1]&&process.argv[1].endsWith('brand-tokens.mjs')){
 const files=readdirSync(root).filter(f=>f.endsWith('.css')),read=f=>readFileSync(new URL(f,root),'utf8');
 const list=declared(read('tokens.css')),skipped=[];let changed=0;const out={};
 for(const f of files){const old=read(f),next=convert(old,list,skipped);if(next!==old){out[f]=next;changed++}}
 console.log('files',changed,'primitives',list.length,'kept',skipped.length);
 if(process.argv.includes('--skipped'))console.log(skipped.join('\n'));
 if(process.argv.includes('--write')){
  for(const [f,c] of Object.entries(out))writeFileSync(new URL(f,root),c);
  const t=read('tokens.css'),decl=' '+list.map((c,i)=>'--br-'+(i+1)+':'+c).join(';')+';';
  writeFileSync(new URL('tokens.css',root),t.replace(/ --br-1:#[^\n]*/,decl));
  console.log("BRAND="+list.join(','));
 }
}
