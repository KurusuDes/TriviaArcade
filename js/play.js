// El celular: solo muestra lo que manda la tele y envía respuestas.
import * as G from './game.js';
import { avatarHTML, esc, btnIcon } from './avatar.js';
import { joinPeer } from './net.js';
import { catalogo, piezaInfo, PEINADOS, COLORES_PELO } from './gf.js';

const $ = (s) => document.querySelector(s);
const app = $('#app');
const params = new URLSearchParams(location.search);
let code = (params.get('code') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let net = null;
let view = null;
let localTimer = null;

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};
const profKey = () => `trivia-arcade-${code}`;

// ---------- pantallas previas a la conexión ----------
function screenCode() {
  app.innerHTML = `<div class="ph-center">
    <h1 class="logo">Trivia<span>Arcade</span></h1>
    <label class="lbl" for="code">Código de la tele</label>
    <input id="code" class="code-in" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="ABCD" value="${code}">
    <button class="btn big" id="go">Entrar</button>
  </div>`;
  const inp = $('#code');
  inp.focus();
  const go = () => {
    const c = inp.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (c.length !== 4) { inp.classList.add('err'); return; }
    code = c;
    history.replaceState(null, '', `?code=${code}`);
    start();
  };
  $('#go').onclick = go;
  inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
}

async function screenProfile() {
  screenStatus('Cargando héroes…');
  const cat = await catalogo();
  let names = G.randomNames(3);
  const draft = { name: names[0], ini: '', clase: 'guerrero', sexo: 'b', peinado: 'C', color: COLORES_PELO[2] };
  const heroOf = () => ({ team: -1, look: G.cleanLook(draft, draft.clase), levels: {} });
  const paint = () => {
    app.innerHTML = `<div class="ph-scroll">
      <h2 class="ph-title">Crea tu héroe</h2>
      <div class="hero-prev">${avatarHTML(heroOf(), 150)}</div>
      <p class="lbl">Tu clase</p>
      <div class="clases">${Object.entries(G.CLASES).map(([id, c]) => `
        <button class="clase ${id === draft.clase ? 'on' : ''}" data-c="${id}">
          <span class="ci">${c.icon}</span><b>${c.name}</b><small>${G.STAT_INFO[c.stat]}</small>
        </button>`).join('')}</div>
      <div class="look-row">
        <div class="seg">${[['b', 'Chico'], ['g', 'Chica']].map(([v, t]) => `<button class="${draft.sexo === v ? 'on' : ''}" data-sexo="${v}">${t}</button>`).join('')}</div>
        <div class="seg">${PEINADOS.map((v, i) => `<button class="${draft.peinado === v ? 'on' : ''}" data-pein="${v}">Peinado ${i + 1}</button>`).join('')}</div>
      </div>
      <div class="swatches">${COLORES_PELO.map((c) => `<button class="sw ${draft.color === c ? 'on' : ''}" data-col="${c}" style="background:${cat.colores[c]}" aria-label="Color de pelo"></button>`).join('')}</div>
      <p class="lbl">Tu nombre de héroe</p>
      <div class="chips">${names.map((n) => `<button class="chip ${n === draft.name ? 'on' : ''}" data-n="${esc(n)}">${esc(n)}</button>`).join('')}
        <button class="chip reroll" id="reroll">🎲 Otros</button></div>
      <label class="lbl" for="ini">Tus iniciales (para que el profe sepa quién eres)</label>
      <input id="ini" class="ini-in" maxlength="3" placeholder="JN" value="${esc(draft.ini)}" autocapitalize="characters">
      <button class="btn big" id="enter">¡Entrar a la partida!</button>
    </div>`;
    const set = (k, v) => () => { draft.ini = $('#ini').value; draft[k] = v; paint(); };
    app.querySelectorAll('.chip[data-n]').forEach((b) => (b.onclick = set('name', b.dataset.n)));
    app.querySelectorAll('[data-c]').forEach((b) => (b.onclick = set('clase', b.dataset.c)));
    app.querySelectorAll('[data-sexo]').forEach((b) => (b.onclick = set('sexo', b.dataset.sexo)));
    app.querySelectorAll('[data-pein]').forEach((b) => (b.onclick = set('peinado', b.dataset.pein)));
    app.querySelectorAll('[data-col]').forEach((b) => (b.onclick = set('color', +b.dataset.col)));
    $('#reroll').onclick = () => { draft.ini = $('#ini').value; names = G.randomNames(3); draft.name = names[0]; paint(); };
    $('#enter').onclick = () => {
      const prof = {
        pid: `p-${Math.random().toString(36).slice(2, 10)}`, name: draft.name, ini: G.cleanInitials($('#ini').value), clase: draft.clase,
        look: { sexo: draft.sexo, peinado: draft.peinado, color: draft.color },
      };
      store.set(profKey(), prof);
      connect(prof);
    };
  };
  paint();
}

