// Redesign, token step 1 (git audit 2026-12-04: 885 raw colours / 268 px font sizes outside the tokens): replaces a raw
// value by its design token ONLY when the value is exactly the token's value (#fff == #ffffff, case ignored; 13px ==
// --fs-sm), so the rendered page is identical. Custom-property definitions and values without an exact token are left
// for the manual migration. Deterministic; prints what changed.  node tools/token-codemod.mjs [--write] [files...]
import {readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
// #rgb/#rgba expand to #rrggbb/#rrggbbaa; an alpha of ff is the opaque colour (#ffffffff == #ffffff)
export const normHex=h=>{h=h.toLowerCase();if(h.length===4||h.length===5)h='#'+[...h.slice(1)].map(c=>c+c).join('');return h.length===9&&h.endsWith('ff')?h.slice(0,7):h};
// token value -> name, from tokens.css :root (first definition wins; only literal hex colours and px sizes)
export function tokenMap(css){const colors=new Map(),sizes=new Map();
 for(const m of css.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)){const [,name,v]=m,val=v.trim();
  if(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(val)){const k=normHex(val);if(!colors.has(k))colors.set(k,name)}
  else if(/^fs-/.test(name)&&/^\d+px$/.test(val)&&!sizes.has(val))sizes.set(val,name)}
 return {colors,sizes}}
// rewrite one stylesheet: only inside normal declarations (property not starting with --)
export function rewrite(css,{colors,sizes}){let n=0;
 const out=css.replace(/(^|[;{\s])([a-z-]+)(\s*:\s*)([^;{}]+)(?=[;}])/gi,(all,pre,prop,colon,val)=>{
  if(prop.startsWith('--'))return all;
  let v=val.replace(/#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|#[0-9a-f]{4}\b|#[0-9a-f]{3}\b/gi,h=>{const t=colors.get(normHex(h));if(t){n++;return `var(--${t})`}return h});
  if(/^font-size$/i.test(prop))v=v.replace(/^\s*(\d+px)\s*(!important)?\s*$/i,(s,px,imp)=>{const t=sizes.get(px);if(t){n++;return ' '.repeat(s.length-s.trimStart().length)+`var(--${t})`+(imp?' '+imp:'')}return s});
  return pre+prop+colon+v});
 return {css:out,changes:n}}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const map=tokenMap(readFileSync(join(ROOT,'tokens.css'),'utf8'));
 const files=process.argv.slice(2).filter(a=>!a.startsWith('--'));
 const T=await import('./token-lint.mjs');const list=files.length?files:T.cssFiles().filter(f=>f!=='tokens.css');
 let total=0;for(const f of list){const src=readFileSync(join(ROOT,f),'utf8'),r=rewrite(src,map);if(!r.changes)continue;total+=r.changes;console.log(f.padEnd(22),r.changes);
  if(process.argv.includes('--write'))writeFileSync(join(ROOT,f),r.css)}
 console.log('total',total,process.argv.includes('--write')?'(gravado)':'(simulação)');
}
