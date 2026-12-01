import {mkdir,copyFile,rm,readdir,readFile,writeFile} from "node:fs/promises";
const names=["index.html","style.css","premium.css","data.js","leaguepedia-data.js","leaguepedia-adapter.js","engine.js","app.js","premium.js","real-base.js","real-players-0.js","real-players-1.js","real-players-2.js","real-players-3.js","real-players-4.js","real-players-5.js","real-players-6.js","data-switch.js","DATA-CREDITS.md","photo-local.js","photo-review.json","media-apply.js"];
await rm("dist",{recursive:true,force:true});
await mkdir("dist",{recursive:true});
for(const name of names) await copyFile(name,"dist/"+name);
console.log("NEXUS: "+names.length+" arquivos de interface preparados.");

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
await writeFile("dist/media-hosted.js","window.NEXUS_HOSTED_MEDIA="+JSON.stringify(media)+";\n");
console.log("NEXUS: "+media.length+" imagens autorizadas incluídas.");
