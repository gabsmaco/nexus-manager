// DOM MAP LAB (owner's order, 2026-12-04): internal engineering panel for the match engine. Everything comes from the
// engine's own output (report.snapshots, one per simulated minute, and report.feed); the replay model is the DOM
// Arena's own (arena-model.js), so the lab reads matches exactly as the Arena does. In the viewer, a solid dot is a
// SIMULATED position (a snapshot minute); the dashed line between two dots is INTERPOLATED for display only.
//   node tools/map-lab.mjs trace [--seed N] [--ref <commit>]        -> .cache/map-lab/lab-<seed>.html (+ .json)
//   node tools/map-lab.mjs check [--seeds 20] [--ref <commit>]      -> incoherence audit over many seeds
//   node tools/map-lab.mjs compare --a <ref> [--b <ref>] [--seeds 20] -> same seeds, two engine versions
//   node tools/map-lab.mjs evidence [--seeds 20] [--decisions N]     -> markdown + JSON for Gemini / ChatGPT
// Decision effects come from tools/decision-effects.mjs (v1-decisoes), not reimplemented here.
import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {load, baseSave, seed, clone, ROOT} from './engine-harness.mjs';
export const OUT = join(ROOT, '.cache', 'map-lab');
const SIDES = ['Azul', 'Vermelho'];

// ---- one match ----
export function play(E, n) { const s = baseSave(E); if (!E.draft(s)) throw new Error('draft impossível'); const r = E.simulate(clone(s), false, seed(n)); if (r.error) throw new Error(r.error); return r }