function screenStatus(msg) {
  app.innerHTML = `<div class="ph-center"><div class="spinner"></div><p class="lbl">${esc(msg)}</p></div>`;
}

// ---------- conexión ----------
function start() {
  const prof = store.get(profKey());
  if (prof) connect(prof); else screenProfile();
}

function connect(prof) {
  screenStatus('Conectando con la tele…');
  net?.close();
  net = joinPeer(code, {
    onStatus: (s) => {
      const pill = $('#conn');
      pill.className = `conn ${s}`;
      pill.textContent = { ok: '● conectado', conectando: '● conectando', reconectando: '● reconectando', 'sin-tele': '● no encuentro la tele', error: '● sin red' }[s] || s;
      if (s === 'ok') net.send({ t: 'join', ...prof });
      if (s === 'sin-tele' && !view) screenStatus(`No encuentro la tele con el código ${code}. ¿Está abierta?`);
    },
    onData: (m) => { if (m?.t === 'view') { view = m.v; render(); } },
  });
}

// ---------- render ----------
function header(me) {
  const t = G.TEAMS[me.team];
  return `<header class="ph-head" style="--c:${t.color}">
    ${avatarHTML(me, 44)}
    <div class="who"><b>${esc(me.name)}</b><small>${t.name}</small></div>
    <div class="pts">${me.score}<small>pts</small></div>
  </header>`;
}

function statsLine(me) {
  const s = me.stats;
  const st = (ic, n, lbl) => `<span><b>${ic} ${n}</b><small>${lbl}</small></span>`;
  return `<div class="stats">${st('❤️', s.vida, 'vida')}${st('⚔️', s.ataque, 'ataque')}${st('💨', s.rapidez, 'rapidez')}${st('🍀', me.comodines, 'comodín')}</div>`;
}

function hp(cur, max, label) {
  return `<div class="php"><small>${label}</small><div class="hp sm"><i style="width:${(cur / max) * 100}%"></i></div><b>${cur}/${max}</b></div>`;
}

function render() {
  clearInterval(localTimer);
  const v = view;
  const me = v.me;
  let body = '';
  if (v.screen === 'lobby') {
    body = `<div class="ph-center"><div class="hero-prev">${avatarHTML(me, 130, 'bounce')}</div>
      <h2 class="ph-title">¡Estás dentro!</h2><p class="muted">Equipo ${G.TEAMS[me.team].name}. Mira la tele: el juego empieza pronto.</p>${statsLine(me)}</div>`;
  } else if (v.screen === 'wait') {
    body = `<div class="ph-center"><div class="hero-prev">${avatarHTML(me, 120)}</div>
      <h2 class="ph-title">${esc(v.title)}</h2><p class="muted">${esc(v.msg || '')}</p>${statsLine(me)}</div>`;
  } else if (v.screen === 'answer') {
    body = answerScreen(v);
  } else if (v.screen === 'result') {
    body = resultScreen(v);
  } else if (v.screen === 'final') {
    body = `<div class="ph-center"><div class="hero-prev">${avatarHTML(me, 140, 'bounce')}</div>
      <h2 class="ph-title">${v.pos <= Math.ceil(v.of / 2) ? `Quedaste ${v.pos}º de ${v.of}` : '¡Terminaste la aventura!'}</h2>
      <p class="ph-sub">Acertaste ${v.correct} ${v.correct === 1 ? 'pregunta' : 'preguntas'}</p>
      <p class="muted">Tu equipo ${G.TEAMS[me.team].name} quedó ${v.teamPos}º · ${me.score} puntos</p>
      ${v.awards.map((a) => `<div class="award"><span class="ai">${a.icon}</span><div><b>${a.title}</b><small>${a.desc}</small></div></div>`).join('')}
      ${statsLine(me)}<p class="muted">¡Gracias por jugar!</p></div>`;
  }
  app.innerHTML = header(me) + `<main class="ph-main">${body}</main>`;
  bind(v);
}

