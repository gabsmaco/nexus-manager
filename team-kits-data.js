/* NEXUS team kit colours: [shirt, trim, crest?]. Plain colour facts, written by hand from the clubs' public identity
   (no kit artwork, no logos, no sponsors). Approximate: correct any entry by editing this table; clubs not listed
   get a stable colour derived from the name, so two clubs never look the same by accident. */
window.NEXUS_KITS={
 'paiN Gaming':['#16161a','#ffffff','#d4202c'],'LOUD':['#0b0b0b','#2cff6b','#2cff6b'],'RED Canids':['#c8102e','#101010','#ffffff'],
 'Vivo Keyd Stars':['#5b2a86','#ffffff','#f4c20d'],'FURIA':['#111111','#ffffff','#ffffff'],'INTZ':['#1e6fd9','#ffffff','#ffffff'],
 'Flamengo Esports':['#c8102e','#111111','#ffffff'],
 'T1':['#e2012d','#111111','#ffffff'],'Gen.G':['#b08d2d','#111111','#ffffff'],'Hanwha Life Esports':['#f37321','#ffffff','#ffffff'],
 'DRX':['#2f6fe0','#ffffff','#ffffff'],'KT Rolster':['#e4002b','#ffffff','#ffffff'],'Nongshim RedForce':['#d52b1e','#111111','#ffffff'],
 'BNK FearX':['#ffd100','#111111','#111111'],'HANJIN BRION':['#0a8f4e','#ffffff','#ffffff'],'OKSavingsBank BRION':['#0a8f4e','#ffffff','#ffffff'],
 'JD Gaming':['#e60012','#ffffff','#ffffff'],'Bilibili Gaming':['#00a1d6','#ffffff','#ffffff'],'Top Esports':['#e60012','#111111','#ffffff'],
 'Weibo Gaming':['#e6162d','#ffffff','#ffffff'],
 'G2 Esports':['#111111','#ffffff','#e4002b'],'Fnatic':['#ff5900','#111111','#111111'],'Karmine Corp':['#1d6fe8','#ffffff','#ffffff'],
 'Team Vitality':['#ffd400','#111111','#111111'],'Team Heretics':['#f5c400','#111111','#111111'],'Natus Vincere':['#ffd400','#111111','#111111'],
 'Cloud9':['#009ddc','#ffffff','#ffffff'],'Team Liquid':['#0c2340','#ffffff','#7fb8ff'],'100 Thieves':['#e4002b','#111111','#ffffff'],
 'FlyQuest':['#00a651','#ffffff','#ffffff'],'Dignitas':['#f7c600','#111111','#111111'],'NRG':['#f68b1f','#111111','#111111'],
 'PSG Talon':['#0a2d6e','#ffffff','#e4002b']};
(function(){const K=window.NEXUS_KITS,strip=n=>String(n||'').toLowerCase().replace(/\b(academy|esports|gaming|club|team|e-sports)\b/g,'').replace(/[^a-z0-9]+/g,'');
 const idx=new Map(Object.keys(K).map(k=>[strip(k),K[k]]));
 // kitOf(teamName) -> {a,b,c}: shirt, trim, crest colour. Unlisted clubs: deterministic hue from the name.
 window.nexusKit=function(name){if(!name)return null;const k=K[name]||idx.get(strip(name));if(k)return{a:k[0],b:k[1],c:k[2]||k[1]};
  let x=2166136261;for(const ch of String(name))x=Math.imul(x^ch.charCodeAt(0),16777619)>>>0;const h=x%360;return{a:'hsl('+h+' 55% 30%)',b:'hsl('+h+' 30% 92%)',c:'hsl('+h+' 70% 62%)'}};
})();