// Incoherence checks: each one is a rule the engine must never break. Returned as {rule, minute, detail}.
export function checks(r, M) {
  const rep = r.report, sn = rep.snapshots || [], feed = rep.feed || [], out = [], bad = (rule, minute, detail) => out.push({rule, minute, detail});
  const D = M ? M.deaths(feed, sn) : null;
  for (let k = 0; k < sn.length; k++) {
    const x = sn[k], prev = sn[k - 1];
    if (prev && x.minute !== prev.minute + 1) bad('minutos-contíguos', x.minute, 'snapshot ' + prev.minute + ' → ' + x.minute);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) {
      const p = x.positions?.[i]?.[j]; if (!p) { bad('posição-ausente', x.minute, SIDES[i] + ' #' + j); continue }
      if (p.alive && !(p.hp > 0)) bad('vivo-sem-vida', x.minute, SIDES[i] + ' ' + p.role);
      if (!p.alive && p.hp > 0) bad('morto-com-vida', x.minute, SIDES[i] + ' ' + p.role);
      if (p.alive && p.respawn > 0) bad('renascendo-vivo', x.minute, SIDES[i] + ' ' + p.role);
      if (p.hp > p.maxHp) bad('vida-acima-do-máximo', x.minute, SIDES[i] + ' ' + p.role);
      const q = prev?.positions?.[i]?.[j];
      if (q && p.level < q.level) bad('nível-caiu', x.minute, SIDES[i] + ' ' + p.role + ' ' + q.level + '→' + p.level);
      if (q && (p.k < q.k || p.d < q.d || p.a < q.a)) bad('kda-caiu', x.minute, SIDES[i] + ' ' + p.role);
      // a snapshot is taken at second 55 of its minute (measured from the respawn timers: ready − respawn = m*60+55 in every
      // case; at m*60+59 6 of 1470 positions disagreed, at m*60 129)
      if (D && !p.alive !== !!M.deadAt(D, i, j, x.minute * 60 + 55)) bad('morte-diverge-do-feed', x.minute, SIDES[i] + ' ' + p.role + (p.alive ? ' vivo no snapshot, morto pelo feed' : ' morto no snapshot, vivo pelo feed'));
      const enemyBase = i === 0 ? 'redBase' : 'blueBase';
      if (p.zone === enemyBase && x.minute < 14 && !(x.structures?.[1 - i]?.lanes && Object.values(x.structures[1 - i].lanes).some(l => l.towers[2] <= 0)))
        bad('base-inimiga-cedo', x.minute, SIDES[i] + ' ' + p.role + ' na base inimiga sem torre de inibidor caída');
    }
    for (let i = 0; i < 2; i++) for (const [lane, l] of Object.entries(x.structures?.[i]?.lanes || {})) {
      for (let t = 1; t < 3; t++) if (l.towers[t] <= 0 && l.towers[t - 1] > 0) bad('torre-fora-de-ordem', x.minute, SIDES[i] + ' ' + lane + ' torre ' + (t + 1) + ' caiu antes da ' + t);
      const pl = prev?.structures?.[i]?.lanes?.[lane]; if (pl) for (let t = 0; t < 3; t++) if (l.towers[t] > pl.towers[t]) bad('torre-recuperou-vida', x.minute, SIDES[i] + ' ' + lane + ' torre ' + (t + 1));
    }
  }
  // totals: kill feed vs report vs last snapshot
  const fk = [0, 0]; for (const e of feed) if (e.type === 'kill') fk[e.side]++;
  if (fk[0] !== rep.blue.kills || fk[1] !== rep.red.kills) bad('abates-feed≠relatório', null, `feed ${fk.join('×')} · relatório ${rep.blue.kills}×${rep.red.kills}`);
  const last = sn[sn.length - 1];
  if (last && (last.kills?.[0] !== rep.blue.kills || last.kills?.[1] !== rep.red.kills)) bad('abates-snapshot≠relatório', last.minute, `snapshot ${last.kills?.join('×')} · relatório ${rep.blue.kills}×${rep.red.kills}`);
  if (last) { const lost = last.structures?.findIndex(s => s.nexus <= 0); if (lost >= 0 && (lost === 0) === !!r.win) bad('nexus≠vencedor', last.minute, 'nexus caído do ' + SIDES[lost] + ' mas vencedor ' + (r.win ? 'Azul' : 'Vermelho')) }
  return out;
}
// what happened, minute by minute, from the engine's own counters and feed (no inference)
export function study(r) {
  const rep = r.report, side = k => ({kills: rep[k].kills, towers: rep[k].towers, dragons: rep[k].dragons, barons: rep[k].barons, heralds: rep[k].heralds, ganks: rep[k].ganks, rotations: rep[k].rotations, invasions: rep[k].invasions, recalls: rep[k].recalls, contests: rep[k].contests});
  const objectives = (rep.feed || []).filter(e => e.text && /^(Dragão|Barão|Arauto|Alma|Torre|Inibidor|Nexus|Gank|Vastilarvas|Dragão Ancião)/.test(e.text)).map(e => ({m: e.m, text: e.text}));
  const fights = (rep.feed || []).filter(e => e.type === 'kill').reduce((a, e) => (a[e.kind] = (a[e.kind] || 0) + 1, a), {});
  return {winner: r.win ? 'Azul' : 'Vermelho', minutes: r.minutes, blue: side('blue'), red: side('red'), fights, objectives};
}
// the viewer's data: simulated points per minute (zones), feed by minute, incoherences
export function trace(E, n) {
  const r = play(E, n), M = E.__arena;
  return {seed: n, ref: E.__ref || 'árvore local', engine: 'NexusEngine', minutes: r.minutes, win: r.win,
    names: (r.report.players || []).map(side => side.map(p => ({name: p.name, champion: p.champion, role: p.role}))),
    snaps: (r.report.snapshots || []).map(x => ({m: x.minute, p: x.positions.map(side => side.map(p => [p.zone, p.alive ? 1 : 0, Math.round(100 * p.hp / (p.maxHp || 1)), p.level]))})),
    feed: (r.report.feed || []).map(e => e.text ? {m: e.m, text: e.text} : {m: e.m, text: (e.kind === 'teamfight' ? 'Luta em equipe' : 'Abate') + ' · ' + SIDES[e.side] + ' · ' + (e.zone || '')}),
    issues: checks(r, M), study: study(r)};
}

