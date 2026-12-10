/* Attach only paths included in the validated static build manifest. */
(function(g){"use strict";const d=g.NEXUS_DATA;if(!d||d.mode!=="real")return;const paths=new Set(g.NEXUS_HOSTED_MEDIA||[]);
for(const p of d.players||[])if(paths.has(p.localPhotoPath))p.photo=p.localPhotoPath;
// Teams the source lists without a crest path use the file named after them, when the build has it.
const slug=n=>String(n||"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[øØ]/g,"o").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const claimed=new Set((d.teams||[]).map(t=>t.localLogoPath).filter(Boolean));
for(const t of d.teams||[]){let p=t.localLogoPath;if(!p){const c="logos/"+slug(t.name)+".webp";if(!claimed.has(c))p=c}if(p&&paths.has(p))t.logo=p}
})(window);