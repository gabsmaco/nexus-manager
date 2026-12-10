'use strict';
/* Tutorial passo a passo (02-MSG-083/084/085, base: protótipo do chat Claude, melhorado aqui).
   - Um passo por vez, frases curtas, "Pular" sempre visível (botão ou Esc). Retoma de onde parou.
   - Cobre o jogo todo: carreira, mensagens, elenco e treino, mercado e propostas, comissão, partida (draft, picks e bans),
     avançar o tempo, temporada e playoffs, Ultimate Nexus, salas online e configurações.
   - Mini-tutorial do Ultimate Nexus na primeira vez que a aba abre (pacote -> squad -> copa), também pulável.
   - Botão "?" em cada tela: reabre a dica DAQUELA tela, sem refazer tudo.
   - Cada termo difícil (nota geral, Fearless, moedas...) é explicado só na primeira vez em que aparece.
   - Progresso SÓ neste aparelho (localStorage). Nada vai para a conta nem para o servidor (as regras do Firestore não aceitam campo novo).
   - Alvo ausente na tela: o passo é pulado sem travar. Sem cronômetro, sem som, respeita prefers-reduced-motion.
   - ?tutorial=off desliga; ?tutorial=1 reinicia e força. Em navegador automatizado (navigator.webdriver: testes, Live Demo) o tutorial NÃO abre sozinho, para não bloquear cliques; ?tutorial=1 o liga naquela aba. Sem recompensa de economia na v1: o gancho é window.nexusTutorial.onStep. */