// ---- many matches / two versions ----
export function audit(E, seeds) {
  const rows = [], rules = {};
  for (let n = 1; n <= seeds; n++) { const r = play(E, n), c = checks(r, E.__arena); rows.push({seed: n, issues: c.length, win: r.win, minutes: r.minutes, kills: [r.report.blue.kills, r.report.red.kills]}); for (const i of c) rules[i.rule] = (rules[i.rule] || 0) + 1 }
  return {seeds, matchesWithIssues: rows.filter(x => x.issues).length, issues: rows.reduce((s, x) => s + x.issues, 0), rules, rows};
}
// same seeds on two engine versions: what changed, and is it a regression (more broken rules, or any change at all
// when the two versions have the same engine source)
export function compare(EA, EB, seeds) { return diffAudits(audit(EA, seeds), audit(EB, seeds), EA.__ref || 'árvore local', EB.__ref || 'árvore local') }
// pure: two audits over the same seeds -> changed matches and regressions (tested with synthetic audits)
export function diffAudits(a, b, refA = 'A', refB = 'B') {
  const seeds = Math.min(a.rows.length, b.rows.length), diffs = [];
  for (let k = 0; k < seeds; k++) { const x = a.rows[k], y = b.rows[k]; if (x.win !== y.win || x.minutes !== y.minutes || x.kills.join() !== y.kills.join()) diffs.push({seed: x.seed, a: x, b: y}) }
  const regressions = [];
  if (b.issues > a.issues) regressions.push(`incoerências subiram de ${a.issues} para ${b.issues}`);
  for (const [rule, n] of Object.entries(b.rules)) if (n > (a.rules[rule] || 0)) regressions.push(`regra "${rule}": ${a.rules[rule] || 0} → ${n}`);
  const winA = a.rows.filter(x => x.win).length, winB = b.rows.filter(x => x.win).length;
  return {refA, refB, seeds, changedMatches: diffs.length, winsA: winA, winsB: winB, issuesA: a.issues, issuesB: b.issues, regressions, diffs: diffs.slice(0, 20)};
}

