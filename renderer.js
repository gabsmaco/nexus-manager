/* DOM Battle Engine 2.0 — renderer Canvas 2D LIGADO POR PADRÃO (código próprio).
   Ordem do titular 2026-12-06 17:40 -03: a versão de testes do Muse abre a batalha já na
   Arena 2, sem parâmetro. Reutilizável por Carreira e UT: recebe o MESMO contrato
   dom.battle.events v1 produzido pelo adaptador a partir do result autoritativo. O renderer
   nunca recalcula resultado, placar ou vencedor — só apresenta snapshots+eventos (stateAt
   puro). Rollback = ?battle2=0 na URL: a arena atual (dom-arena.js) volta a ser a única. */
(function (root) {
  'use strict';

  /* ---------- feature flag ---------- */
  function flagEnabled(search) {
    try {
      const q = typeof search === 'string' ? search : (root.location ? root.location.search : '');
      return new URLSearchParams(q).get('battle2') !== '0';
    } catch { return true; }
  }

  const LANES = { top: [[.11, .82], [.11, .11], [.82, .11]], mid: [[.17, .83], [.83, .17]], bot: [[.18, .89], [.89, .89], [.89, .18]] };
  const U = [.40, .27, .15]; /* posição das torres ao longo da rota (mesma convenção do protótipo) */
  const COL = ['#4aa3ff', '#ff5d6c'];
  const clamp01 = x => Math.max(0, Math.min(1, x));

  function lanePoint(lane, u) {
    const p = LANES[lane], seg = []; let L = 0;
    for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); seg.push(d); L += d; }
    let x = clamp01(u) * L;
    for (let i = 1; i < p.length; i++) {
      if (x <= seg[i - 1] || i === p.length - 1) {
        const f = seg[i - 1] ? Math.min(1, x / seg[i - 1]) : 0;
        return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f];
      }
      x -= seg[i - 1];
    }
    return p[p.length - 1];
  }

  function createRenderer(canvas, match, opts = {}) {
    const B = root.DomBattleEvents;
    if (!B) throw new Error('battle2: battle-events.js precisa carregar antes do renderer');
    const v = B.validate(match);
    if (!v.ok) throw new Error('battle2: contrato inválido: ' + v.errors.join('; '));
    const g = canvas.getContext('2d');
    const lite = opts.lite ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    let t = 0, playing = false, speed = opts.speed || 1, raf = 0, last = 0, dirty = true;
    let frames = 0, fpsAt = 0, terrainCache = null;

    function terrain(S) {
      if (terrainCache && terrainCache.width === S) return terrainCache;
      const c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d');
      const bg = x.createRadialGradient(S / 2, S / 2, S * .08, S / 2, S / 2, S * .75);
      bg.addColorStop(0, '#143a28'); bg.addColorStop(1, '#06140d');
      x.fillStyle = bg; x.fillRect(0, 0, S, S);
      x.strokeStyle = 'rgba(70,180,200,.30)'; x.lineWidth = S * .055; x.lineCap = 'round';
      x.beginPath(); x.moveTo(S * .06, S * .06); x.quadraticCurveTo(S * .48, S * .52, S * .94, S * .94); x.stroke();
      for (const p of Object.values(LANES)) {
        x.beginPath(); x.moveTo(p[0][0] * S, p[0][1] * S);
        for (const q of p.slice(1)) x.lineTo(q[0] * S, q[1] * S);
        x.strokeStyle = 'rgba(205,185,130,.34)'; x.lineWidth = S * .052; x.lineJoin = 'round'; x.stroke();
        x.strokeStyle = 'rgba(235,220,175,.12)'; x.lineWidth = S * .02; x.stroke();
      }
      if (!lite) {
        let n = 20261206; const rnd = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
        for (let k = 0; k < 260; k++) {
          x.fillStyle = `rgba(30,${80 + rnd() * 60 | 0},55,${.25 + rnd() * .3})`;
          x.beginPath(); x.arc(rnd() * S, rnd() * S, S * (.005 + rnd() * .01), 0, 7); x.fill();
        }
      }
      x.font = `800 ${Math.round(S * .022)}px system-ui`; x.textAlign = 'center';
      x.fillStyle = 'rgba(240,228,190,.9)';
      x.fillText('TOPO', .2 * S, .2 * S); x.fillText('MEIO', .42 * S, .68 * S); x.fillText('INFERIOR', .79 * S, .8 * S);
      x.fillStyle = 'rgba(196,160,255,.95)'; x.fillText('BARÃO', .31 * S, .245 * S);
      x.fillStyle = 'rgba(255,184,120,.95)'; x.fillText('DRAGÃO', .69 * S, .765 * S);
      terrainCache = c;
      return c;
    }

    function structures(S, st) {
      for (let side = 0; side < 2; side++) {
        for (const z of ['top', 'mid', 'bot']) {
          U.forEach((u, i) => {
            const p = lanePoint(z, side ? 1 - u : u), hp = st[side].lanes[z][i], alive = hp > 0;
            g.save(); g.translate(p[0] * S, p[1] * S);
            g.fillStyle = alive ? COL[side] : '#3a3f46';
            if (!lite && alive) { g.shadowColor = COL[side]; g.shadowBlur = 10; }
            g.beginPath(); g.moveTo(0, -S * .018); g.lineTo(S * .012, S * .009); g.lineTo(-S * .012, S * .009); g.closePath(); g.fill();
            g.restore();
            if (alive) {
              g.fillStyle = '#000a'; g.fillRect(p[0] * S - S * .014, p[1] * S - S * .03, S * .028, 4);
              g.fillStyle = COL[side]; g.fillRect(p[0] * S - S * .014, p[1] * S - S * .03, S * .028 * Math.min(1, hp / 1550), 4);
            }
          });
          const p = lanePoint(z, side ? 1 - .085 : .085), alive = st[side].inhibitors[z] > 0;
          g.strokeStyle = alive ? COL[side] : '#3a3f46'; g.lineWidth = 3;
          g.beginPath(); g.arc(p[0] * S, p[1] * S, S * .011, 0, 7); g.stroke();
          (st[side].nexusTowers || []).forEach((hp, k) => {
            if (hp <= 0) return;
            const b = side ? [.915, .085] : [.085, .915], off = (k ? .028 : -.028);
            g.fillStyle = COL[side]; g.fillRect((b[0] + off) * S - 4, (b[1] + off) * S - 4, 8, 8);
          });
        }
        const b = side ? [.915, .085] : [.085, .915];
        g.save(); g.translate(b[0] * S, b[1] * S); g.rotate(Math.PI / 4);
        g.fillStyle = st[side].nexus > 0 ? COL[side] : '#3a3f46';
        if (!lite && st[side].nexus > 0) { g.shadowColor = COL[side]; g.shadowBlur = 22; }
        g.fillRect(-S * .02, -S * .02, S * .04, S * .04); g.restore();
      }
    }

    function waves(S, w) {
      for (let side = 0; side < 2; side++) for (const z of ['top', 'mid', 'bot']) {
        const n = Math.min(lite ? 4 : 8, Math.ceil((w[side][z] || 0) / 4));
        for (let k = 0; k < n; k++) {
          const drift = lite ? 0 : ((t * .012 + k * .018) % .08);
          const p = lanePoint(z, .5 + (side ? .055 : -.055) + (side ? -drift : drift));
          g.fillStyle = COL[side]; g.globalAlpha = .75;
          g.beginPath(); g.arc(p[0] * S + (k % 4 - 1.5) * 5, p[1] * S + (k > 3 ? 5 : -3), 2.4, 0, 7); g.fill();
          g.globalAlpha = 1;
        }
      }
    }

    /* Efeitos: flores de apresentação sobre eventos REAIS do contrato. O anel de abate e o
       anel de objetivo são ilustrativos na forma, exatos na origem (o evento existe no feed). */
    function effects(S, state) {
      for (const e of match.events) {
        const age = t - e.t;
        if (age < 0 || age > 1.8) continue;
        const a = state.actors[e.actor], vtx = state.actors[e.target];
        g.save(); g.globalAlpha = Math.max(0, 1 - age / 1.8);
        if (e.type === 'actor.kill' && a && vtx) {
          g.strokeStyle = COL[a.side]; g.lineWidth = 3; g.lineCap = 'round';
          g.beginPath(); g.moveTo(a.x * S, a.y * S); g.lineTo(vtx.x * S, vtx.y * S); g.stroke();
          if (!lite) { g.shadowColor = COL[a.side]; g.shadowBlur = 14; }
          g.beginPath(); g.arc(vtx.x * S, vtx.y * S, S * (.018 + age * .035), 0, 7); g.stroke();
        }
        if (e.type === 'structure.fall') {
          const p = e.structure === 'nexus' ? (e.side ? [.915, .085] : [.085, .915])
            : lanePoint(e.lane || 'mid', e.side ? 1 - (U[e.index] ?? .085) : (U[e.index] ?? .085));
          g.strokeStyle = '#ffb347'; g.lineWidth = 3;
          g.beginPath(); g.arc(p[0] * S, p[1] * S, S * (.015 + age * .03), 0, 7); g.stroke();
        }
        if (e.type === 'objective.take') {
          const p = e.zone === 'riverTop' ? [.31, .30] : [.69, .70];
          g.strokeStyle = '#ff9a4a'; g.lineWidth = 4;
          g.beginPath(); g.arc(p[0] * S, p[1] * S, S * (.03 + age * .015), 0, 7); g.stroke();
        }
        g.restore();
      }
    }

    function token(S, a) {
      const R = S * .019, px = a.x * S, py = a.y * S, col = COL[a.side];
      g.save();
      if (a.dead) g.globalAlpha = .45;
      g.fillStyle = '#0008'; g.beginPath(); g.ellipse(px, py + R * 1.5, R * 1.15, R * .34, 0, 0, 7); g.fill();
      const grd = g.createLinearGradient(px, py - R * .2, px, py + R * .9);
      grd.addColorStop(0, col); grd.addColorStop(1, a.side ? '#5a1d27' : '#173a5c');
      g.fillStyle = grd; g.strokeStyle = '#0008';
      g.beginPath(); g.moveTo(px - R * .55, py - R * .15); g.lineTo(px + R * .55, py - R * .15);
      g.lineTo(px + R * .9, py + R * .9); g.lineTo(px - R * .9, py + R * .9); g.closePath(); g.fill(); g.stroke();
      const hy = py - R * 1.05;
      if (!lite) { g.shadowColor = col; g.shadowBlur = a.dead ? 0 : 10; }
      g.beginPath(); g.arc(px, hy, R * .86, 0, 7); g.fillStyle = col; g.fill(); g.shadowBlur = 0;
      g.beginPath(); g.arc(px, hy, R * .72, 0, 7); g.fillStyle = '#0d1b16'; g.fill();
      g.fillStyle = '#e9eef9'; g.font = `800 ${Math.round(R * .62)}px system-ui`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(a.role.slice(0, 2).toUpperCase(), px, hy + 1);
      g.restore();
      const w = R * 2.7, frac = Math.max(0, Math.min(1, a.hp / a.maxHp));
      g.fillStyle = '#000a'; g.fillRect(px - w / 2, hy - R * 1.05, w, 5);
      g.fillStyle = frac > .5 ? '#53e1c3' : frac > .25 ? '#f5c542' : '#ff5d6c';
      g.fillRect(px - w / 2, hy - R * 1.05, w * frac, 5);
      g.fillStyle = '#08130f'; g.beginPath(); g.arc(px + R, hy + R * .72, R * .46, 0, 7); g.fill();
      g.fillStyle = '#e9eef9'; g.font = `700 ${Math.round(R * .52)}px system-ui`; g.textAlign = 'center';
      g.fillText(a.level, px + R, hy + R * .74);
      if (a.dead && a.respawnIn > 0) { g.font = `800 ${Math.round(R * .85)}px system-ui`; g.fillText(a.respawnIn, px, py - R * .1); }
      g.fillStyle = 'rgba(233,238,249,.88)'; g.font = `600 ${Math.max(9, Math.round(S * .013))}px system-ui`;
      g.fillText(a.name, px, py + R * 1.55 + 11);
    }

    function draw() {
      const S = canvas.width;
      const state = B.stateAt(match, t);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S);
      g.drawImage(terrain(S), 0, 0);
      if (state.incomplete) {
        /* Fallback visual seguro: relatório incompleto não trava o RAF; mostra a mensagem. */
        g.fillStyle = 'rgba(6,20,13,.82)'; g.fillRect(0, S * .42, S, S * .16);
        g.fillStyle = '#f5c542'; g.font = `700 ${Math.max(12, Math.round(S * .02))}px system-ui`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(state.error || 'Relatório incompleto.', S / 2, S / 2);
        dirty = false;
        if (opts.onHud) opts.onHud(state);
        return;
      }
      structures(S, state.structures); waves(S, state.waves);
      for (const a of Object.values(state.actors)) token(S, a);
      effects(S, state);
      dirty = false;
      if (opts.onHud) opts.onHud(state);
    }

    function frame(now) {
      /* Saída por navegação real: se o canvas saiu do DOM (troca de tela sem passar pela
         arena), o RAF se encerra sozinho — nenhum loop órfão renderizando fora da tela.
         isConnected indefinido (stubs/testes) é tratado como conectado. */
      if (canvas && canvas.isConnected === false) { playing = false; raf = 0; return; }
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
      if (playing) {
        t = Math.min(match.duration, t + dt * speed);
        if (t >= match.duration) playing = false;
        dirty = true;
      }
      if (dirty) draw(); /* pausado e sem mudança => zero redraw */
      frames++;
      if (opts.onStats && now - fpsAt >= 1000) { opts.onStats({ fps: frames, t }); frames = 0; fpsAt = now; }
    }

    const api = {
      play() { if (t >= match.duration) t = 0; playing = true; dirty = true; },
      pause() { playing = false; },
      toggle() { playing ? api.pause() : api.play(); return playing; },
      seek(nt) { t = Math.max(0, Math.min(match.duration, Number(nt) || 0)); dirty = true; draw(); },
      setSpeed(s) { speed = Number(s) || 1; },
      get t() { return t; }, get playing() { return playing; }, get duration() { return match.duration; },
      destroy() { playing = false; cancelAnimationFrame(raf); raf = 0; }
    };
    draw();
    raf = requestAnimationFrame(frame);
    return api;
  }

  /* Ponto de entrada para as telas (Carreira/UT): só monta se a flag estiver ligada.
     Retorna null com a flag desligada — a tela mantém a arena atual, sem tocar em nada. */
  function mount(canvas, result, opts = {}) {
    if (!flagEnabled(opts.search)) return null;
    const A = root.DomBattleAdapter;
    if (!A) throw new Error('battle2: report-adapter.js precisa carregar antes do renderer');
    const match = A.adapt(result, { mode: opts.mode });
    return createRenderer(canvas, match, opts);
  }

  const api = { flagEnabled, lanePoint, createRenderer, mount };
  root.DomBattle2 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