(function(){
  const KEY='dom-tutorial-v2',Q=new URLSearchParams(location.search).get('tutorial');
  if(Q==='off')return;
  const nv=id=>'#nav .nav[data-id="'+id+'"]';
  // Termos explicados uma vez só (chave -> frase simples).
  const TERM={
    ovr:['Nota geral','é a força do jogador, de 40 a 99. Quanto maior, melhor.'],
    fearless:['Fearless','numa série, o campeão que já foi usado numa partida não pode ser escolhido de novo nas seguintes.'],
    moedas:['Moedas','é o dinheiro do Ultimate Nexus. Você usa moedas para abrir pacotes.'],
    pickban:['Pick e ban','"pick" é escolher um campeão para o seu time; "ban" é impedir que o outro time use um campeão.'],
    janela:['Janela de transferências','é o período em que clubes podem contratar e vender jogadores.'],
    playoffs:['Playoffs','são os jogos finais da temporada, que decidem quem é campeão.'],
    chem:['Entrosamento','é o quanto os 5 jogadores combinam entre si. Ajuda um pouco nas partidas.']
  };
  // Roteiro principal. t = alvo no menu; lb = nome curto do botão; terms = termos novos neste passo.
  const MAIN=[
    {id:'hi',title:'Bem-vindo ao DOM!',text:'Vou mostrar o jogo em passos curtos, um de cada vez. Sem pressa, sem tempo contado. Você pode pular quando quiser.',go:'Vamos lá'},
    {id:'home',t:nv('home'),title:'Central',text:'Seu resumo do dia: próximo jogo, caixa e avisos. Tudo começa aqui.'},
    {id:'inbox',t:nv('inbox'),title:'Mensagens',text:'Sua caixa de entrada. Propostas, avisos e notícias chegam aqui. Leia e responda quando puder.'},
    {id:'roster',t:nv('roster'),title:'Elenco e treino',text:'Seus titulares e reservas. Em cada jogador você vê a forma e pode treinar: treinar usa 1 dia e melhora aos poucos.',terms:['ovr']},
    {id:'market',t:nv('market'),title:'Mercado e propostas',text:'Contrate, venda e negocie. Você faz propostas e recebe respostas na caixa de mensagens.',terms:['janela']},
    {id:'crew',t:nv('crew'),title:'Comissão técnica',text:'Treinador e analistas do clube. Uma boa equipe ajuda o time a evoluir mais rápido.'},
    {id:'pickban',t:nv('pickban'),title:'Partida: draft',lb:'Partida',text:'Antes de cada jogo você escolhe e bane campeões. A sua estratégia faz diferença.',terms:['pickban','fearless']},
    {id:'staff',t:nv('staff'),title:'Avançar o tempo',lb:'Delegar e avançar',text:'Aqui você passa os dias ou deixa a comissão decidir por você. Treino nunca é obrigatório.'},
    {id:'league',t:nv('league'),title:'Temporada e playoffs',lb:'Temporada',text:'Tabela, rodadas e a fase final da sua liga. Veja onde o seu time está.',terms:['playoffs']},
    {id:'cards',t:nv('cards'),title:'Ultimate Nexus',text:'Um modo à parte: abra pacotes de cartas, monte seu time e jogue a copa contra o computador. Funciona sem internet.',terms:['moedas']},
    {id:'rooms',t:nv('rooms'),title:'Salas online',lb:'Salas',text:'Crie ou entre numa sala para jogar contra outra pessoa de verdade.'},
    {id:'settings',t:nv('settings'),title:'Configurações',text:'Salvar, cópias de segurança e rever este tutorial quando quiser. O botão ? em cada tela também ajuda.'},
    {id:'end',title:'Pronto, treinador!',text:'Você já sabe o caminho. Em qualquer tela, o botão ? mostra a dica daquela tela. Bom jogo!',go:'Começar a jogar',last:true}
  ];
  // Mini-tutorial do Ultimate Nexus (primeira vez que a aba abre).
  const UT=[
    {id:'ut0',title:'Ultimate Nexus',text:'Aqui você monta um time de cartas e joga a copa. Três passos rápidos: pacote, squad e copa.',go:'Mostrar'},
    {id:'ut1',t:['.ut-v4 [data-a="pack"]','.ut-tabs [data-id="lobby"]'],title:'1. Abra um pacote',text:'Cada pacote traz 5 cartas de jogadores reais. Pacotes custam moedas; no começo você ganha o suficiente.',terms:['moedas','ovr'],noclick:true},
    {id:'ut2',t:['.ut-tabs [data-id="squad"]'],title:'2. Monte o squad',text:'Escolha 1 jogador por posição: top, selva, meio, atirador e suporte. "Escalar os melhores" faz isso por você.',terms:['chem'],click:true},
    {id:'ut3',t:['.ut-tabs [data-id="lobby"]'],title:'3. Jogue a copa',text:'Com o squad completo, jogue a copa contra o computador. Dá para assistir na DOM Arena ou ver só o resultado.',click:true},
    {id:'ut4',title:'Tudo certo!',text:'Pronto: pacote, squad e copa. O botão ? desta tela repete estas dicas.',go:'Jogar',last:true}
  ];
  // Dicas por tela (botão "?").
  const TIPS={
    home:['Central','Seu resumo do dia. Veja o próximo jogo e os avisos, e use o botão de jogar no topo para seguir.'],
    inbox:['Mensagens','Propostas e notícias chegam aqui. Cada mensagem diz o que você pode fazer.'],
    roster:['Elenco e treino','Veja a forma de cada jogador. Treinar usa 1 dia e melhora aos poucos. Troque titulares e reservas quando quiser.','ovr'],
    market:['Mercado','Procure um jogador, veja o preço e faça uma proposta. A resposta chega nas Mensagens. Só dá para contratar com a janela aberta.','janela'],
    crew:['Comissão técnica','Contrate treinador e analistas. Eles ajudam no treino e na leitura das partidas.'],
    pickban:['Partida','Escolha e bane campeões e depois jogue. Em série Fearless, campeão repetido fica indisponível.','pickban'],
    staff:['Avançar o tempo','Passe os dias aqui. Você pode deixar a comissão decidir, mas treino nunca é obrigatório.'],
    league:['Temporada','Tabela e rodadas da liga. Os melhores seguem para a fase final.','playoffs'],
    cards:['Ultimate Nexus','Abra pacotes, monte o squad e jogue a copa contra o computador. Moedas compram pacotes.','moedas'],
    rooms:['Salas online','Crie uma sala e passe o código para um amigo entrar. A partida roda pelas mesmas regras do jogo.'],
    settings:['Configurações','Salvar, cópia de segurança e este tutorial. Mudanças aqui valem só neste aparelho.'],
    complex:['Complexo do clube','Melhore as instalações do clube. Cada melhoria tem custo e efeito explicados na tela.'],
    sponsors:['Patrocínios','Patrocínio e evolução da carreira. Os valores aqui são simulados.'],
    challenges:['Desafio semanal','Um cenário novo por semana. Repita quando quiser para melhorar o resultado.'],
    arena:['DOM Arena','Veja a partida no mapa. Dá para pausar, mudar a velocidade e rever os melhores momentos.']
  };
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}};
  const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
  let S=Q==='1'?null:load();if(!S||typeof S!=='object')S={};
  S.main=S.main&&typeof S.main==='object'?S.main:null;S.ut=S.ut&&typeof S.ut==='object'?S.ut:null;S.seen=Array.isArray(S.seen)?S.seen.filter(x=>typeof x==='string'):[];
  let root=null,card=null,hole=null,blk=[],cur=-1,steps=MAIN,which='main',chip=null,qbtn=null,tip=null;
  const hooks=[],AUTO=(()=>{try{if(Q==='1')sessionStorage.setItem('dom-tutorial-auto','1');return !navigator.webdriver||sessionStorage.getItem('dom-tutorial-auto')==='1'}catch(e){return !navigator.webdriver}})();
  const q=s=>document.querySelector(s);
  const pick=t=>{const a=Array.isArray(t)?t:[t];for(const s of a){const el=q(s);if(el)return el}return null};
  const ready=()=>!document.documentElement.dataset.boot&&q('#nav .nav[data-id="home"]')&&!q('[data-a="ncgo"]')&&!q('#view .nc')&&!q('#lgTitle');// not over the login gate: the tutorial starts after the player has signed in
  const vis=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width>2&&r.height>2?r:null};
  const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const page=()=>{const a=q('#nav .nav.active')||q('#nav .nav[aria-current="page"]');return a?a.dataset.id:null};
  const total=()=>steps.length-1;
  // termos novos deste passo (só os que ainda não foram explicados)
  const newTerms=ks=>(ks||[]).filter(k=>TERM[k]&&!S.seen.includes(k));
  const mark=ks=>{let c=false;for(const k of ks)if(!S.seen.includes(k)){S.seen.push(k);c=true}if(c)store()};

  function clear(){if(root){root.remove();root=null;card=hole=null;blk=[]}cur=-1}
  function chipOff(){if(chip){chip.remove();chip=null}}
  function chipOn(){
    chipOff();const st=S[which];if(!ready()||!st)return;
    chip=document.createElement('div');chip.className='tut-chip';
    chip.innerHTML='<button data-tut="resume" data-w="'+which+'">▶ Continuar tutorial · '+Math.min((st.i||0)+1,total())+' de '+total()+'</button><button data-tut="dismiss" aria-label="Fechar o aviso do tutorial">×</button>';
    document.body.appendChild(chip);
  }
  function finish(){clear();S[which]={s:'done',i:steps.length-1};store();chipOff();qOn()}
  function skip(){const i=cur<0?0:cur;clear();S[which]={s:'skipped',i};store();chipOn();qOn()}

  function place(){
    if(!root||cur<0)return;
    const s=steps[cur];
    if(s.t&&!place.busy){const el=pick(s.t);if(el){const z=el.getBoundingClientRect();
      if(z.width>2&&(z.top<0||z.bottom>innerHeight||z.left<0||z.right>innerWidth)){place.busy=1;try{el.scrollIntoView({block:'center',inline:'center'})}catch(e){}setTimeout(()=>{place.busy=0;place()},60);return}}}
    const r=s.t?vis(pick(s.t)):null;
    blk.forEach(b=>b.remove());blk=[];
    const full=root.querySelector('.tut-full');if(full)full.remove();
    if(hole){hole.remove();hole=null}
    if(!r){
      const f=document.createElement('div');f.className='tut-full';root.insertBefore(f,card);
      card.style.left=card.style.top=card.style.right=card.style.bottom='';card.classList.add('tut-mid');return;
    }
    card.classList.remove('tut-mid');
    // ui-fit.js aplica CSS zoom na página: posições fixas são multiplicadas por ele, então tudo é dividido por z
    const z=parseFloat(getComputedStyle(document.documentElement).zoom)||1;
    const pad=6,x=r.left/z-pad,y=r.top/z-pad,w=r.width/z+2*pad,h=r.height/z+2*pad,W=innerWidth/z,H=innerHeight/z;
    hole=document.createElement('div');hole.className='tut-hole';
    Object.assign(hole.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    root.insertBefore(hole,card);
    [[0,0,W,y],[0,y+h,W,H-(y+h)],[0,y,x,h],[x+w,y,W-(x+w),h]].forEach(([l,t,bw,bh])=>{
      const b=document.createElement('div');b.className='tut-b';
      Object.assign(b.style,{left:l+'px',top:t+'px',width:Math.max(bw,0)+'px',height:Math.max(bh,0)+'px'});
      root.insertBefore(b,card);blk.push(b)});
    if(innerWidth>720){
      const cw=card.offsetWidth||340,ch=card.offsetHeight||200;
      let cx=x+w+16,cy=Math.max(12,Math.min(y,H-ch-12));
      if(y<140){cx=Math.max(12,Math.min(x,W-cw-12));cy=y+h+14}// alvo no menu do topo: o cartão fica ABAIXO, sem cobrir os vizinhos
      else if(cx+cw>W-12)cx=Math.max(12,x-cw-16);
      if(y>=140&&(cx+cw>W-12||cx<12)){cx=Math.max(12,Math.min(x,W-cw-12));cy=y+h+16>H-ch-12?Math.max(12,y-ch-16):y+h+16}
      card.style.left=cx+'px';card.style.top=cy+'px';card.style.right=card.style.bottom='';
    }
  }
  const termsHtml=ks=>ks.length?'<div class="tut-terms">'+ks.map(k=>'<p><b>'+esc(TERM[k][0])+':</b> '+esc(TERM[k][1])+'</p>').join('')+'</div>':'';

  function show(i,w){
    if(w){which=w;steps=w==='ut'?UT:MAIN}
    while(i<steps.length&&steps[i].t&&!pick(steps[i].t))i++;
    if(i>=steps.length){finish();return}
    chipOff();tipOff();cur=i;S[which]={s:'run',i};store();
    const s=steps[i],nt=newTerms(s.terms);mark(nt);
    hooks.forEach(f=>{try{f(which+':'+s.id,i)}catch(e){}});
    if(!root){root=document.createElement('div');root.className='tut';document.body.appendChild(root)}
    else{[...root.children].forEach(c=>c.remove())}
    card=document.createElement('div');card.className='tut-card';
    card.setAttribute('role','dialog');card.setAttribute('aria-labelledby','tut-t');card.setAttribute('aria-describedby','tut-x');
    const n=Math.min(i+1,total()),pct=s.last?100:Math.round(n/total()*100);
    card.innerHTML='<div class="tut-bar" aria-hidden="true"><i style="width:'+pct+'%"></i></div>'
      +'<div class="tut-meta"><span>'+(s.last?'Tudo certo':'Passo '+n+' de '+total())+'</span></div>'
      +'<h3 id="tut-t">'+esc(s.title)+'</h3><p id="tut-x" aria-live="polite">'+esc(s.text)+'</p>'+termsHtml(nt)
      +(s.t&&!s.noclick?'<p class="tut-hint">Toque em <b>'+esc(s.lb||s.title)+'</b> ou use o botão abaixo.</p>':'')
      +'<div class="tut-act">'+(s.last?'<span></span>':'<button class="tut-skip" data-tut="skip">Pular tutorial</button>')
      +'<button class="primary" data-tut="next">'+esc(s.go||(s.t&&!s.noclick?'Abrir para mim':'Próximo'))+'</button></div>';
    root.appendChild(card);place();
    // a tela ainda pode estar assentando (menu rolando, conteúdo animando): reposiciona o destaque no primeiro segundo
    [120,300,600,1000].forEach(ms=>setTimeout(()=>{if(cur===i)place()},ms));
    const nb=card.querySelector('[data-tut="next"]');if(nb)nb.focus({preventScroll:true});
  }

  function next(){
    if(cur<0)return;const s=steps[cur];
    if(s.last){finish();return}
    const from=cur;
    if(s.t&&!s.noclick){const el=pick(s.t);if(el)el.click();else if(typeof window.go==='function')window.go(s.id)}
    advance(from);
  }
  /* avança uma vez só: o clique que o próprio "Abrir para mim" faz também seria visto como "tocou no destaque" */
  function advance(from){setTimeout(()=>{if(cur===from)show(from+1)},160)}

  /* botão ? e dica da tela atual */
  function tipOff(){if(tip){tip.remove();tip=null}}
  function qOff(){if(qbtn){qbtn.remove();qbtn=null}}
  function qOn(){
    if(!ready()||cur>=0){qOff();return}
    const p=page();if(!p||!TIPS[p]){qOff();return}
    if(!qbtn){qbtn=document.createElement('button');qbtn.className='tut-q';qbtn.setAttribute('data-tut','tip');document.body.appendChild(qbtn)}
    qbtn.setAttribute('aria-label','Ajuda desta tela: '+TIPS[p][0]);qbtn.title='Ajuda desta tela';qbtn.textContent='?';
  }
  function tipOn(){
    const p=page();if(!p||!TIPS[p])return;tipOff();
    const [title,text,term]=TIPS[p],nt=newTerms(term?[term]:[]);mark(nt);
    tip=document.createElement('div');tip.className='tut-card tut-tip';tip.setAttribute('role','dialog');tip.setAttribute('aria-label','Ajuda: '+title);
    tip.innerHTML='<h3>'+esc(title)+'</h3><p>'+esc(text)+'</p>'+termsHtml(term&&TERM[term]?[term]:[])
      +'<div class="tut-act"><button class="tut-skip" data-tut="tipx">Fechar</button><button data-tut="again">Rever tutorial completo</button></div>';
    document.body.appendChild(tip);const b=tip.querySelector('[data-tut="tipx"]');if(b)b.focus({preventScroll:true});
  }

  document.addEventListener('click',e=>{
    const t=e.target.closest&&e.target.closest('[data-tut]');
    if(t){const a=t.dataset.tut;
      if(a==='next')next();else if(a==='skip')skip();
      else if(a==='resume'){const w=t.dataset.w==='ut'?'ut':'main',st=S[w];show(st&&st.s!=='done'?st.i||0:0,w)}
      else if(a==='dismiss'){const st=S[which]||{};S[which]={s:'dismissed',i:st.i||0};store();chipOff()}
      else if(a==='again'){tipOff();S.main=null;store();show(0,'main')}
      else if(a==='tip'){tip?tipOff():tipOn()}
      else if(a==='tipx')tipOff();
      return}
    if(tip&&!e.target.closest('.tut-tip'))tipOff();
    if(cur>=0&&steps[cur].t){const el=pick(steps[cur].t);if(el&&e.target.closest&&e.target.closest(steps[cur].t.constructor===Array?steps[cur].t.join(','):steps[cur].t)===el&&!steps[cur].noclick)advance(cur)}
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){if(cur>=0){e.preventDefault();skip()}else if(tip){e.preventDefault();tipOff()}return}
    if(cur<0)return;
    if(e.key==='Enter'&&card&&!card.contains(document.activeElement)){e.preventDefault();next()}
  });
  addEventListener('resize',()=>place());
  addEventListener('scroll',()=>place(),true);

  /* painel "Rever tutorial" nas Configurações */
  function panel(){
    const v=q('#view');if(!v||!q('#newteam')||!q('#sandbox')||q('#tut-panel'))return;
    const s=document.createElement('section');s.className='panel';s.id='tut-panel';
    s.innerHTML='<h3>Tutorial</h3><p class="muted">Rever o passo a passo do jogo, um passo de cada vez. O botão ? em cada tela também ajuda.</p><button data-tut="again">Rever tutorial</button>';
    v.appendChild(s);
  }

  let decided=false,lastPage=null;
  function onView(){
    panel();qOn();
    const p=page();
    if(p===lastPage)return;lastPage=p;tipOff();
    // primeira vez no Ultimate Nexus: oferece o mini-tutorial (se o principal não está rodando)
    if(AUTO&&p==='cards'&&cur<0&&!S.ut)setTimeout(()=>{if(page()==='cards'&&cur<0&&!S.ut&&ready())show(0,'ut')},600);
  }
  // observers watch the screen even while the game is not 'ready' (Settings has a 'Nova carreira' section, which counts as not ready)
  let watched=false;
  function watch(){
    if(watched)return;const v=q('#view');if(!v)return;watched=true;
    new MutationObserver(onView).observe(v,{childList:true,subtree:true});
    const nvEl=q('#nav');if(nvEl)new MutationObserver(()=>{if(cur>=0)place();qOn()}).observe(nvEl,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-current']});
    onView();
  }
  function boot(){
    watch();
    if(!ready())return false;
    if(!decided){
      decided=true;
      const m=S.main;
      if((!m||m.s==='new')&&AUTO)setTimeout(()=>{if(ready()&&cur<0)show(0,'main')},700);
      else if(m&&(m.s==='skipped'||m.s==='run'))chipOn();
    }
    return true;
  }
  const iv=setInterval(()=>{if(boot())clearInterval(iv)},500);
  window.nexusTutorial={start:()=>show(0,'main'),startUt:()=>show(0,'ut'),skip,state:()=>JSON.parse(JSON.stringify(S)),onStep:f=>{if(typeof f==='function')hooks.push(f)}};
})();
