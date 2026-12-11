// La tele: es el anfitrión, guarda todo el estado y manda a cada celular lo que debe mostrar.
/* global qrcode */
import * as G from './game.js';
import { BANCO, OPINION, ANIME, OPINION_ANIME, DESARROLLO, OPINION_DEV, IMAGENES } from './preguntas.js';

const BANCOS = { juegos: BANCO, anime: ANIME, desarrollo: DESARROLLO };
const OPINIONES = { juegos: OPINION, anime: OPINION_ANIME, desarrollo: OPINION_DEV };
const NOMBRE_GRUPO = { juegos: 'videojuegos', anime: 'anime', desarrollo: 'desarrollo' };
import { avatarHTML, enemyHTML, esc, btnIcon } from './avatar.js';
import { catalogo, COLORES_PELO } from './gf.js';
import { hostPeer } from './net.js';
import { sfx, toggleMute, isMuted } from './sound.js';

const params = new URLSearchParams(location.search);
const NBOTS = Math.min(40, parseInt(params.get('bots') || '0', 10) || 0);
const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const QKINDS = ['poll', 'trivia', 'team', 'opinion', 'arena', 'boss'];
const isQ = (k) => QKINDS.includes(k);
const KIND_LABEL = { poll: 'Encuesta', trivia: 'Trivia relámpago', team: 'Votación de equipo', opinion: 'Opinión de la sala', arena: 'Duelo', boss: 'Jefe final' };

const S = {
  code: (params.get('code') || G.makeCode()).toUpperCase(),
  players: new Map(),
  conns: new Map(),
  program: [],
  step: -1,
  phase: 'lobby',
  cur: null,
  answers: new Map(),
  askStart: 0,
  deadline: 0,
  ticker: null,
  lastSec: 0,
  offers: new Map(),
  picked: new Map(),
  lastGain: new Map(),
  half: new Map(),
  teamRes: [],
  opRes: null,
  duels: [],
  boss: null,
  draftGift: new Set(),
  final: null,
  poll: null,
  mix: { juegos: 1 / 3, anime: 1 / 3, desarrollo: 1 / 3 },
  level: 1,
  levelLog: [],
  pools: null,
  imgOk: new Set(),
};

const list = () => [...S.players.values()];
const active = () => list().filter((p) => p.connected || p.bot);
const joinURL = () => new URL(`play.html?code=${S.code}`, location.href).href;

// ---------- programa de la sesión ----------
function prepQ(src) {
  const idx = G.shuffle(src.o.map((_, i) => i));
  // la imagen es solo adorno del juego/anime de la pregunta; si no cargó, la pregunta va sin imagen
  const img = src.img && S.imgOk.has(src.img) ? `siluetas/${src.img}.webp` : null;
  return { ...src, o: idx.map((i) => src.o[i]), ok: src.ok === undefined || src.ok === null ? null : idx.indexOf(src.ok), img, sil: !!img };
}

const N_PREGUNTAS = 27; // 8 trivia + 4 equipo + 9 arena + 6 jefe
const pollQ = () => ({ q: '¿De qué quieren la trivia?', o: G.TEMAS.map((t) => `${t.icon} ${t.name}`), ok: null });
function mixText(mix = S.mix) {
  const c = G.mixCounts(N_PREGUNTAS, mix);
  const parts = G.GRUPOS.filter((g) => c[g]).map((g) => `${c[g]} de ${NOMBRE_GRUPO[g]}`);
  if (parts.length === 1) return `Todas las preguntas serán de ${NOMBRE_GRUPO[G.GRUPOS.find((g) => c[g])]}`;
  return `Saldrán ${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}`;
}

function buildProgram(mix) {
  // la pregunta de cada casilla se elige recién al llegar a ella, con el nivel de dificultad de ese momento
  S.pools = Object.fromEntries(G.GRUPOS.map((g) => [g, G.shuffle(BANCOS[g])]));
  const temas = G.planTemas(N_PREGUNTAS, mix);
  let t = 0;
  const take = () => temas[t++ % temas.length];
  // opiniones: del grupo más votado y del segundo (si hay)
  const top = G.GRUPOS.filter((g) => mix[g] > 0).sort((x, y) => mix[y] - mix[x]);
  const opTop = G.shuffle(OPINIONES[top[0]]);
  const op = top[1] ? [opTop[0], G.shuffle(OPINIONES[top[1]])[0]] : opTop;
  const P = [];
  P.push({ k: 'title', act: 1, title: 'Trivia relámpago', sub: 'Responde en tu cel. Si aciertas, eliges una pieza para tu héroe.' });
  for (let n = 1; n <= 8; n++) P.push({ k: 'trivia', tema: take(), n, of: 8 });
  P.push({ k: 'rank' });
  P.push({ k: 'draft' });
  P.push({ k: 'title', act: 2, title: 'Votación de equipo', sub: 'Todos votan. La respuesta del equipo es la más votada: ¡pónganse de acuerdo!' });
  P.push({ k: 'team', tema: take(), n: 1, of: 4 }, { k: 'team', tema: take(), n: 2, of: 4 });
  P.push({ k: 'opinion', q: prepQ(op[0]) });
  P.push({ k: 'team', tema: take(), n: 3, of: 4 }, { k: 'team', tema: take(), n: 4, of: 4 });
  P.push({ k: 'teamrank' });
  P.push({ k: 'title', act: 3, title: 'La Arena', sub: 'Duelos 1 contra 1, todos a la vez. Acierta antes que tu rival para pegarle.' });
  for (let r = 1; r <= 3; r++) {
    P.push({ k: 'pair', round: r });
    for (let n = 1; n <= 3; n++) P.push({ k: 'arena', tema: take(), round: r, n, of: 3 });
    P.push({ k: 'duelres', round: r });
    if (r === 2) P.push({ k: 'opinion', q: prepQ(op[1] || op[0]) });
  }
  P.push({ k: 'teamrank' });
  P.push({ k: 'title', act: 4, title: 'Jefe final', sub: 'Toda la clase contra el jefe. Cada acierto le pega, y tu arma pega más.' });
  P.push({ k: 'bossintro' });
  for (let n = 1; n <= 6; n++) P.push({ k: 'boss', tema: take(), n, of: 6 });
  P.push({ k: 'final' });
  return P;
}