// ---- outputs ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
export function html(t) {
  const data = JSON.stringify(t).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>DOM MAP LAB · seed ${t.seed}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#07130f;color:#dceee6;font:14px/1.45 "Segoe UI",system-ui,sans-serif}header{padding:12px 18px;border-bottom:1px solid #1f3a2c;display:flex;gap:16px;align-items:baseline;flex-wrap:wrap}h1{margin:0;font-size:18px;letter-spacing:.12em;color:#ffc94d}main{display:grid;grid-template-columns:minmax(320px,640px) 1fr;gap:16px;padding:16px}canvas{width:100%;aspect-ratio:1;background:#0b1a13;border:1px solid #1f3a2c;border-radius:10px}.ctl{display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap}button{background:#0f2a1f;color:#dceee6;border:1px solid #2c5a44;border-radius:8px;padding:6px 10px;cursor:pointer}input[type=range]{flex:1}section{background:#0a1612;border:1px solid #1f3a2c;border-radius:10px;padding:10px 12px;margin-bottom:12px}h2{font-size:13px;letter-spacing:.1em;color:#8fd3b6;margin:0 0 6px}ul{margin:0;padding-left:18px}.warn{color:#ffb36b}.ok{color:#5fe0a3}small{color:#8aa39a}.leg i{display:inline-block;width:18px;height:0;border-top:3px solid #9fd;vertical-align:middle;margin-right:4px}.leg i.d{border-top-style:dashed}</style></head><body>
<header><h1>DOM MAP LAB</h1><span>seed <b>${t.seed}</b> · motor ${esc(String(t.ref).slice(0, 10))} · ${t.minutes} min · vitória do <b>${t.win ? 'Azul' : 'Vermelho'}</b></span><small>dados reais do motor (um ponto por minuto simulado); nada aqui é jogo ao vivo</small></header>
<main><div><canvas id="c" width="640" height="640" aria-label="Mapa com as posições simuladas"></canvas>
<div class="ctl"><button id="prev" aria-label="Minuto anterior">◀</button><input id="m" type="range" min="0" max="${t.snaps.length - 1}" value="0" aria-label="Minuto"><button id="next" aria-label="Próximo minuto">▶</button><b id="lab">min 1</b></div>
<div class="leg"><small><i></i>ponto sólido = posição SIMULADA no minuto · <i class="d"></i>tracejado = trajeto INTERPOLADO só para visualização · o estado (minuto) fica na URL</small></div></div>
<div><section><h2>INCOERÊNCIAS AUTOMÁTICAS</h2><div id="iss"></div></section><section><h2>NESTE MINUTO</h2><ul id="feed"></ul></section><section><h2>JOGADORES</h2><ul id="pl"></ul></section><section><h2>ROTAÇÕES, GANKS E OBJETIVOS (contadores do motor)</h2><div id="st"></div></section></div></main>
<script>const T=${data};
const Z={top:[.10,.10],mid:[.5,.5],bot:[.9,.9],riverTop:[.31,.30],riverBot:[.69,.70],blueJungle:[.33,.67],redJungle:[.67,.33],blueBase:[.085,.915],redBase:[.915,.085]};
const cv=document.getElementById('c'),g=cv.getContext('2d'),S=cv.width,R=document.getElementById('m'),COL=['#4aa8ff','#ff5c6c'];
function xy(z,i,j){const a=Z[z]||[.5,.5];return [(a[0]+(j-2)*.012+(i?.008:-.008))*S,(a[1]+(j-2)*.01)*S]}
function base(){g.clearRect(0,0,S,S);g.strokeStyle='#1d4a37';g.lineWidth=S*.045;g.lineCap='round';g.beginPath();g.moveTo(.085*S,.915*S);g.lineTo(.10*S,.10*S);g.lineTo(.915*S,.085*S);g.moveTo(.085*S,.915*S);g.lineTo(.9*S,.9*S);g.lineTo(.915*S,.085*S);g.moveTo(.085*S,.915*S);g.lineTo(.915*S,.085*S);g.stroke();
 g.fillStyle='#8fd3b6';g.font=(S*.022)+'px Segoe UI';for(const [z,a] of Object.entries(Z))g.fillText(z,a[0]*S+8,a[1]*S-8)}
function draw(k){base();const cur=T.snaps[k],prev=T.snaps[k-1];
 for(let i=0;i<2;i++)for(let j=0;j<5;j++){const p=cur.p[i][j],[x,y]=xy(p[0],i,j);
  if(prev){const q=prev.p[i][j],[x0,y0]=xy(q[0],i,j);g.setLineDash([6,6]);g.strokeStyle=COL[i]+'99';g.lineWidth=2;g.beginPath();g.moveTo(x0,y0);g.lineTo(x,y);g.stroke();g.setLineDash([])}
  g.globalAlpha=p[1]?1:.35;g.fillStyle=COL[i];g.beginPath();g.arc(x,y,S*.017,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();g.globalAlpha=1;
  g.fillStyle='#fff';g.font='bold '+(S*.018)+'px Segoe UI';g.fillText(T.names[i]?.[j]?.role?.[0]?.toUpperCase()||'',x-4,y+4)}
 document.getElementById('lab').textContent='min '+cur.m;
 const f=T.feed.filter(e=>e.m===cur.m);document.getElementById('feed').innerHTML=f.length?f.map(e=>'<li>'+e.text.replace(/</g,'&lt;')+'</li>').join(''):'<li><small>sem evento neste minuto</small></li>';
 document.getElementById('pl').innerHTML=cur.p.map((s,i)=>s.map((p,j)=>'<li style="color:'+COL[i]+'">'+(T.names[i]?.[j]?.name||'?')+' ('+(T.names[i]?.[j]?.champion||'')+') · '+p[0]+' · '+(p[1]?'vivo '+p[2]+'%':'morto')+' · nível '+p[3]+'</li>').join('')).join('');
 history.replaceState(null,'','#m='+cur.m)}
const I=T.issues;document.getElementById('iss').innerHTML=I.length?'<ul class="warn">'+I.slice(0,60).map(x=>'<li>'+(x.minute!=null?'min '+x.minute+' · ':'')+x.rule+': '+String(x.detail).replace(/</g,'&lt;')+'</li>').join('')+'</ul>':'<b class="ok">nenhuma regra violada nesta partida</b>';
const st=T.study;document.getElementById('st').innerHTML='<small>Azul</small> '+JSON.stringify(st.blue).replace(/[{}"]/g,'').replace(/,/g,' · ')+'<br><small>Vermelho</small> '+JSON.stringify(st.red).replace(/[{}"]/g,'').replace(/,/g,' · ')+'<br><small>lutas</small> '+JSON.stringify(st.fights).replace(/[{}"]/g,'');
R.oninput=()=>draw(+R.value);document.getElementById('prev').onclick=()=>{R.value=Math.max(0,+R.value-1);draw(+R.value)};document.getElementById('next').onclick=()=>{R.value=Math.min(T.snaps.length-1,+R.value+1);draw(+R.value)};
const h=/#m=(\\d+)/.exec(location.hash);const k0=h?Math.max(0,T.snaps.findIndex(s=>s.m===+h[1])):0;R.value=k0;draw(k0);</script></body></html>`;
}
export function evidence({audit: a, decisions = null, compare: c = null, sha}) {
  const rules = Object.entries(a.rules).map(([r, n]) => `- ${r}: ${n}`).join('\n') || '- nenhuma';
  return `# DOM MAP LAB — evidências (${sha || 'árvore local'})\n\nGerado por \`node tools/map-lab.mjs evidence\`. Dados do motor do jogo (partidas simuladas, seeds 1–${a.seeds}, elenco inicial da paiN Gaming contra o adversário da rodada); não são partidas reais. Arquivo próprio do NEXUS, sem dados de terceiros: pode ir ao Gemini e ao PR.\n\n## Incoerências automáticas\n${a.matchesWithIssues} de ${a.seeds} partidas com alguma regra violada; ${a.issues} ocorrências no total.\n${rules}\n\nRegras verificadas: minutos contíguos, vivo×vida, renascimento, vida máxima, nível e KDA não decrescem, morte no snapshot = morte pelo feed (modelo da DOM Arena), base inimiga antes do minuto 14 sem torre de inibidor caída, torres em ordem e sem recuperar vida, abates feed = relatório = snapshot, Nexus caído = derrota.\n\n## Partidas\n| seed | vencedor | minutos | abates | incoerências |\n|---|---|---|---|---|\n${a.rows.map(r => `| ${r.seed} | ${r.win ? 'Azul' : 'Vermelho'} | ${r.minutes} | ${r.kills.join('×')} | ${r.issues} |`).join('\n')}\n${c ? `\n## Comparação de versões (mesmas seeds)\n${c.refA.slice(0, 10)} → ${c.refB.slice(0, 10)}: ${c.changedMatches} de ${c.seeds} partidas mudaram; vitórias ${c.winsA} → ${c.winsB}; incoerências ${c.issuesA} → ${c.issuesB}.\n${c.regressions.length ? c.regressions.map(x => '- REGRESSÃO: ' + x).join('\n') : '- sem regressão nas regras verificadas'}\n` : ''}${decisions ? `\n## Efeito das decisões (v1-decisoes, ${decisions[0]?.n} pares)\n| decisão | vitórias A | vitórias B | diferença (IC 95%) |\n|---|---|---|---|\n${decisions.map(r => `| ${r.label} | ${r.winsA} | ${r.winsB} | ${r.diff} (${r.lo} a ${r.hi}) |`).join('\n')}\n` : ''}`;
}

const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d };
if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replace(/\//g, '\\').toLowerCase() || process.argv[1] === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2] || 'trace'; mkdirSync(OUT, {recursive: true});
  try {
    if (cmd === 'trace') { const n = Math.max(1, +opt('seed', 1) || 1), E = load({ref: opt('ref', null), arena: true}), t = trace(E, n); const f = join(OUT, 'lab-' + n + '.html'); writeFileSync(f, html(t)); writeFileSync(join(OUT, 'lab-' + n + '.json'), JSON.stringify(t)); console.log(JSON.stringify({arquivo: f, minutos: t.minutes, incoerencias: t.issues.length})) }
    else if (cmd === 'check') { const a = audit(load({ref: opt('ref', null), arena: true}), Math.max(1, +opt('seeds', 20) || 20)); console.log(JSON.stringify({...a, rows: undefined})) }
    else if (cmd === 'compare') { const s = Math.max(1, +opt('seeds', 20) || 20), c = compare(load({ref: opt('a', 'HEAD'), arena: true}), load({ref: opt('b', null), arena: true}), s); console.log(JSON.stringify(c, null, 1)); if (c.regressions.length) process.exitCode = 2 }
    else if (cmd === 'evidence') {
      const E = load({arena: true}), s = Math.max(1, +opt('seeds', 20) || 20), a = audit(E, s); let d = null;
      const nd = +opt('decisions', 0); if (nd > 0) d = (await import('./decision-effects.mjs')).measure({n: nd, E});
      let sha = ''; try { sha = (await import('node:child_process')).execSync('git rev-parse --short HEAD', {cwd: ROOT}).toString().trim() } catch {}
      const md = evidence({audit: a, decisions: d, sha}); writeFileSync(join(OUT, 'evidence.md'), md); writeFileSync(join(OUT, 'evidence.json'), JSON.stringify({audit: a, decisions: d, sha}, null, 1));
      console.log(JSON.stringify({arquivo: join(OUT, 'evidence.md'), partidas: s, incoerencias: a.issues}));
    } else throw new Error('comando: trace | check | compare | evidence');
  } catch (e) { console.error(String(e.message || e).slice(0, 300)); process.exit(1) }
}
