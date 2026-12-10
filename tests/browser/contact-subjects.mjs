// MSG-139: each of the four contact buttons opens a mailto to the contact address with the right subject; the owner's personal address appears nowhere.
//   NEXUS_BROWSER="<edge/chrome>" node tests/browser/contact-subjects.mjs dist
import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
const exe=process.env.NEXUS_BROWSER;if(!exe){console.log('contact-subjects: sem NEXUS_BROWSER, pulado');process.exit(0)}
const {chromium}=await import(process.env.NEXUS_PLAYWRIGHT?pathToFileURL(process.env.NEXUS_PLAYWRIGHT).href:'playwright-core');
const dir=process.argv[2]||'dist';const {createServer}=await import('node:http');const {readFileSync,existsSync}=await import('node:fs');const {join,extname}=await import('node:path');
const srv=createServer((q,r)=>{const f=join(dir,decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/,'/index.html'));if(!existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':extname(f)==='.html'?'text/html; charset=utf-8':'text/plain'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const br=await chromium.launch({executablePath:exe,headless:true});
try{const p=await br.newPage();await p.goto('http://127.0.0.1:'+srv.address().port+'/contato.html');await p.waitForSelector('#ct a[data-s]');
 const links=await p.$$eval('#ct a[data-s]',as=>as.map(a=>({s:a.getAttribute('data-s'),h:a.href})));
 assert.equal(links.length,4);
 for(const l of links){const u=new URL(l.h);assert.equal(u.protocol,'mailto:');assert.equal(decodeURIComponent(u.pathname),'dombeyel@gmail.com');assert.equal(u.searchParams.get('subject'),'[DOM Esports Manager] '+l.s)}
 assert.ok(!(await p.content()).includes('borges0607'));
 console.log('contact-subjects: ok · '+links.map(l=>l.s).join(' | '))}finally{await br.close();srv.close()}
