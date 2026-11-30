import {mkdir,copyFile,rm} from "node:fs/promises";
const names=["index.html","style.css","premium.css","data.js","leaguepedia-data.js","leaguepedia-adapter.js","engine.js","app.js","premium.js"];
await rm("dist",{recursive:true,force:true});
await mkdir("dist",{recursive:true});
for(const name of names) await copyFile(name,"dist/"+name);
console.log("NEXUS: "+names.length+" arquivos de interface preparados.");
