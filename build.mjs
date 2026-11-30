import {mkdir,copyFile,rm} from "node:fs/promises";
const names=["index.html","style.css","premium.css","data.js","leaguepedia-data.js","leaguepedia-adapter.js","engine.js","app.js","premium.js","real-base.js","real-players-0.js","real-players-1.js","real-players-2.js","real-players-3.js","real-players-4.js","real-players-5.js","real-players-6.js","data-switch.js","DATA-CREDITS.md","photo-local.js","photo-review.json"];
await rm("dist",{recursive:true,force:true});
await mkdir("dist",{recursive:true});
for(const name of names) await copyFile(name,"dist/"+name);
console.log("NEXUS: "+names.length+" arquivos de interface preparados.");
