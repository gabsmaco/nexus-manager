import {createHash} from "node:crypto";
import {mkdir,copyFile,rm,readdir,readFile,writeFile} from "node:fs/promises";
const names=["index.html","tokens.css","style.css","premium.css","ui-broadcast.css","data.js","leaguepedia-data.js","leaguepedia-adapter.js","ratings.js","draft-planner.js","team-org-data.js","league-base.js","engine.js","career-growth.js","draft-phase.js","champion-art.js","match-report.js","ut-contracts.js","inbox.js","staff.js","transfer-talks.js","sim-long.js","app.js","ui-icons.js","premium.js","ui-career.js","ui-draft-phase.js","arena-model.js","anim-timeline.js","dom-arena.js","battle-events.js","report-adapter.js","renderer.js","battle-contract.js","battle-col-provider.js","battle-gate.js","graphics-settings.js","ui-anim3d.js","ui-inbox.js","ui-inbox.css","ui-complex.js","ui-complex.css","ui-sim.js","ui-sim.css","nexus-store.js","ui-store.js","ui-newcareer.js","session-trace.js","ui-store.css","ui-talks.js","ui-talks.css","ut-cup.js","ui-ut.js","rooms-config.js","rooms-http.js","ui-rooms.js","challenges.js","ui-challenges.js","ui-startmenu.js","ui-ut.css","ui-home.js","ui-home.css","ui-roster.js","ui-roster.css","roster-data.js","roster-base.js","roster-projection.js","market-filters.js","ui-market.js","ui-market.css","staff-data.js","staff-base.js","staff-market.js","staff-photos.js","ui-staff.js","academy.js","ai-window.js","ui-academy.js","trials.js","ui-trials.js","ui-staff.css","ui-league.js","ui-league.css","ui-shell.js","ui-shell.css","real-base.js","real-players-0.js","real-players-1.js","real-players-2.js","real-players-3.js","real-players-4.js","real-players-5.js","real-players-6.js","data-switch.js","DATA-CREDITS.md","photo-local.js","boot.js","photo-review.json","media-apply.js","battle-showdown-test.html"];
await rm("dist",{recursive:true,force:true});
await mkdir("dist",{recursive:true});
for(const name of names) await copyFile(name,"dist/"+name);
console.log("NEXUS: "+names.length+" arquivos de interface preparados.");
// DOM ANIMATION ENGINE: Three.js r171 (MIT) and the Draco decoder (Apache-2.0), loaded on demand by ui-anim3d.js.
// No champion model is ever copied here: Riot assets are private use only (IP-INVENTORY); see tools/anim-models.mjs.
{const {cp}=await import("node:fs/promises");await cp("vendor/three","dist/vendor/three",{recursive:true});}
{/* Motor 3D COL embutido: os binários viajam como ZIP em base64 partido (col3d-pack/),
      porque a publicação no GitHub desta branch é só de texto. Extração com zlib puro. */
 const {readFile:rf2,writeFile:wf2,mkdir:mk2}=await import("node:fs/promises");
 const {inflateRawSync}=await import("node:zlib");
 const {join:jn2,dirname:dn2}=await import("node:path");
 const parts=[];for(let i=0;;i++){try{parts.push(await rf2("col3d-pack/part-"+String(i).padStart(2,"0")+".b64","utf8"))}catch{break}}
 if(parts.length){
  const zip=Buffer.from(parts.join(""),"base64");
  let eocd=-1;for(let i=zip.length-22;i>=0;i--){if(zip.readUInt32LE(i)===0x06054b50){eocd=i;break}}
  const count=zip.readUInt16LE(eocd+10);let off=zip.readUInt32LE(eocd+16);let extracted=0;
  for(let n=0;n<count;n++){
   const method=zip.readUInt16LE(off+10),compSize=zip.readUInt32LE(off+20),nameLen=zip.readUInt16LE(off+28),extraLen=zip.readUInt16LE(off+30),commentLen=zip.readUInt16LE(off+32),localOff=zip.readUInt32LE(off+42);
   const name=zip.toString("utf8",off+46,off+46+nameLen);off+=46+nameLen+extraLen+commentLen;
   if(name.endsWith("/"))continue;
   const lnLen=zip.readUInt16LE(localOff+26),leLen=zip.readUInt16LE(localOff+28),dataStart=localOff+30+lnLen+leLen;
   const raw=zip.subarray(dataStart,dataStart+compSize);
   const out=method===8?inflateRawSync(raw):Buffer.from(raw);
   const dest=jn2("dist/col3d",name);await mk2(dn2(dest),{recursive:true});await wf2(dest,out);extracted++;
  }
  console.log("NEXUS: motor 3D COL extraído de col3d-pack ("+extracted+" arquivos).");
 }}