// ---------- jugadores y mensajes ----------
function join(pid, m) {
  let p = S.players.get(pid);
  if (p) {
    p.connected = true;
  } else {
    const ini = G.cleanInitials(m.ini);
    const name = String(m.name || 'Jugador').slice(0, 28) + (ini ? ` (${ini})` : '');
    p = G.newPlayer(pid, name, m.clase, G.smallestTeam(list()), m.look);
    S.players.set(pid, p);
    sfx.join();
  }
  refresh();
}

function onConn(conn) {
  let pid = null;
  conn.on('data', (m) => {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'join') {
      pid = String(m.pid || '').slice(0, 40);
      if (!pid) return;
      S.conns.set(pid, conn);
      join(pid, m);
      sendView(pid);
    } else if (pid) onMsg(pid, m);
  });
  conn.on('close', () => {
    if (pid && S.conns.get(pid) === conn) {
      S.conns.delete(pid);
      const p = S.players.get(pid);
      if (p) p.connected = false;
      refresh();
    }
  });
}

function onMsg(pid, m) {
  const p = S.players.get(pid);
  const st = S.cur;
  if (!p) return;
  if (m.t === 'answer') {
    if (S.phase !== 'ask' || m.step !== S.step || S.answers.has(pid)) return;
    if (st.k === 'arena' && !duelOf(pid)) return;
    const choice = Math.max(0, Math.min(st.q.o.length - 1, m.choice | 0));
    if ((S.half.get(pid) || []).includes(choice)) return;
    const now = performance.now();
    S.answers.set(pid, { choice, ms: now - S.askStart, at: now });
    sendView(pid);
    if (st.k === 'team') list().filter((x) => x.team === p.team).forEach((x) => sendView(x.id));
    renderLive();
    if (allAnswered()) endAsk();
  } else if (m.t === 'pick') {
    const offer = S.offers.get(pid);
    if (!offer || !offer[m.i]) return;
    G.applyPiece(p, offer[m.i].slot);
    S.picked.set(pid, offer[m.i]);
    S.offers.delete(pid);
    sendView(pid);
    renderLive();
  } else if (m.t === 'comodin') {
    if (S.phase !== 'ask' || !isQ(st.k) || st.k === 'opinion' || st.k === 'poll' || p.comodines < 1 || S.half.has(pid) || S.answers.has(pid)) return;
    p.comodines -= 1;
    const wrong = G.shuffle([0, 1, 2, 3].filter((i) => i !== st.q.ok)).slice(0, 2);
    S.half.set(pid, wrong);
    sendView(pid);
  }
}

function allAnswered() {
  const st = S.cur;
  const who = st.k === 'arena'
    ? S.duels.flatMap((d) => [d.a, d.b]).filter((id) => id !== G.DUMMY).map((id) => S.players.get(id)).filter((p) => p && (p.connected || p.bot))
    : active();
  return who.length > 0 && who.every((p) => S.answers.has(p.id));
}

// ---------- flujo ----------
function next() {
  if (S.phase === 'ask') return endAsk();
  if (S.phase === 'lobby') {
    if (!S.players.size) return flash('Espera a que entre al menos un jugador');
    S.program = [{ k: 'poll', q: pollQ() }];
    $('#mini-join').hidden = false;
    sfx.start();
  }
  finishPending();
  S.step++;
  const st = S.program[S.step];
  if (!st) return;
  if (st.k === 'boss' && S.boss?.defeated) return next();
  enter(st);
}

function finishPending() {
  for (const [pid, offer] of S.offers) {
    const p = S.players.get(pid);
    if (p) { G.applyPiece(p, offer[0].slot); S.picked.set(pid, offer[0]); }
  }
  S.offers.clear();
}

function nextQuestion(tema) {
  const dif = G.pickDif(S.level);
  let src = G.takeFrom(S.pools[tema], dif);
  if (!src) { // se acabó el grupo: se rellena de nuevo
    S.pools[tema] = G.shuffle(BANCOS[tema]);
    src = G.takeFrom(S.pools[tema], dif);
  }
  return prepQ(src);
}

// Aciertos de la pregunta entre quienes podían responder (en blanco cuenta como fallo) y nuevo nivel.
function adapt(st) {
  if (!['trivia', 'team', 'arena', 'boss'].includes(st.k) || st.q.ok === null) return;
  const who = st.k === 'arena'
    ? S.duels.flatMap((d) => [d.a, d.b]).filter((id) => id !== G.DUMMY).map((id) => S.players.get(id)).filter(Boolean)
    : active();
  if (!who.length) return;
  const rate = who.filter((p) => S.answers.get(p.id)?.choice === st.q.ok).length / who.length;
  const before = S.level;
  S.level = G.nextLevel(S.level, rate);
  S.levelLog.push({ step: S.step, d: st.q.d, rate: Math.round(rate * 100), from: before, to: S.level });
}

