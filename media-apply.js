/* Attach only paths included in the validated static build manifest. */
(function(g){"use strict";const d=g.NEXUS_DATA;if(!d||d.mode!=="real")return;const paths=new Set(g.NEXUS_HOSTED_MEDIA||[]);
for(const p of d.players||[])if(paths.has(p.localPhotoPath))p.photo=p.localPhotoPath;
for(const t of d.teams||[])if(paths.has(t.localLogoPath))t.logo=t.localLogoPath;
})(window);