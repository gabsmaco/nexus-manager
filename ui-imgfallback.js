/* Image fallbacks without inline handlers (plan 095-F): <img data-err="rm"> removes a failed image, <img data-err="pf"> runs photoFail(img) (portrait fallback).
   It replaces the inline error attributes so a strict Content-Security-Policy (no 'unsafe-inline' for scripts) can be turned on later. Image errors do not bubble,
   so this listens in the capture phase on the document. */
(function(){
 'use strict';
 document.addEventListener('error',e=>{const i=e.target;if(!i||i.tagName!=='IMG'||!i.dataset)return;
  if(i.closest&&i.closest('.ut-photo[data-pid]'))return;// the Ultimate card swaps in its own shirt avatar (ui-ut.js)
  if(i.dataset.err==='rm')i.remove();else if(i.dataset.err==='pf'&&typeof window.photoFail==='function')window.photoFail(i)},true);
})();