function enter(st) {
  S.cur = st;
  S.answers.clear();
  S.picked.clear();
  S.lastGain.clear();
  S.half.clear();
  clearInterval(S.ticker);
  if (isQ(st.k) && !st.q && st.tema) st.q = nextQuestion(st.tema);
  if (isQ(st.k)) {
    S.phase = 'ask';
    S.askStart = performance.now();
    S.deadline = S.askStart + G.TIEMPO[st.k];
    S.lastSec = 99;
    S.ticker = setInterval(tick, 200);
    botsAnswer(st);
  } else {
    S.phase = 'show';
    onShow(st);
  }
  render();
  sendAll();
}

function onShow(st) {
  const ps = list();
  if (st.k === 'draft') {
    G.ranking(ps).forEach((p, i) => (p.rankAct1 = i + 1));
    G.snakeTeams(ps);
    S.draftGift = new Set(ps.length >= 6 ? G.ranking(ps).slice(-3).map((p) => p.id) : []);
    S.draftGift.forEach((id) => (S.players.get(id).comodines += 1));
  } else if (st.k === 'pair') {
    S.duels = G.pairArena(active()).map((d) => {
      const pa = S.players.get(d.a), pb = S.players.get(d.b);
      return { ...d, maxA: G.duelHp(pa), hpA: G.duelHp(pa), maxB: G.duelHp(pb), hpB: G.duelHp(pb), lastHit: null, result: null };
    });
  } else if (st.k === 'duelres') {
    for (const d of S.duels) {
      const fa = d.hpA / d.maxA, fb = d.hpB / d.maxB;
      d.result = fa > fb ? 'a' : fb > fa ? 'b' : 'tie';
      const give = (id, pts) => { const p = S.players.get(id); if (p) { p.score += pts; p.teamPts += pts; } };
      if (d.result === 'tie') { give(d.a, 400); give(d.b, 400); } else {
        const w = d.result === 'a' ? d.a : d.b;
        give(w, 800);
        const wp = S.players.get(w); if (wp) wp.arenaWins += 1;
      }
    }
    sfx.win();
  } else if (st.k === 'bossintro') {
    const max = G.bossHp(active().length);
    S.boss = { max, hp: max, lastDmg: 0, defeated: false };
  } else if (st.k === 'final') {
    S.final = { teams: G.teamScores(ps), top: G.ranking(ps).slice(0, 3), awards: G.awards(ps) };
    sfx.win();
  }
}

function tick() {
  const left = S.deadline - performance.now();
  const sec = Math.ceil(left / 1000);
  const el = $('#count');
  if (el) el.textContent = Math.max(0, sec);
  if (sec <= 5 && sec > 0 && sec !== S.lastSec) sfx.tick();
  S.lastSec = sec;
  if (left <= 0) endAsk();
}

function endAsk() {
  if (S.phase !== 'ask') return;
  clearInterval(S.ticker);
  S.phase = 'reveal';
  resolve(S.cur);
  adapt(S.cur);
  render();
  sendAll();
  sfx.reveal();
  botsPick();
}

function resolve(st) {
  const q = st.q;
  const T = G.TIEMPO[st.k];
  const give = (p, pts) => { p.score += pts; if (st.k !== 'trivia') p.teamPts += pts; };
  const markOk = (p, a) => { p.correct += 1; p.correctMs += a.ms; };

  if (st.k === 'poll') {
    const counts = [0, 0, 0, 0];
    S.answers.forEach((a) => counts[a.choice]++);
    S.poll = { counts };
    S.mix = G.pollMix(counts);
    if (S.program.length === 1) S.program.push(...buildProgram(S.mix));
    for (const p of list()) S.lastGain.set(p.id, { ok: null, pts: 0, note: mixText() });
  } else if (st.k === 'trivia') {
    for (const p of list()) {
      const a = S.answers.get(p.id);
      const ok = !!a && a.choice === q.ok;
      const pts = G.scoreAnswer(ok, a ? a.ms : T, T);
      give(p, pts);
      if (ok) { markOk(p, a); S.offers.set(p.id, G.offerPieces(p)); }
      S.lastGain.set(p.id, { ok: a ? ok : null, pts });
    }
  } else if (st.k === 'team') {
    S.teamRes = G.TEAMS.map((t) => {
      const members = list().filter((p) => p.team === t.id);
      const votes = members.map((p) => S.answers.get(p.id)).filter(Boolean);
      const choice = G.teamChoice(votes);
      const ok = choice !== null && choice === q.ok;
      for (const p of members) {
        const a = S.answers.get(p.id);
        if (a && a.choice === q.ok) markOk(p, a);
        if (ok) give(p, 600);
        S.lastGain.set(p.id, { ok, pts: ok ? 600 : 0, note: choice === null ? 'Tu equipo no votó' : `Tu equipo eligió: ${q.o[choice]}` });
      }
      return { team: t, members: members.length, votes: votes.length, choice, ok };
    }).filter((r) => r.members > 0);
  } else if (st.k === 'opinion') {
    const counts = [0, 0, 0, 0];
    S.answers.forEach((a) => counts[a.choice]++);
    const maj = S.answers.size ? G.majority([...S.answers.values()].map((a) => a.choice)) : [];
    S.opRes = { counts, maj };
    for (const p of list()) {
      const a = S.answers.get(p.id);
      const ok = !!a && maj.includes(a.choice);
      if (ok) give(p, 500);
      S.lastGain.set(p.id, { ok: a ? ok : null, pts: ok ? 500 : 0, note: `La sala eligió: ${maj.map((i) => q.o[i]).join(' y ') || '—'}` });
    }
  } else if (st.k === 'arena') {
    for (const d of S.duels) {
      const pa = S.players.get(d.a);
      const pb = d.b === G.DUMMY ? null : S.players.get(d.b);
      const aa = S.answers.get(d.a);
      const ab = pb ? S.answers.get(d.b) : (Math.random() < 0.5 ? { choice: q.ok, ms: 8000 } : { choice: (q.ok + 1) % 4, ms: 8000 });
      const r = G.resolveDuel(pa, pb, aa, ab, q.ok);
      d.lastHit = r.hitter ? r : null;
      if (r.hitter === 'a') d.hpB = Math.max(0, d.hpB - r.dmg);
      if (r.hitter === 'b') d.hpA = Math.max(0, d.hpA - r.dmg);
      for (const [p, a, side] of [[pa, aa, 'a'], [pb, ab, 'b']]) {
        if (!p) continue;
        const ok = !!a && a.choice === q.ok;
        if (ok) { markOk(p, a); give(p, 300); }
        const note = r.hitter === side ? `¡Le pegaste ${r.dmg}!` : r.hitter ? `Te pegaron ${r.dmg}` : 'Nadie pegó';
        S.lastGain.set(p.id, { ok: a ? ok : null, pts: ok ? 300 : 0, note });
      }
    }
    if (S.duels.some((d) => d.lastHit)) setTimeout(sfx.hit, 350);
  } else if (st.k === 'boss') {
    let dmg = 0;
    for (const p of list()) {
      const a = S.answers.get(p.id);
      const ok = !!a && a.choice === q.ok;
      let d = 0;
      if (ok) { markOk(p, a); d = 1 + G.stats(p).ataque; dmg += d; p.bossDmg += d; give(p, 300); }
      S.lastGain.set(p.id, { ok: a ? ok : null, pts: ok ? 300 : 0, note: ok ? `Le hiciste ${d} de daño` : '' });
    }
    S.boss.lastDmg = dmg;
    S.boss.hp = Math.max(0, S.boss.hp - dmg);
    if (dmg) setTimeout(sfx.hit, 350);
    if (S.boss.hp === 0 && !S.boss.defeated) {
      S.boss.defeated = true;
      list().forEach((p) => give(p, 1000));
      setTimeout(sfx.win, 700);
    }
  }
}

