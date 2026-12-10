// Security and cache headers for the published site (02-MSG-066, owner order 2026-12-09: "boas práticas de acesso").
// One source of truth: vercel.json carries exactly webHeaders() (tests/web-headers.test.mjs keeps them equal) and
// tools/publish-test.mjs merges the same list into the test site's vercel.json.
//   node tools/web-headers.mjs --write     rewrites the "headers" block of vercel.json
// Content-Security-Policy is REPORT-ONLY: the browser lists what it would block in the console, nothing breaks.
// It is promoted to enforcing only after a full play session shows no violations (owner/Claude decision, not automatic).
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';

const GOOGLE='https://www.gstatic.com https://apis.google.com https://accounts.google.com';
const FIREBASE_NET='https://*.googleapis.com https://*.firebaseapp.com https://*.firebaseio.com';
// what the game really loads: its own files, Riot's public Data Dragon art (champion icons), Google/Firebase for sign-in.
export const CSP=[
 "default-src 'self'",
 `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${GOOGLE}`,
 "style-src 'self' 'unsafe-inline'",
 "img-src 'self' data: blob: https://ddragon.leagueoflegends.com https://*.googleusercontent.com",
 "font-src 'self' data:",
 `connect-src 'self' ${FIREBASE_NET}`,
 `frame-src https://*.firebaseapp.com https://accounts.google.com`,
 "worker-src 'self' blob:",
 "media-src 'self' blob: data:",
 "object-src 'none'",
 "base-uri 'self'",
 "form-action 'self'",
 "frame-ancestors 'none'"
].join('; ');

const h=(key,value)=>({key,value});
export function webHeaders(){
 return [
  {source:'/(.*)',headers:[
   h('Strict-Transport-Security','max-age=63072000; includeSubDomains'),
   h('X-Content-Type-Options','nosniff'),
   h('X-Frame-Options','DENY'),
   h('Referrer-Policy','strict-origin-when-cross-origin'),
   h('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'),
   // the Google sign-in window needs to keep a handle to the page: same-origin would break it
   h('Cross-Origin-Opener-Policy','same-origin-allow-popups'),
   h('Content-Security-Policy-Report-Only',CSP)]},
  // the page itself and the version marker are always revalidated, so a new release reaches players on the next open
  {source:'/',headers:[h('Cache-Control','public, max-age=0, must-revalidate')]},
  {source:'/index.html',headers:[h('Cache-Control','public, max-age=0, must-revalidate')]},
  {source:'/version.json',headers:[h('Cache-Control','no-store')]},
  // code and data files keep their names between releases: always revalidate (cheap 304 through the ETag)
  {source:'/(.*)\\.(js|css|json|md)',headers:[h('Cache-Control','public, max-age=0, must-revalidate')]},
  // pictures change rarely: an hour in the browser, a day while revalidating in the background
  {source:'/(logos|photos)/(.*)',headers:[h('Cache-Control','public, max-age=3600, stale-while-revalidate=86400')]},
  {source:'/vendor/(.*)',headers:[h('Cache-Control','public, max-age=86400')]}
 ];
}

export function vercelWith(base,extra={}){return {...base,...extra,headers:webHeaders()}}

if(process.argv[1]===fileURLToPath(import.meta.url)&&process.argv.includes('--write')){
 const f=join(dirname(fileURLToPath(import.meta.url)),'..','vercel.json');
 const cur=JSON.parse(readFileSync(f,'utf8'));writeFileSync(f,JSON.stringify(vercelWith(cur),null,2)+'\n');
 console.log('vercel.json: headers atualizados');
}