function answerScreen(v) {
  const extra = v.duel ? `<div class="duelbox">${hp(v.duel.myHp, v.duel.myMax, 'Tú')}<span class="vs">VS</span>${hp(v.duel.rivalHp, v.duel.rivalMax, esc(v.duel.rival))}</div>`
    : v.boss ? `<div class="duelbox">${hp(v.boss.hp, v.boss.max, '👾 Jefe')}</div>`
    : v.tally ? `<p class="muted">Tu equipo: ${v.tally.voted}/${v.tally.total} votaron</p>` : '';
  const answered = v.answered !== null;
  const top = `<div class="qtop"><span class="tag">${esc(v.label)}${v.n ? ` · ${v.n}/${v.of}` : ''}</span>${v.dif ? `<span class="tag dif dif${v.dif}">${'★'.repeat(v.dif)}<i class="off">${'★'.repeat(3 - v.dif)}</i></span>` : ''}</div>${extra}
    <p class="ph-q">${esc(v.q)}</p>`;
  if (v.kind === 'poll') {
    return `${top}<div class="pvote ${answered ? 'done' : ''}">${G.TEMAS.map((t, i) => `
      <button class="pv pb ${v.answered === i ? 'chosen' : ''}" data-i="${i}" ${answered ? 'disabled' : ''}><span class="pi">${t.icon}</span><b>${t.name}</b></button>`).join('')}</div>
      <div class="pclock"><span id="tsec"></span></div>
      ${answered ? '<p class="waitmsg">¡Votaste! Mira la tele…</p>' : ''}`;
  }
  return `${top}
    <div class="pcross ${answered ? 'done' : ''}">${v.options.map((o, i) => {
      const off = v.disabled.includes(i);
      const tal = v.tally && v.tally.counts[i] ? `<em class="tally">👥 ${v.tally.counts[i]}</em>` : '';
      return `<button class="pb d${i} at-${G.DIR_POS[i]} ${off ? 'off' : ''} ${v.answered === i ? 'chosen' : ''}" data-i="${i}" ${off || answered ? 'disabled' : ''}>
        ${btnIcon(i)}<span class="otext">${esc(o)}</span>${tal}</button>`;
    }).join('')}<div class="pclock at-c"><span id="tsec"></span></div></div>
    ${answered ? `<p class="waitmsg">${v.kind === 'team' ? 'Votaste. Puedes ver cómo vota tu equipo.' : '¡Respondiste! Mira la tele…'}</p>` : ''}
    ${v.canComodin ? `<button class="btn ghost" id="cmd">🍀 Usar comodín 50/50 (${v.me.comodines})</button>` : ''}`;
}