// ---------- bots de prueba (?bots=8) ----------
function addBots(n) {
  const clases = Object.keys(G.CLASES);
  G.randomNames(n).forEach((name, i) => {
    const look = { sexo: Math.random() < 0.5 ? 'b' : 'g', peinado: G.PEINADOS[i % 4], color: COLORES_PELO[(i * 3) % COLORES_PELO.length] };
    const p = G.newPlayer(`bot-${i}`, name + ' 🤖', clases[i % 4], G.smallestTeam(list()), look);
    p.bot = true; p.connected = false;
    S.players.set(p.id, p);
  });
}

function botsAnswer(st) {
  const step = S.step;
  for (const p of list().filter((x) => x.bot)) {
    setTimeout(() => {
      if (S.step !== step || S.phase !== 'ask') return;
      const right = st.q.ok !== null && Math.random() < ({ 1: 0.8, 2: 0.5, 3: 0.25 }[st.q.d] ?? 0.62); // bots de prueba: aciertan según la dificultad
      const choice = right ? st.q.ok : Math.floor(Math.random() * st.q.o.length);
      onMsg(p.id, { t: 'answer', step, choice });
    }, 1500 + Math.random() * (G.TIEMPO[st.k] * 0.6));
  }
}

function botsPick() {
  for (const [pid] of S.offers) {
    const p = S.players.get(pid);
    if (p?.bot) setTimeout(() => onMsg(pid, { t: 'pick', i: Math.round(Math.random()) }), 800 + Math.random() * 2500);
  }
}

// ---------- vistas del celular ----------
function meOf(p) {
  return { id: p.id, name: p.name, clase: p.clase, team: p.team, score: p.score, look: p.look, levels: p.levels, comodines: p.comodines, stats: G.stats(p) };
}

function duelOf(pid) { return S.duels.find((d) => d.a === pid || d.b === pid); }

function duelInfo(pid) {
  const d = duelOf(pid);
  if (!d) return null;
  const mine = d.a === pid ? 'a' : 'b';
  const rid = mine === 'a' ? d.b : d.a;
  const rival = rid === G.DUMMY ? `${S.mz.enemigos[0].nombre} (práctica)` : S.players.get(rid)?.name;
  return {
    rival,
    myHp: mine === 'a' ? d.hpA : d.hpB, myMax: mine === 'a' ? d.maxA : d.maxB,
    rivalHp: mine === 'a' ? d.hpB : d.hpA, rivalMax: mine === 'a' ? d.maxB : d.maxA,
    result: d.result ? (d.result === 'tie' ? 'tie' : d.result === mine ? 'win' : 'lose') : null,
  };
}

function teamTally(team) {
  const members = list().filter((p) => p.team === team);
  const counts = [0, 0, 0, 0];
  members.forEach((p) => { const a = S.answers.get(p.id); if (a) counts[a.choice]++; });
  return { counts, voted: counts.reduce((a, b) => a + b, 0), total: members.length };
}

