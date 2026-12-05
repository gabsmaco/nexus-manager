/* NEXUS local-only image library. No upload or external request. */
(function(){
"use strict";
if(D.mode!=="real")return;
const targets=new Map(),urls=new Map(),loaded=new Set();
for(const p of D.players)if(p.localPhotoPath)targets.set(p.localPhotoPath,{object:p,field:"photo"});
for(const t of D.teams)if(t.localLogoPath)targets.set(t.localLogoPath,{object:t,field:"logo"});
let message="Imagens hospedadas são exibidas automaticamente. O acervo local complementa as ausentes.",busy=false;
const read=async(f,o,n)=>new Uint8Array(await f.slice(o,o+n).arrayBuffer()),dv=b=>new DataView(b.buffer,b.byteOffset,b.byteLength),enc=new TextDecoder();
const valid=b=>b.length>=16&&b.length<=5*1024*1024&&b[0]===82&&b[1]===73&&b[2]===70&&b[3]===70&&b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80;
const dbp=new Promise((resolve,reject)=>{const r=indexedDB.open("nexus-local-media-v1",1);r.onupgradeneeded=()=>r.result.createObjectStore("images",{keyPath:"path"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
function attach(row){const t=targets.get(row.path);if(!t||!(row.blob instanceof Blob))return;if(urls.has(row.path))URL.revokeObjectURL(urls.get(row.path));const u=URL.createObjectURL(row.blob);urls.set(row.path,u);t.object[t.field]=u;loaded.add(row.path)}
async function persist(rows){const db=await dbp;await new Promise((resolve,reject)=>{const tx=db.transaction("images","readwrite");for(const r of rows)tx.objectStore("images").put(r);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)});rows.forEach(attach)}
async function restore(){const db=await dbp;const rows=await new Promise((resolve,reject)=>{const r=db.transaction("images").objectStore("images").getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});let n=0;for(const r of rows)if(targets.has(r.path)&&r.blob instanceof Blob&&valid(new Uint8Array(await r.blob.arrayBuffer()))){attach(r);n++}return n}
async function fromZip(f,emit){
 const start=Math.max(0,f.size-65557),tail=await read(f,start,f.size-start),v=dv(tail);let e=tail.length-22;
 for(;e>=0;e--)if(v.getUint32(e,true)===0x06054b50&&e+22+v.getUint16(e+20,true)===tail.length)break;
 if(e<0||v.getUint16(e+4,true)||v.getUint16(e+6,true))throw Error("ZIP inválido ou multipartes");
 const n=v.getUint16(e+10,true),size=v.getUint32(e+12,true),off=v.getUint32(e+16,true);
 if(size>12*1024*1024||off+size>start+e)throw Error("Diretório ZIP inválido");
 const cd=await read(f,off,size),c=dv(cd);let j=0;
 for(let i=0;i<n;i++){
  if(j+46>cd.length||c.getUint32(j,true)!==0x02014b50)throw Error("Entrada ZIP inválida");
  const flags=c.getUint16(j+8,true),method=c.getUint16(j+10,true),compressed=c.getUint32(j+20,true),original=c.getUint32(j+24,true),nl=c.getUint16(j+28,true),el=c.getUint16(j+30,true),cl=c.getUint16(j+32,true),local=c.getUint32(j+42,true);
  const path=enc.decode(cd.slice(j+46,j+46+nl));j+=46+nl+el+cl;
  // V7 archives store original uncompressed WebP bytes (method 0).
  if(!targets.has(path)||(flags&1)||original>5*1024*1024||!original||method!==0||compressed!==original)continue;
  const h=await read(f,local,30),hv=dv(h);if(h.length!==30||hv.getUint32(0,true)!==0x04034b50)continue;
  const pos=local+30+hv.getUint16(26,true)+hv.getUint16(28,true);if(pos+compressed>off)continue;
  const b=await read(f,pos,compressed);if(valid(b))await emit({path,blob:new Blob([b],{type:"image/webp"})});
 }
}
async function fromV4(f,emit){if(f.size>50*1024*1024)throw Error("JSON acima do limite");const d=JSON.parse(await f.text());for(const [key,x] of Object.entries(d.files||{})){const path=key.replace(/^\//,"");if(!targets.has(path)||x?.encoding!=="base64"||typeof x.content!=="string"||x.content.length>7*1024*1024)continue;const b=Uint8Array.from(atob(x.content),c=>c.charCodeAt(0));if(valid(b))await emit({path,blob:new Blob([b],{type:"image/webp"})})}}
async function fromImage(f,emit){const path="photos/"+f.name;if(!targets.has(path)||f.size>5*1024*1024)return;const b=new Uint8Array(await f.arrayBuffer());if(valid(b))await emit({path,blob:new Blob([b],{type:"image/webp"})})}
const baseSettings=settings;
settings=function(){const visible=new Set([...(window.NEXUS_HOSTED_MEDIA||[]),...loaded]),count=[...visible].filter(x=>x.startsWith("photos/")).length,logos=[...visible].filter(x=>x.startsWith("logos/")).length;return baseSettings()+ '<section class="panel"><h3>Acervo local · fotografias e logos</h3><p>'+count+'/'+D.players.length+' retratos · '+logos+' logos disponíveis (hospedados ou locais).</p><p class="muted">Selecione os ZIPs V7 e o JSON V4 que você já possui, ou fotos WebP individuais autorizadas com o nome esperado. Apenas imagens compatíveis serão importadas; áudio e código são ignorados. As imagens permanecem no navegador, sem upload à Vercel ou GitHub. Utilize apenas arquivos que você tem direito de usar.</p><label>Selecionar acervo <input id="localMediaInput" type="file" accept=".zip,.json,.webp" multiple '+(busy?"disabled":"")+'></label><p id="localMediaStatus" aria-live="polite">'+h(message)+'</p><a href="photo-review.json" target="_blank" rel="noopener">Ver lista dos 374 retratos faltantes</a></section>'};
document.addEventListener("change",async e=>{if(e.target.id!=="localMediaInput"||busy)return;const fs=[...e.target.files];busy=true;let batch=[],n=0,errors=[];const emit=async row=>{batch.push(row);n++;if(batch.length>=80){await persist(batch);batch=[]}const status=document.getElementById("localMediaStatus");if(status)status.textContent="Importando "+n+" imagens..."};render();try{for(const f of fs){try{if(/\.zip$/i.test(f.name))await fromZip(f,emit);else if(/\.json$/i.test(f.name))await fromV4(f,emit);else await fromImage(f,emit)}catch(err){errors.push(f.name+": "+String(err.message||err))}}if(batch.length)await persist(batch);message=n+" imagens processadas. "+(errors.length?errors.join("; "):"Acervo salvo neste navegador.")}catch(err){message="Falha ao salvar acervo: "+String(err.message||err)}finally{busy=false;render()}});
restore().then(n=>{if(n)render()}).catch(()=>{message="Armazenamento de imagens indisponível neste navegador.";render()});
})();