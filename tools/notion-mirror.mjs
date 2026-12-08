// DOM Monitor -> Notion mirror (owner's final decision 7440028996: Notion is the only follow-up interface; no Tailscale).
// Reads the local panel state (http://127.0.0.1:47620/api/state, loopback only) and renders the private Notion page
// "DOM Monitor — Espelho ao vivo" in plain Portuguese. Pure render + sanitizer are exported and tested; this file never
// holds or prints a credential. Usage:
//   node tools/notion-mirror.mjs            -> prints the page body (Notion-flavoured Markdown) to stdout
//   node tools/notion-mirror.mjs --json     -> prints {at, hash, body} (hash: skip the write when nothing changed)
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

// never leaves the PC: private addresses, tailnet names, e-mail addresses, tokens, Windows user paths, long hex strings
export function sanitize(s){return String(s??'')
 .replace(/[\w.-]+\.ts\.net(:\d+)?/gi,'[endereço privado]')
 .replace(/\b(?:100|10|127|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2,3}(?::\d+)?\b/g,'[endereço privado]')
 .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g,'[e-mail]')
 .replace(/\b(?:gh[pousr]_|github_pat_|secret_|ntn_)[\w-]{10,}/g,'[segredo]')
 .replace(/\b[0-9a-f]{40,}\b/gi,'[hash]')
 .replace(/[A-Za-z]:[\\/]Users[\\/][^\s"'<>]+/g,'[caminho local]')
 .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' ')}

const esc=s=>sanitize(s).replace(/([*_`~<>\[\]|])/g,'\\$1');
// Absolute date and time (Brasília): a relative one freezes on the page and lies once the PC stops.
const when=iso=>{const t=Date.parse(iso);if(!Number.isFinite(t))return 'N/D';const d=new Date(t-3*3600e3).toISOString();return `${d.slice(8,10)}/${d.slice(5,7)} às ${d.slice(11,16)}`};

// state = /api/state of the panel; now = ms. Returns the page body (no title; the page keeps its title).
export function render(state,now=Date.now()){
 const x=state||{},at=Date.parse(x.now)||now,lag=Math.max(0,Math.round((now-at)/1000));
 const stale=lag>300,owner=(x.owner||[]),open=owner.filter(o=>!o.answer),done=owner.filter(o=>o.answer);
 const I=x.intel||{},building=(I.explain?.building||[]),inc=(x.incidents?.atuais||[]);
 const L=[];
 L.push('<callout icon="🕒" color="gray_bg">',
  `**Espelho do DOM Monitor**, gerado pelo processo local do projeto. Leitura do painel: ${when(new Date(at).toISOString())} (horário de Brasília).${stale?' **Estado desatualizado:** a última leitura passou de 5 minutos.':''} A página é regravada pelo menos a cada 10 minutos: se esse horário tiver mais de 20 minutos, o computador ou o espelho está parado e o restante mostra um estado antigo.`,
  '</callout>','');
 L.push('## Precisa de você?','');
 if(!open.length)L.push('Você não precisa fazer nada agora.','');
 for(const o of open){L.push(`- **${esc(o.ask)}**`);if(o.recomendacao)L.push(`\t- Recomendação: ${esc(o.recomendacao)}`);
  for(const op of o.opcoes||[])L.push(`\t- Opção: ${esc(op)}`);if(o.impacto)L.push(`\t- Se não responder: ${esc(o.impacto)}`)}
 if(open.length)L.push('');
 if(done.length){L.push('Já respondidas por você:');for(const o of done)L.push(`- ${esc(o.ask)} → **${esc(o.answer.option||o.answer)}**`);L.push('')}
 L.push('## Acontecendo agora','',`- Estado: **${esc(x.status?.label||'N/D')}**${x.status?.why?' — '+esc(x.status.why):''}`);
 if(x.task)L.push(`- Tarefa: ${esc(x.task)}`);if(x.next)L.push(`- Próximo passo: ${esc(x.next)}`);L.push('');
 if(x.versions){const v=x.versions;L.push('## Versões','',`- Produção (pública): ${esc(v.producao||'N/D')}`,`- Demo privada instalada: ${v.demo?esc(v.demo.sha)+' ('+esc(v.demo.date||'')+')':'N/D'}`,`- Desenvolvimento (HEAD): ${esc(v.head||'N/D')}${v.demo&&v.head&&v.demo.sha!==v.head?' (ainda não promovido à demo)':''}`,'')}
 L.push('## Rumo ao BETA','');
 if(x.progress)L.push(`- **${x.progress.done} de ${x.progress.total}** tarefas de prioridade 1–2 concluídas (${Math.round(100*x.progress.done/Math.max(1,x.progress.total))}%; contagem de tarefas, não de esforço${x.progress.superseded?`; ${x.progress.superseded} substituída(s) por decisão do titular ficam fora da conta`:''}).`);
 for(const b of building.slice(0,8))L.push(`- ${esc(b.faz)}${b.melhora?' Melhora: '+esc(b.melhora):''}`);
 L.push('');
 L.push('## Agentes','');
 for(const a of (x.agents||[]).slice(0,6))L.push(`- **${esc(a.name)}** (${esc(a.role||'')}): ${esc(a.title||'sem registro recente')} · ${when(a.at)}`);
 if(!(x.agents||[]).length)L.push('- N/D');L.push('');
 L.push('## Incidentes e alertas','');
 if(!inc.length)L.push('- Nenhum incidente aberto.');for(const i of inc.slice(0,10))L.push(`- ${esc(i.erro)} (${esc(i.estado)})`);L.push('');
 L.push('## Histórico','');
 const commits=(x.recentCommits||[]).slice(0,8);
 if(!commits.length)L.push('- N/D');for(const c of commits)L.push(`- \`${esc(String(c.sha||c.hash||'').slice(0,7))}\` ${esc(c.subject||c.msg||c.title||'')}`);
 L.push('','---','','**Excluído de propósito:** credenciais, chaves, cookies, endereços privados, dados pessoais, conversas privadas e logs brutos. Pedidos ao Claude continuam pelo PR #1 do GitHub.');
 return L.join('\n');
}
export const bodyHash=body=>createHash('sha256').update(body.replace(/Leitura do painel: [^.]*\./,''))/* the read time alone is not a change */.digest('hex').slice(0,16);

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const r=await fetch('http://127.0.0.1:47620/api/state').catch(()=>null);
 if(!r||!r.ok){console.error('painel local indisponível');process.exit(3)}
 const st=await r.json();try{st.recentCommits=execFileSync('git',['log','--format=%h%x09%s','-8'],{cwd:fileURLToPath(new URL('..',import.meta.url)),encoding:'utf8'}).trim().split(/\r?\n/).map(l=>{const [sha,...m]=l.split(/\t/);return {sha,subject:m.join(' ')}})}catch{}
 const body=render(st);
 if(process.argv.includes('--json'))console.log(JSON.stringify({at:new Date().toISOString(),hash:bodyHash(body),body}));else console.log(body);
}
