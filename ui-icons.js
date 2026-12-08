/* NEXUS icons (queue icones-svg; 7412856080, 7416469565): one original SVG set for the game screens, in the same grid as
   the menu glyphs (24×24, 1.7 stroke, round caps, currentColor). Simple geometry drawn for this project; no library, no
   third-party or competitor asset. A label makes the icon an image for screen readers; without one it is decorative.
   NexusIcons.svg(id, {label, cls, fill}) -> markup string; NexusIcons.ids -> every id (tested). */
(function(g){
 const P={
  // positions (Ultimate Nexus cards and slots)
  'role-top':'M5 20V9h2.6V6.5H11V9h2V6.5h3.4V9H19v11Zm4.5 0v-4.2a2.5 2.5 0 0 1 5 0V20M5 12.5h14',
  'role-jungle':'M12 3 6.5 11H9l-4 6h6v4h2v-4h6l-4-6h2.5Z',
  'role-mid':'M12 3l6.5 9L12 21l-6.5-9Zm-6.5 9h13M12 3v18M8.7 7.5 12 12l3.3-4.5',
  'role-adc':'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm0-3v4m0 12v4M2 12h4m12 0h4M12 10.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z',
  'role-sup':'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6Zm0 5v7m-3.5-3.5h7',
  // card rarities (filled)
  'rar-flash':'M13 2 5 14h6l-1 8 8-12h-6Z',
  'rar-elite':'M12 3l8 4.5v9L12 21l-8-4.5v-9Z',
  'rar-ouro':'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z',
  'rar-prata':'M12 4l7 8-7 8-7-8Z',
  'rar-bronze':'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z',
  // flow and messages
  'check':'M5 12.5l4.5 4.5L19 7',
  'swap':'M4 8h13l-3-3m6 11H7l3 3',
  'mail':'M4 6h16v12H4Zm0 0 8 7 8-7',
  'board':'M7 20h10M8 20l1-9h6l1 9M8 8V5h2v2h1V5h2v2h1V5h2v3Z',
  'staff':'M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.3l-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z',
  'coin':'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4v8m-3-6h4.5a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H15',
  'law':'M12 4v16M6 8h12M6 8l-3 6h6Zm12 0-3 6h6ZM8 20h8',
  'trophy':'M8 4h8v5a4 4 0 0 1-8 0Zm0 1H5v2a3 3 0 0 0 3 3m8-5h3v2a3 3 0 0 1-3 3m-4 3v4m-4 3h8',
  'sun':'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4',
  'moon':'M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5Z',
  'dusk':'M4 17h16M7 17a5 5 0 0 1 10 0M12 7v2M6 10l1.4 1.4M18 10l-1.4 1.4'};
 const FILLED=new Set(['rar-flash','rar-elite','rar-ouro','rar-prata','rar-bronze']);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function svg(id,{label='',cls='',fill}={}){const d=P[id];if(!d)return '';const f=fill??FILLED.has(id);
  const a=label?`role="img" aria-label="${esc(label)}"`:'aria-hidden="true" focusable="false"';
  return `<svg class="nx-ic${cls?' '+esc(cls):''}" viewBox="0 0 24 24" width="1em" height="1em" ${a} fill="${f?'currentColor':'none'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`}
 g.NexusIcons={svg,ids:Object.keys(P)};
})(typeof window==='undefined'?globalThis:window);
