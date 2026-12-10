// Single bootstrap (CHATGPT-REVIEW 7384436069). index.html already holds the definitive DOM shell and <html data-boot>;
// while it is set, the base render() returns early, so the scripts loading one after another never paint an
// intermediate or legacy interface. This file loads last: it clears the flag and renders ONCE. A load or render failure
// is shown in the view with a reload action; the save is never written here.
(function(){
 const errs=[];addEventListener('error',e=>{if(e?.target?.tagName==='SCRIPT')errs.push(e.target.getAttribute('src'))},true);
 const fail=msg=>{const v=document.getElementById('view');if(v)v.innerHTML='<section class="panel dm-boot-error" role="alert"><div class="eyebrow">Falha ao iniciar</div><h3>Não foi possível abrir o jogo</h3><p>'+String(msg).replace(/[<>&]/g,'')+'</p><p class="muted">Seu save local não foi alterado.</p><p><a class="primary" href="">Recarregar</a></p></section>'};
 delete document.documentElement.dataset.boot;
 if(typeof render!=='function'){fail('Arquivos do jogo não carregaram'+(errs.length?': '+errs.join(', '):'.'));return}
 try{render();window.NEXUS_BOOTED=Date.now()}catch(e){fail('Erro ao montar a tela ('+String(e?.message||e).slice(0,120)+').')}
})();