function viewFor(pid) {
  const p = S.players.get(pid);
  const st = S.cur;
  const v = { me: meOf(p), step: S.step, phase: S.phase };
  if (!st) return { ...v, screen: 'lobby' };
  const k = st.k;
  const ps = list();
  if (isQ(k)) {
    const a = S.answers.get(pid);
    const base = { kind: k, label: KIND_LABEL[k], n: st.n, of: st.of, q: st.q.q, options: st.q.o, sil: !!st.q.sil, dif: st.q.d || 0 };
    if (S.phase === 'ask') {
      if (k === 'arena' && !duelOf(pid)) return { ...v, screen: 'wait', title: 'Espera la próxima ronda', msg: 'Entraste a mitad de la ronda: te emparejamos en la siguiente.' };
      return {
        ...v, screen: 'answer', ...base,
        answered: a ? a.choice : null,
        remaining: Math.max(0, S.deadline - performance.now()), total: G.TIEMPO[k],
        disabled: S.half.get(pid) || [],
        canComodin: k !== 'opinion' && k !== 'poll' && p.comodines > 0 && !S.half.has(pid) && !a,
        tally: k === 'team' ? teamTally(p.team) : null,
        duel: k === 'arena' ? duelInfo(pid) : null,
        boss: k === 'boss' ? { hp: S.boss.hp, max: S.boss.max } : null,
      };
    }
    const g = S.lastGain.get(pid) || {};
    return {
      ...v, screen: 'result', ...base,
      chosen: a ? a.choice : null, okIndex: st.q.ok, dato: st.q.dato || '', ok: g.ok ?? null, pts: g.pts || 0, note: g.note || '',
      offer: S.offers.get(pid) || null, picked: S.picked.get(pid) || null,
      duel: k === 'arena' ? duelInfo(pid) : null,
      boss: k === 'boss' ? { hp: S.boss.hp, max: S.boss.max, defeated: S.boss.defeated } : null,
    };
  }
  const pos = G.ranking(ps).findIndex((x) => x.id === pid) + 1;
  const team = G.TEAMS[p.team];
  switch (k) {
    case 'title': return { ...v, screen: 'wait', title: `Acto ${st.act}: ${st.title}`, msg: st.sub };
    case 'rank': return { ...v, screen: 'wait', title: `Vas ${pos}º de ${ps.length}`, msg: `${p.score} puntos. ¡Mira la tele!` };
    case 'draft': return { ...v, screen: 'wait', title: `Tu equipo: ${team.name}`, msg: S.draftGift.has(pid) ? 'Equipos rearmados para que estén parejos. ¡Y te regalamos un comodín 50/50!' : 'Equipos rearmados para que estén parejos. Busca a tu equipo.' };
    case 'teamrank': {
      const ts = G.teamScores(ps).filter((t) => t.members);
      const tp = ts.findIndex((t) => t.id === p.team) + 1;
      return { ...v, screen: 'wait', title: `${team.name} va ${tp}º`, msg: 'Cuenta el promedio de puntos del equipo desde el acto 2.' };
    }
    case 'pair': {
      const d = duelInfo(pid);
      return { ...v, screen: 'wait', title: d ? `Ronda ${st.round}: tu rival es ${d.rival}` : 'Espera la próxima ronda', msg: d ? `Tienes ${d.myMax} de vida. ¡Acierta antes que tu rival!` : '' };
    }
    case 'duelres': {
      const d = duelInfo(pid);
      const t = !d ? 'Sin duelo esta ronda' : d.result === 'win' ? '¡Ganaste el duelo! +800' : d.result === 'tie' ? 'Empate: +400' : 'Perdiste el duelo';
      return { ...v, screen: 'wait', title: t, msg: d ? `Tu vida: ${d.myHp}/${d.myMax} · Rival: ${d.rivalHp}/${d.rivalMax}` : '' };
    }
    case 'bossintro': return { ...v, screen: 'wait', title: '¡Se acerca el jefe!', msg: `Vida del jefe: ${S.boss.max}. Tu daño por acierto: ${1 + G.stats(p).ataque}.` };
    case 'final': {
      const ts = S.final.teams.filter((t) => t.members);
      return {
        ...v, screen: 'final', pos, of: ps.length, correct: p.correct,
        teamPos: ts.findIndex((t) => t.id === p.team) + 1,
        awards: S.final.awards.filter((a) => a.player === pid).map(({ icon, title, desc }) => ({ icon, title, desc })),
      };
    }
    default: return { ...v, screen: 'wait', title: 'Mira la tele', msg: '' };
  }
}

function sendView(pid) {
  const c = S.conns.get(pid);
  if (c && c.open && S.players.has(pid)) c.send({ t: 'view', v: viewFor(pid) });
}
function sendAll() { for (const pid of S.conns.keys()) sendView(pid); }

// ---------- render de la tele ----------
function refresh() {
  $('#count-players').textContent = `${active().length} jugando`;
  if (S.phase === 'lobby') render(); else renderLive();
}

function render() {
  const st = S.cur;
  $('#next').textContent = S.phase === 'lobby' ? '¡Empezar! ▶' : S.phase === 'ask' ? 'Cerrar respuestas ▶' : 'Siguiente ▶';
  if (S.phase === 'lobby') return renderLobby();
  stage.className = `stage k-${st.k} ph-${S.phase}`;
  setFondo(['boss', 'bossintro', 'final'].includes(st.k) ? S.mz.fondoJefe : S.mz.fondo);
  const R = {
    title: renderTitle, rank: renderRank, draft: renderDraft, teamrank: renderTeamRank, pair: renderDuels,
    duelres: renderDuels, bossintro: renderBossIntro, final: renderFinal,
  };
  if (st.k === 'poll') renderPoll(st); else if (isQ(st.k)) renderQuestion(st); else R[st.k](st);
}

function setFondo(f) {
  document.body.style.setProperty('--fondo', f ? `url("${new URL(`gf/${f}`, location.href).href}")` : 'none');
}

function renderLobby() {
  stage.className = 'stage k-lobby';
  setFondo(S.mz.fondo);
  const qr = qrcode(0, 'M');
  qr.addData(joinURL());
  qr.make();
  const byTeam = G.TEAMS.map((t) => ({ t, ps: list().filter((p) => p.team === t.id) }));
  stage.innerHTML = `
    <div class="lobby">
      <div class="join-card pop">
        <p class="eyebrow">Entra desde tu cel</p>
        <div class="qr">${qr.createSvgTag({ cellSize: 7, margin: 2, scalable: true })}</div>
        <p class="url">${esc(joinURL().replace(/^https?:\/\//, '').replace(/\?.*/, ''))}</p>
        <p class="eyebrow">Código</p>
        <p class="code">${S.code}</p>
      </div>
      <div class="lobby-teams">
        ${byTeam.map(({ t, ps }) => `
          <div class="team-col" style="--c:${t.color}">
            <h3>${t.name} <span>${ps.length}</span></h3>
            <div class="team-avs">${ps.map((p) => `<div class="pl pop">${avatarHTML(p, 84)}<span>${esc(p.name)}</span></div>`).join('') || '<p class="muted">Nadie aún</p>'}</div>
          </div>`).join('')}
      </div>
    </div>`;
}

