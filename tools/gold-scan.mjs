// Lote D (MSG-137 item 1): finds gold/yellow colours (hue 35-60, saturation > .35) in CSS/JS/HTML sources. Read-only; prints file:line and the colour.
// Usage: node tools/gold-scan.mjs [--json]. Exit 1 if any is found (used by tests/no-gold.test.mjs).
import {readFileSync,readdirSync,statSync} from 'node:fs';import {join} from 'node:path';
const SKIP=new Set(['dist','node_modules','.cache','tests','tools','live-demo','docs','referencias','prototypes','vendor','server','firebase','.git']);
const files=[];(function walk(d){for(const f of readdirSync(d)){if(SKIP.has(f))continue;const p=join(d,f),s=statSync(p);if(s.isDirectory())walk(p);else if(/\.(css|js|html)$/.test(f)&&!/-data\.js$|^real-|^photo-|leaguepedia-data|event-data|roster-snapshot|staff-base|staff-market/.test(f))files.push(p)}})('.');
const hsl=(r,g,b)=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,d=M-m;if(!d)return[0,0,l];const s=d/(1-Math.abs(2*l-1));let h=M===r?((g-b)/d)%6:M===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;return[h,s,l]};
const hits=[];
for(const f of files){const L=readFileSync(f,'utf8').split('\n');L.forEach((line,i)=>{
 for(const m of line.matchAll(/#([0-9a-fA-F]{6})\b|#([0-9a-fA-F]{3})\b/g)){let x=m[1]||m[2].split('').map(c=>c+c).join('');const [h,s,l]=hsl(parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4,6),16));if(h>=35&&h<=60&&s>.35&&l>.2&&l<.9)hits.push({f,line:i+1,c:'#'+x})}
 for(const m of line.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)){const [h,s,l]=hsl(+m[1],+m[2],+m[3]);if(h>=35&&h<=60&&s>.35&&l>.2&&l<.9)hits.push({f,line:i+1,c:m[0]+')'})}})}
if(process.argv.includes('--json'))console.log(JSON.stringify(hits));else{for(const h of hits)console.log(h.f+':'+h.line+' '+h.c);console.log(hits.length+' ocorrencias de dourado/amarelo')}
process.exit(hits.length?1:0);