const media=[];
for(const dir of ["photos","logos"]){
 let entries=[];try{entries=await readdir(dir,{withFileTypes:true})}catch(err){if(err.code!=="ENOENT")throw err}
 await mkdir("dist/"+dir,{recursive:true});
 for(const e of entries){if(!e.isFile()||!/^[-a-zA-Z0-9_.]+\.(webp|png|jpg|jpeg)$/i.test(e.name))continue;
 const path=dir+"/"+e.name,b=await readFile(path);const webp=b.length>=12&&b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
 const png=b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const jpeg=b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255;
 if(b.length>5*1024*1024||!(webp||png||jpeg))continue;
 await copyFile(path,"dist/"+path);media.push(path)
 }
}
// Optional verified V12 portrait pack; no dependencies or network calls.
let portraitPack;
try { portraitPack = await readFile('nexus-portraits.zip'); } catch (err) { if (err.code !== 'ENOENT') throw err; }
if (portraitPack) {
  const expected = '92d2051b844929a08bd9c756bd19878ebc292b8a7e960d501df4839254b622eb';
  const actual = createHash('sha256').update(portraitPack).digest('hex');
  if (actual !== expected) throw new Error('NEXUS: pacote de retratos V12 não corresponde ao SHA-256 validado');
  const seen = new Set();
  let offset = 0;
  while (offset + 4 <= portraitPack.length && portraitPack.readUInt32LE(offset) === 0x04034b50) {
    if (offset + 30 > portraitPack.length) throw new Error('ZIP truncado');
    const flags = portraitPack.readUInt16LE(offset + 6), method = portraitPack.readUInt16LE(offset + 8);
    const compressed = portraitPack.readUInt32LE(offset + 18), size = portraitPack.readUInt32LE(offset + 22);
    const nameLength = portraitPack.readUInt16LE(offset + 26), extraLength = portraitPack.readUInt16LE(offset + 28);
    const start = offset + 30 + nameLength + extraLength, end = start + compressed;
    if (flags !== 0 || method !== 0 || compressed !== size || size < 16 || size > 5*1024*1024 || end > portraitPack.length) throw new Error('Entrada de retrato inválida');
    const path = portraitPack.toString('ascii', offset + 30, offset + 30 + nameLength);
    const bytes = portraitPack.subarray(start, end);
    if (!/^photos\/[-a-zA-Z0-9_.]+\.webp$/.test(path) || seen.has(path) || bytes.toString('ascii',0,4)!=='RIFF' || bytes.toString('ascii',8,12)!=='WEBP') throw new Error('Nome ou formato de retrato inválido');
    seen.add(path);
    await writeFile('dist/' + path, bytes);
    if (!media.includes(path)) media.push(path);
    offset = end;
  }
  if (seen.size !== 1281 || offset + 4 > portraitPack.length || portraitPack.readUInt32LE(offset) !== 0x02014b50) throw new Error('Pacote de retratos incompleto');
  console.log('NEXUS: '+seen.size+' retratos V12 verificados e hospedados automaticamente.');
}
// --pi-neutro (BETA-2012 consensus, task pi-neutro): no third-party portraits, crests or champion art in the build; the
// UI falls back to its own monograms. Mitigation for the PI gate, not its approval. The default build is unchanged.
const PI_NEUTRAL=process.argv.includes("--pi-neutro")||process.env.NEXUS_PI_NEUTRO==="1";
if(PI_NEUTRAL){await rm("dist/photos",{recursive:true,force:true});await rm("dist/logos",{recursive:true,force:true});media.length=0;console.log("NEXUS: build neutra a PI: sem retratos, escudos nem arte de campeão de terceiros.")}
await writeFile("dist/media-hosted.js","window.NEXUS_HOSTED_MEDIA="+JSON.stringify(media)+";"+(PI_NEUTRAL?"window.NEXUS_PI_NEUTRAL=true;":"")+"\n");
console.log("NEXUS: "+media.length+" imagens autorizadas incluídas.");
// DOM PROTECTION (P0): pre-publication gate. dist/ is what Vercel and the private demo serve: any credential or
// private key in it aborts the build (exit 1), so nothing with a secret is ever distributed. Values are never printed.
{const {scanTree}=await import("./tools/secret-scan.mjs");const r=scanTree("dist"),bad=r.findings.filter(f=>f.block);
 if(bad.length){console.error("NEXUS: publicação bloqueada: possível credencial em dist/: "+bad.slice(0,10).map(f=>f.rule+" "+f.path+":"+f.line).join("; "));process.exit(1)}
 console.log("NEXUS: varredura de segredos em dist/ ok ("+r.files+" arquivos de texto)");}