function renderTitle(st) {
  stage.innerHTML = `<div class="center">
    <p class="act-num pop">Acto ${st.act}</p>
    <h1 class="act-title pop d1">${esc(st.title)}</h1>
    <p class="act-sub pop d2">${esc(st.sub)}</p>
  </div>`;
}

// Cruz del mando: △ arriba, □ izquierda, ○ derecha, ✕ abajo, con la pregunta (y su imagen de adorno) al centro.
function cross(st, reveal, core) {
  const counts = [0, 0, 0, 0];
  S.answers.forEach((a) => counts[a.choice]++);
  const total = Math.max(1, S.answers.size);
  const maj = st.k === 'opinion' && S.opRes ? S.opRes.maj : [];
  return `<div class="cross ${reveal ? 'revealed' : ''} ${st.q.sil ? 'is-sil' : ''}">${st.q.o.map((o, i) => {
    const good = reveal && (st.k === 'opinion' ? maj.includes(i) : i === st.q.ok);
    const cls = reveal ? (good ? 'good' : 'bad') : '';
    return `<div class="opt d${i} at-${G.DIR_POS[i]} ${cls}">
      ${btnIcon(i)}<span class="otext">${esc(o)}</span>
      ${reveal ? `<span class="ocount">${counts[i]}</span><span class="obar" style="--w:${(counts[i] / total) * 100}%"></span>` : ''}
    </div>`;
  }).join('')}<div class="core">${core}</div></div>`;
}

function qTag(st) {
  const d = st.q?.d;
  return `<span class="tag">${KIND_LABEL[st.k]}${st.n ? ` · ${st.n}/${st.of}` : ''}${st.round ? ` · Ronda ${st.round}` : ''}</span>
    ${d ? `<span class="tag dif dif${d}" title="La dificultad se ajusta sola para que la sala acierte entre 40 % y 50 %">${'★'.repeat(d)}<i class="off">${'★'.repeat(3 - d)}</i> ${G.DIF_LABEL[d]}</span>` : ''}`;
}
const datoHTML = (st) => (S.phase === 'reveal' && st.q.dato ? `<p class="dato pop d1"><b>¿Sabías que…?</b> ${esc(st.q.dato)}</p>` : '');

function renderQuestion(st) {
  const reveal = S.phase === 'reveal';
  const T = G.TIEMPO[st.k];
  const head = `<div class="qhead">${qTag(st)}</div>`;
  const side = st.k === 'boss' ? bossBar() : '';
  if (st.k === 'arena' && reveal) {
    // en la arena, al revelar solo queda la correcta para dejar sitio a los duelos
    stage.innerHTML = `${head}<p class="q-mini">${esc(st.q.q)}</p>
      <div class="ans-banner pop d${st.q.ok}">${btnIcon(st.q.ok)}${esc(st.q.o[st.q.ok])}</div>${datoHTML(st)}<div id="live"></div>`;
    return renderLive();
  }
  const pic = st.q.sil ? `<img id="sil" class="sil ${reveal ? 'shown' : ''}" ${st.q.img ? `src="${st.q.img}"` : ''} alt="">` : '';
  const core = `<div class="core-card ${reveal ? '' : 'ticking'} ${st.q.sil ? 'has-sil' : ''}" style="--T:${T}ms">
      ${reveal ? '' : `<span class="clock" id="count">${Math.ceil(T / 1000)}</span>`}
      ${pic}<h2 class="qtext">${esc(st.q.q)}</h2>${datoHTML(st)}
    </div>`;
  stage.innerHTML = `${head}${side}${cross(st, reveal, core)}<div id="live"></div>`;
  renderLive();
}

function renderPoll(st) {
  const reveal = S.phase === 'reveal';
  const T = G.TIEMPO.poll;
  stage.innerHTML = `<div class="qhead">${qTag(st)}</div>
    <div class="poll-head">
      <h2 class="sec-title pop">${esc(st.q.q)}</h2>
      ${reveal ? '' : `<span class="clock" id="count">${Math.ceil(T / 1000)}</span>`}
    </div>
    <div class="portals">${G.TEMAS.map((t, i) => `<div class="portal pop" style="animation-delay:${i * 120}ms" data-i="${i}">
      <span class="pi">${t.icon}</span><b>${t.name}</b><em class="pc">0</em></div>`).join('')}</div>
    <div id="live"></div>`;
  renderLive();
}

function bossBar(big = false) {
  const b = S.boss;
  const pct = (b.hp / b.max) * 100;
  return `<div class="boss ${big ? 'big' : ''} ${b.defeated ? 'dead' : ''}">
    <div class="boss-face">${enemyHTML(S.mz.jefe.code, big ? 260 : 90, b.defeated ? 'dead' : '')}${big ? `<b class="boss-name">${esc(S.mz.jefe.nombre)}</b>` : ''}</div>
    <div class="hp"><i style="width:${pct}%"></i><span>${b.hp} / ${b.max}</span></div>
    ${S.phase === 'reveal' && b.lastDmg ? `<span class="dmg pop">-${b.lastDmg}</span>` : ''}
  </div>`;
}