function resultScreen(v) {
  const icon = v.kind === 'opinion' ? (v.ok ? '🎉' : v.chosen === null ? '⌛' : '🗳️') : v.ok === true ? '✅' : v.ok === false ? '❌' : '⌛';
  if (v.kind === 'poll') {
    return `<div class="ph-center"><div class="res-icon pop">${v.chosen !== null ? G.TEMAS[v.chosen].icon : '⌛'}</div>
      <h2 class="ph-title">${v.chosen !== null ? 'Votaste' : 'No votaste'}</h2><p class="muted">${esc(v.note)}</p>
      <div class="hero-prev">${avatarHTML(v.me, 110, 'bounce')}</div></div>`;
  }
  const title = v.kind === 'opinion' ? (v.ok ? '¡Como la mayoría!' : v.chosen === null ? 'No votaste' : 'Tu voto fue minoría')
    : v.ok === true ? '¡Correcto!' : v.ok === false ? 'Incorrecto' : 'Se acabó el tiempo';
  const right = v.okIndex !== null ? `<p class="answer-line d${v.okIndex}">Respuesta ${btnIcon(v.okIndex)} <b>${esc(v.options[v.okIndex])}</b></p>` : '';
  let pickUI = '';
  if (v.offer) {
    pickUI = `<h3 class="ph-sub">¡Elige una pieza!</h3><div class="offer">${v.offer.map((o, i) => `
      <button class="piece" data-p="${i}">${pieceIcon(o, v.me)}<b>${G.SLOTS[o.slot].label}</b><small>${G.STAT_INFO[G.SLOTS[o.slot].stat]}</small></button>`).join('')}</div>`;
  } else if (v.picked) {
    pickUI = `<p class="picked pop">Equipaste: ${G.SLOTS[v.picked.slot].label} · ${G.STAT_INFO[G.SLOTS[v.picked.slot].stat]}</p>`;
  }
  const duel = v.duel ? `<div class="duelbox">${hp(v.duel.myHp, v.duel.myMax, 'Tú')}<span class="vs">VS</span>${hp(v.duel.rivalHp, v.duel.rivalMax, esc(v.duel.rival))}</div>` : '';
  const boss = v.boss ? `<div class="duelbox">${hp(v.boss.hp, v.boss.max, v.boss.defeated ? '💀 Jefe' : '👾 Jefe')}</div>` : '';
  return `<div class="ph-center res ${v.ok ? 'good' : 'bad'}">
    <div class="res-icon pop">${icon}</div>
    <h2 class="ph-title">${title}</h2>
    ${v.pts ? `<p class="gain pop">+${v.pts}</p>` : ''}
    ${v.note ? `<p class="muted">${esc(v.note)}</p>` : ''}
    ${v.kind === 'opinion' ? '' : right}${v.dato ? `<p class="dato"><b>¿Sabías que…?</b> ${esc(v.dato)}</p>` : ''}${duel}${boss}${pickUI}
    ${!v.offer ? `<div class="hero-prev">${avatarHTML(v.me, 96, v.picked ? 'bounce' : '')}</div>${statsLine(v.me)}` : ''}
  </div>`;
}

// ícono y nombre reales de la pieza de Grand Fantasia (se completan al cargar el catálogo)
function pieceIcon(o, me) {
  if (o.slot === 'amuleto') return `<span class="pe">${G.SLOTS.amuleto.icon}</span><em class="pn">Amuleto de la suerte</em>`;
  const id = `pi-${o.slot}-${o.tier}`;
  piezaInfo(me.look.linea, o.slot, o.tier).then((info) => {
    document.querySelectorAll(`.${id}`).forEach((el) => { el.innerHTML = info ? `<img src="${info.icono}" alt=""><em class="pn">${esc(info.nombre)}</em>` : ''; });
  });
  return `<span class="pe ${id}"></span>`;
}

function bind(v) {
  app.querySelectorAll('.pb[data-i]').forEach((b) => (b.onclick = () => {
    const i = +b.dataset.i;
    net.send({ t: 'answer', step: v.step, choice: i });
    navigator.vibrate?.(30);
    app.querySelectorAll('.pb').forEach((x) => (x.disabled = true));
    b.classList.add('chosen');
  }));
  const cmd = $('#cmd');
  if (cmd) cmd.onclick = () => { cmd.disabled = true; net.send({ t: 'comodin' }); };
  app.querySelectorAll('.piece').forEach((b) => (b.onclick = () => {
    net.send({ t: 'pick', i: +b.dataset.p });
    app.querySelectorAll('.piece').forEach((x) => (x.disabled = true));
    b.classList.add('chosen');
  }));
  const tb = $('#tsec');
  if (tb && v.screen === 'answer') {
    const end = performance.now() + v.remaining;
    const ring = tb.parentElement;
    const paint = () => {
      const left = Math.max(0, end - performance.now());
      tb.textContent = Math.ceil(left / 1000);
      ring.style.setProperty('--p', `${(left / v.total) * 100}%`);
    };
    paint();
    localTimer = setInterval(paint, 100);
  }
}

// ---------- arranque ----------
if (code.length === 4) start(); else screenCode();
