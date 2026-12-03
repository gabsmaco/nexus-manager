// Design-token lint (CHATGPT-REVIEW 7385121579/7385149132): measures, per CSS file of the site, how many raw values
// bypass the design tokens (hex/rgb/hsl colours and px font sizes written outside a custom-property definition), and
// which custom properties are defined in more than one file (conflicting :root layers, the P1 CSS debt).
// The baseline in docs/design/token-baseline.json is a ratchet: a file may never get worse; improvements lower it with
// --write-baseline. Exit 1 when any file exceeds its baseline or a new conflicting property appears.
//   node tools/token-lint.mjs [--json] [--write-baseline]
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('..',import.meta.url)),BASE=ROOT+'docs/design/token-baseline.json';
export function cssFiles(){const html=readFileSync(ROOT+'index.html','utf8');return [...html.matchAll(/<link rel="stylesheet" href="([^"]+\.css)"/g)].map(m=>m[1])}
// A declaration ending in /* token-ok: <reason> */ is an explicit, reviewed exception (team colours, art, data states).
const strip=css=>css.replace(/[^;{}]*\/\*\s*token-ok:[^*]*\*\//g,'').replace(/\/\*[\s\S]*?\*\//g,'');
// declarations "prop:value" outside custom-property definitions
export function scan(css){css=strip(css);const out={colors:0,fontPx:0,defs:[],refs:[]};
 for(const m of css.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g))if(!m[2])out.refs.push(m[1]);// references without fallback
 for(const m of css.matchAll(/([-\w]+)\s*:\s*([^;{}]+)/g)){const [,prop,val]=m;
  if(prop.startsWith('--')){out.defs.push(prop);continue}
  if(/^(?:[a-z]+|-webkit-[a-z-]+)$/i.test(prop)===false&&!prop.includes('-'))continue;
  out.colors+=(val.match(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/gi)||[]).length;
  if(prop==='font-size'&&/\d(?:\.\d+)?px/.test(val))out.fontPx++}
 out.defs=[...new Set(out.defs)];out.refs=[...new Set(out.refs)];return out}
export function measure(files,read){const per={},owners={},refs={};
 for(const f of files){const r=scan(read(f));per[f]={colors:r.colors,fontPx:r.fontPx};for(const d of r.defs)(owners[d]=owners[d]||[]).push(f);for(const x of r.refs)(refs[x]=refs[x]||[]).push(f)}
 // var(--x) with no fallback and no definition in any stylesheet (inline style= definitions from JS are allowed)
 const unresolved=Object.keys(refs).filter(x=>!owners[x]).sort();
 const conflicts=Object.fromEntries(Object.entries(owners).filter(([,v])=>v.length>1).sort());
 const total=Object.values(per).reduce((a,v)=>({colors:a.colors+v.colors,fontPx:a.fontPx+v.fontPx}),{colors:0,fontPx:0});
 return {per,conflicts,total,unresolved}}
export function compare(cur,base){const errs=[];
 for(const [f,v] of Object.entries(cur.per)){const b=base.per?.[f];if(!b){errs.push(f+': arquivo novo sem linha de base (use tokens ou --write-baseline)');continue}
  for(const k of ['colors','fontPx'])if(v[k]>b[k])errs.push(`${f}: ${k} ${v[k]} > linha de base ${b[k]}`)}
 for(const p of cur.unresolved||[])if(!(base.unresolved||[]).includes(p))errs.push(p+': var() sem definição nem fallback (nova)');
 for(const p of Object.keys(cur.conflicts))if(!base.conflicts?.[p])errs.push(`${p}: nova propriedade definida em mais de um arquivo (${cur.conflicts[p].join(', ')})`);
 return errs}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const cur=measure(cssFiles(),f=>readFileSync(ROOT+f,'utf8'));
 if(process.argv.includes('--write-baseline')){const old=existsSync(BASE)?JSON.parse(readFileSync(BASE,'utf8')):null,up=old?compare(cur,old).filter(e=>!/arquivo novo/.test(e)):[];
  if(up.length&&!process.argv.includes('--allow-increase')){console.error('linha de base não sobe sozinha (use --allow-increase com justificativa no commit):\n'+up.join('\n'));process.exit(1)}
  writeFileSync(BASE,JSON.stringify({at:new Date().toISOString().slice(0,10),...cur},null,1)+'\n');console.log('linha de base gravada:',cur.total)}
 if(process.argv.includes('--json'))console.log(JSON.stringify(cur,null,1));
 else{for(const [f,v] of Object.entries(cur.per).sort((a,b)=>b[1].colors-a[1].colors))console.log(`${f.padEnd(18)} cores soltas ${String(v.colors).padStart(4)} · font-size px ${v.fontPx}`);
  console.log(`total: ${cur.total.colors} cores soltas, ${cur.total.fontPx} font-size em px; propriedades em conflito entre arquivos: ${Object.keys(cur.conflicts).length}; var() sem definição: ${cur.unresolved.length}${cur.unresolved.length?' ('+cur.unresolved.slice(0,8).join(', ')+')':''}`)}
 const base=existsSync(BASE)?JSON.parse(readFileSync(BASE,'utf8')):null,errs=base?compare(cur,base):['sem linha de base'];
 if(errs.length){console.error(errs.join('\n'));process.exitCode=1}}