function renderLive() {
  const live = $('#live');
  if (!live || !S.cur) return;
  const st = S.cur;
  const ps = list();
  if (st.k === 'poll') {
    const counts = G.TEMAS.map(() => 0);
    S.answers.forEach((a) => counts[a.choice]++);
    const max = Math.max(...counts);
    document.querySelectorAll('.portal').forEach((el, i) => {
      el.querySelector('.pc').textContent = counts[i];
      el.classList.toggle('lead', S.phase === 'reveal' && counts[i] === max && max > 0);
    });
    const who = active();
    live.innerHTML = S.phase === 'ask'
      ? `<div class="answered"><b>${S.answers.size} / ${who.length}</b> votaron</div>`
      : `<div class="mix pop"><div class="mixbar">${G.GRUPOS.filter((g) => S.mix[g] > 0).map((g) => `<i class="mx-${g}" style="--w:${S.mix[g] * 100}%">${G.TEMAS.find((t) => t.id === g).icon}</i>`).join('')}</div><p class="hint">${mixText()}</p></div>`;
    return;
  }
  if (S.phase === 'ask') {
    if (st.k === 'team') {
      live.innerHTML = `<div class="team-tallies">${G.TEAMS.map((t) => {
        const tt = teamTally(t.id);
        return tt.total ? `<div class="tt" style="--c:${t.color}"><b>${t.name}</b><span>${tt.voted}/${tt.total} votaron</span></div>` : '';
      }).join('')}</div>`;
    } else {
      const who = st.k === 'arena' ? ps.filter((p) => duelOf(p.id)) : ps.filter((p) => p.connected || p.bot);
      live.innerHTML = `<div class="answered">
        <b>${who.filter((p) => S.answers.has(p.id)).length} / ${who.length}</b> respondieron
        <div class="strip">${who.map((p) => `<span class="dot ${S.answers.has(p.id) ? 'on' : ''}" style="--c:${G.TEAMS[p.team].color}"></span>`).join('')}</div>
      </div>`;
    }
    return;
  }
  if (st.k === 'trivia') {
    const got = ps.filter((p) => S.lastGain.get(p.id)?.ok).sort((a, b) => S.lastGain.get(b.id).pts - S.lastGain.get(a.id).pts);
    live.innerHTML = `<div class="winners">
      ${got.length ? got.slice(0, 12).map((p, i) => `<div class="pl pop" style="animation-delay:${i * 60}ms">${avatarHTML(p, 76, S.picked.has(p.id) ? 'bounce' : '')}<span>${esc(p.name)}</span><b>+${S.lastGain.get(p.id).pts}</b></div>`).join('') : '<p class="muted big">Nadie acertó… 💀</p>'}
      ${got.length > 12 ? `<p class="muted">y ${got.length - 12} más</p>` : ''}
    </div>
    ${got.length ? `<p class="hint">Los que acertaron eligen una pieza en su cel (${S.picked.size}/${got.length})</p>` : ''}`;
  } else if (st.k === 'team') {
    live.innerHTML = `<div class="team-res">${S.teamRes.map((r) => `
      <div class="tr ${r.ok ? 'good' : 'bad'} pop" style="--c:${r.team.color}">
        <b>${r.team.name}</b><span>${r.choice === null ? 'No votó' : `${btnIcon(r.choice)} ${esc(st.q.o[r.choice])}`}</span><em>${r.ok ? '+600 c/u' : '✗'}</em>
      </div>`).join('')}</div>`;
  } else if (st.k === 'opinion') {
    live.innerHTML = `<p class="hint">Ganan +500 los que pensaron como la mayoría</p>`;
  } else if (st.k === 'arena') {
    live.innerHTML = duelGrid();
  } else if (st.k === 'boss') {
    live.innerHTML = S.boss.defeated ? '<p class="big-win pop">¡JEFE DERROTADO! +1000 para todos</p>' : '';
  }
}

function duelGrid() {
  const many = S.duels.length > 8;
  const sz = many ? 54 : 78;
  return `<div class="duels ${many ? 'many' : ''}">${S.duels.map((d) => {
    const pa = S.players.get(d.a), pb = S.players.get(d.b);
    const side = (p, hp, max, me) => {
      const hitMe = d.lastHit && S.phase === 'reveal' && d.lastHit.hitter !== me;
      const won = d.result && (d.result === me || d.result === 'tie');
      return `<div class="ds ${hp === 0 ? 'ko' : ''} ${won ? 'won' : ''}">
        ${p ? avatarHTML(p, sz, hitMe ? 'shake' : '') : enemyHTML(S.mz.enemigos[0].code, sz, hitMe ? 'shake' : '')}
        <span class="dn">${esc(p ? p.name : S.mz.enemigos[0].nombre)}</span>
        <div class="hp sm"><i style="width:${(hp / max) * 100}%"></i></div>
        ${hitMe ? `<span class="dmg sm pop">-${d.lastHit.dmg}</span>` : ''}
        ${d.result && d.result === me ? '<span class="crown">👑</span>' : ''}
      </div>`;
    };
    return `<div class="duel pop">${side(pa, d.hpA, d.maxA, 'a')}<span class="vs">VS</span>${side(pb, d.hpB, d.maxB, 'b')}</div>`;
  }).join('')}</div>`;
}

function renderDuels(st) {
  stage.innerHTML = `<div class="qhead"><span class="tag">La Arena · Ronda ${st.round}${st.k === 'duelres' ? ' · Resultado' : ''}</span></div>
    <h2 class="sec-title pop">${st.k === 'pair' ? '¡Busca a tu rival!' : '¿Quién ganó?'}</h2>
    <div id="live">${duelGrid()}</div>`;
}

