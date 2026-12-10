// "Tudo o que o DOM vai ter": one-image overview of the BETA features with honest status labels.
//   NEXUS_BROWSER=<edge> node tools/feature-poster.mjs [--out <png>] [--frames <dir from tools/teaser.mjs --frames>]
// Status comes from the project's own records (ROADMAP / queue): DISPONÍVEL = playable in the current build,
// EM DESENVOLVIMENTO = partly built or in the lab, PLANEJADO = approved roadmap item. Nothing is promised as done.
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import {existsSync} from 'node:fs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d};
const out=resolve(arg('--out',join(homedir(),'Desktop','DOM_RECURSOS_BETA.png'))),frames=arg('--frames',null);
const ON='DISPONÍVEL',DEV='EM DESENVOLVIMENTO',PLAN='PLANEJADO';
const groups=[
 ['Carreira',[['Carreira com clubes e elencos reais','base Leaguepedia, 1.655 jogadores',ON],['Central do clube','agenda, classificação, destaques',ON],['Complexo do clube','mapa da estrutura e atalhos',ON],['Caixa de entrada','mensagens com consequência no jogo',ON],['Temporada e playoffs','tabela, calendário, MD3/MD5',ON],['Simulação longa','semana até vários anos',DEV]]],
 ['Gestão',[['Mercado em fases','sondagem, clube, atleta, registro',ON],['Comissão técnica real','treinadores e analistas reais',ON],['Patrocínios','propostas e contratos simulados',ON],['Peneiras e Academy','talentos fictícios rotulados',ON],['Treino e delegação','estilo manager, nunca obrigatório',ON],['Investidores e SAF','propostas ficcionais rotuladas',PLAN]]],
 ['Partida',[['Draft de transmissão','picks e bans alternados, Fearless',ON],['DOM Arena','partida visual fiel ao motor',ON],['Replay e linha do tempo','momentos decisivos clicáveis',ON],['Notas e MVP','avaliação pós-jogo',ON],['Roleswap','familiaridade por posição',PLAN]]],
 ['Comunidade',[['Ultimate Team','cartas originais, sem loot box paga',DEV],['Salas multiplayer','servidor autoritativo em laboratório',DEV],['NEXUS Shield','anti-cheat no servidor',DEV],['Seleções','competições de seleções',PLAN],['NEXUS Social e login','perfis e amigos',PLAN],['DOM Edition Desktop','app para Windows',PLAN]]]];
const img=async n=>{if(!frames)return null;const f=join(frames,n);return existsSync(f)?'data:image/jpeg;base64,'+(await readFile(f)).toString('base64'):null};
const thumbs=(await Promise.all([['home.jpg','Central'],['draft2.jpg','Draft'],['arena-60.jpg','DOM Arena'],['cards.jpg','Ultimate Team']].map(async([f,l])=>[await img(f)||await img('arena-45.jpg'),l]))).filter(x=>x[0]);
const chip=s=>`<i class="${s===ON?'on':s===DEV?'dev':'plan'}">${s}</i>`;
const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1920px;height:1080px;overflow:hidden;font-family:"Segoe UI",sans-serif;color:#eafff9;background:radial-gradient(1200px 700px at 30% 0%,#123d33,#030a08 70%)}
header{display:flex;align-items:center;gap:26px;padding:40px 64px 18px}header svg{width:84px;height:96px}
h1{font:900 54px/1 "Segoe UI";letter-spacing:.04em}h1 b{color:#ffc94d}header p{color:#9fd8cc;font-size:22px;margin-top:6px}
.legend{margin-left:auto;display:flex;gap:12px}
.th{display:flex;gap:18px;padding:6px 64px 18px}.th figure{flex:1;position:relative;height:150px;border-radius:10px;overflow:hidden;border:1px solid #2f6b5d}.th img{width:100%;height:100%;object-fit:cover;object-position:top}.th figcaption{position:absolute;left:0;bottom:0;padding:4px 12px;background:#000b;font-weight:800;letter-spacing:.08em;font-size:15px;text-transform:uppercase}
main{display:grid;grid-template-columns:repeat(4,1fr);gap:22px;padding:0 64px}
section{background:linear-gradient(180deg,#0d2a23e6,#06130fe6);border:1px solid #24584b;border-top:4px solid #ffc94d;border-radius:12px;padding:18px 20px}
h2{font:900 26px "Segoe UI";letter-spacing:.12em;text-transform:uppercase;color:#ffc94d;margin-bottom:10px}
li{list-style:none;padding:9px 0;border-bottom:1px solid #1d4239}li:last-child{border:0}li b{display:block;font-size:19px}li span{color:#9fc9bf;font-size:15px}
i{font-style:normal;font-size:12px;font-weight:800;letter-spacing:.08em;padding:3px 8px;border-radius:4px;float:right;margin-top:2px}
i.on{background:#1fbf9a;color:#02140f}i.dev{background:#ffc94d;color:#1b1100}i.plan{border:1px solid #6fa89b;color:#bfe}
footer{position:absolute;left:64px;right:64px;bottom:22px;display:flex;justify-content:space-between;color:#8fb8ae;font-size:15px}
</style></head><body>
<header><svg viewBox="-110 -170 220 310"><path d="M-60 -120 -66 -170 -32 -142 0 -184 32 -142 66 -170 60 -120Z" fill="#ffc94d"/><path d="M0-120 100-82 92 40Q70 100 0 135-70 100-92 40L-100-82Z" fill="#0d3a30" stroke="#ffc94d" stroke-width="9"/><text x="0" y="40" fill="#ffc94d" font-size="120" font-weight="900" text-anchor="middle" font-family="Segoe UI">D</text></svg>
<div><h1>DOM <b>ESPORTS MANAGER</b></h1><p>Tudo o que o jogo vai ter: o que já roda no BETA, o que está em construção e o que vem depois.</p></div>
<div class="legend">${chip(ON)}${chip(DEV)}${chip(PLAN)}</div></header>
${thumbs.length?`<div class="th">${thumbs.map(([s,l])=>`<figure><img src="${s}"><figcaption>${l}</figcaption></figure>`).join('')}</div>`:''}
<main>${groups.map(([t,items])=>`<section><h2>${t}</h2><ul>${items.map(([a,b,s])=>`<li>${chip(s)}<b>${a}</b><span>${b}</span></li>`).join('')}</ul></section>`).join('')}</main>
<footer><span>Versão em desenvolvimento · notas, potencial, finanças e reputação são simulados · dedicado ao DOM</span><span>Avaliação privada · não distribuir</span></footer>
</body></html>`;
const {chromium}=await import(pathToFileURL(join(root,'live-demo','node_modules','playwright-core','index.mjs')).href);
const b=await chromium.launch({executablePath:process.env.NEXUS_BROWSER,headless:true});
try{const p=await b.newPage({viewport:{width:1920,height:1080}});await p.setContent(html);await p.waitForTimeout(300);await p.screenshot({path:out});console.log(out)}finally{await b.close()}