function renderRank() {
  const r = G.ranking(list());
  stage.innerHTML = `<h2 class="sec-title pop">Así va la tabla</h2>
    <div class="rank">${r.slice(0, 10).map((p, i) => `
      <div class="rk pop" style="animation-delay:${i * 70}ms;--c:${G.TEAMS[p.team].color}">
        <span class="pos">${i + 1}</span>${avatarHTML(p, 56)}<span class="nm">${esc(p.name)}</span><b>${p.score}</b>
      </div>`).join('')}
    ${r.length > 10 ? `<p class="muted">y ${r.length - 10} más…</p>` : ''}</div>`;
}

function renderDraft() {
  stage.innerHTML = `<h2 class="sec-title pop">¡Draft de equipos!</h2>
    <p class="act-sub">Rearmados en serpiente por puntaje para que queden parejos${S.draftGift.size ? '. Los 3 últimos reciben un comodín 50/50 🍀' : ''}</p>
    <div class="lobby-teams draft">${G.TEAMS.map((t) => {
      const ps = list().filter((p) => p.team === t.id);
      return ps.length ? `<div class="team-col" style="--c:${t.color}"><h3>${t.name} <span>${ps.length}</span></h3>
        <div class="team-avs">${ps.map((p, i) => `<div class="pl pop" style="animation-delay:${i * 90}ms">${avatarHTML(p, list().length > 16 ? 52 : 80)}<span>${esc(p.name)}${S.draftGift.has(p.id) ? ' 🍀' : ''}</span></div>`).join('')}</div></div>` : '';
    }).join('')}</div>`;
}

function renderTeamRank() {
  const ts = G.teamScores(list()).filter((t) => t.members);
  const max = Math.max(1, ...ts.map((t) => t.score));
  stage.innerHTML = `<h2 class="sec-title pop">Equipos</h2><p class="act-sub">Promedio de puntos por integrante desde el acto 2</p>
    <div class="tbars">${ts.map((t, i) => `
      <div class="tbr pop" style="animation-delay:${i * 120}ms;--c:${t.color}">
        <b>${i + 1}. ${t.name}</b><div class="bar"><i style="--w:${(t.score / max) * 100}%"></i></div><span>${t.score}</span>
      </div>`).join('')}</div>`;
}

function renderBossIntro() {
  stage.innerHTML = `<div class="center"><p class="act-num pop">¡Apareció el jefe!</p>${bossBar(true)}
    <p class="act-sub pop d2">Vida: ${S.boss.max}. Cada acierto le quita 1 + tu ataque. Si lo derrotan, +1000 para todos.</p></div>`;
}

function renderFinal() {
  const f = S.final;
  const ts = f.teams.filter((t) => t.members);
  const podium = [1, 0, 2].map((i) => ts[i]).filter(Boolean);
  stage.innerHTML = `<div class="final">
    <h2 class="sec-title pop">¡Fin de la partida!</h2>
    <div class="podium">${podium.map((t) => {
      const place = ts.indexOf(t) + 1;
      return `<div class="pod p${place} pop" style="--c:${t.color}"><b>${t.name}</b><span>${t.score}</span><div class="step">${place}º</div></div>`;
    }).join('')}</div>
    <div class="final-row">
      <div class="top3">${f.top.map((p, i) => `<div class="pl pop" style="animation-delay:${400 + i * 150}ms"><span class="medal">${['🥇', '🥈', '🥉'][i]}</span>${avatarHTML(p, 110, 'bounce')}<span>${esc(p.name)}</span><b>${p.score}</b></div>`).join('')}</div>
      <div class="awards">${f.awards.map((a, i) => {
        const p = S.players.get(a.player);
        return `<div class="award pop" style="animation-delay:${900 + i * 150}ms"><span class="ai">${a.icon}</span><div><b>${a.title}</b><small>${a.desc}</small><span>${esc(p.name)}</span></div></div>`;
      }).join('')}</div>
    </div>
  </div><div class="confetti"></div>`;
}

let flashT;
function flash(msg) {
  const el = $('#flash');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(flashT);
  flashT = setTimeout(() => (el.hidden = true), 2500);
}

// ---------- arranque ----------
async function boot() {
  const cat = await catalogo();
  S.imgOk = new Set((await Promise.all(IMAGENES.map((id) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(id); im.onerror = () => ok(null);
    im.src = `siluetas/${id}.webp`;
  })))).filter(Boolean));
  S.mz = cat.mazmorras.find((m) => m.id === params.get('mazmorra')) || cat.mazmorras[Math.floor(Math.random() * cat.mazmorras.length)];
  $('#code-chip').textContent = S.code;
  $('#next').addEventListener('click', next);
  $('#mute').addEventListener('click', () => { $('#mute').textContent = toggleMute() ? '🔇' : '🔊'; });
  $('#mute').textContent = isMuted() ? '🔇' : '🔊';
  $('#full').addEventListener('click', () => document.documentElement.requestFullscreen?.());
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'm') $('#mute').click();
    if (e.key === 'f') $('#full').click();
  });
  const mq = qrcode(0, 'M'); mq.addData(joinURL()); mq.make();
  $('#mini-join').innerHTML = `${mq.createSvgTag({ cellSize: 3, margin: 1, scalable: true })}<span>${S.code}</span>`;
  if (NBOTS) addBots(NBOTS);
  render();
  refresh();
  const status = $('#net');
  hostPeer(S.code, {
    onOpen: () => { status.textContent = '● en línea'; status.className = 'net ok'; },
    onConn,
    onError: (e) => {
      if (e.type === 'unavailable-id') { location.search = `?code=${G.makeCode()}${NBOTS ? `&bots=${NBOTS}` : ''}`; return; }
      status.textContent = `● sin red (${e.type})`; status.className = 'net bad';
    },
  });
}

window.__S = S; // para depurar desde la consola
boot();
