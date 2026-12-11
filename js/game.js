// Lógica pura del juego (sin DOM ni red). La usa la tele y los tests de node.

export const TIEMPO = { poll: 20000, trivia: 20000, team: 25000, opinion: 20000, arena: 15000, boss: 20000 };

export const TEAMS = [
  { id: 0, name: 'Dragones', color: '#ff4d6d' },
  { id: 1, name: 'Krakens', color: '#3fa7ff' },
  { id: 2, name: 'Golems', color: '#36d67e' },
  { id: 3, name: 'Fénix', color: '#ffbe2e' },
];

// Las 4 líneas de Grand Fantasia (mismo arte que la mazmorra del examen). linea = índice en gf/catalogo.json
export const CLASES = {
  guerrero: { name: 'Guerrero', icon: '⚔️', stat: 'vida', linea: 0 },
  arquero: { name: 'Arquero', icon: '🏹', stat: 'rapidez', linea: 1 },
  sacerdote: { name: 'Sacerdote', icon: '✨', stat: 'suerte', linea: 2 },
  mago: { name: 'Mago', icon: '🔮', stat: 'ataque', linea: 3 },
};

// Cada pieza que eliges sube un tier (0 → 1 → 2) esa parte del equipo; desde el tier 2 solo suma la ventaja.
export const SLOTS = {
  armadura: { stat: 'vida', label: 'Armadura' },
  arma: { stat: 'ataque', label: 'Arma' },
  botas: { stat: 'rapidez', label: 'Guantes y botas' },
  amuleto: { stat: 'suerte', label: 'Amuleto', icon: '🍀' },
};
export const MAX_TIER = 2;
export const PEINADOS = ['B', 'C', 'D', 'G'];
export const N_COLORES = 63;

export const STAT_INFO = {
  vida: '+1 vida en los duelos',
  ataque: '+1 de daño en duelos y al jefe',
  rapidez: '1 s de ventaja si los dos aciertan en un duelo',
  suerte: '+1 comodín 50/50',
};

// Botones del mando de PlayStation, en su posición del mando: △ arriba, □ izquierda, ○ derecha, ✕ abajo.
// La opción i va en la misma posición en la tele y en el cel.
export const DIRS = ['△', '□', '○', '✕'];
export const DIR_POS = ['n', 'w', 'e', 's'];

// Encuesta inicial: de qué quieren la trivia.
export const TEMAS = [
  { id: 'juegos', icon: '🎮', name: 'Videojuegos' },
  { id: 'anime', icon: '🌸', name: 'Anime' },
  { id: 'desarrollo', icon: '🛠️', name: 'Desarrollo' },
  { id: 'mezcla', icon: '🎲', name: 'De todo' },
];
export const GRUPOS = ['juegos', 'anime', 'desarrollo'];
export const MIN_GRUPO = 0.2;

/** Mezcla de grupos según los votos [juegos, anime, desarrollo, mezcla]: proporcional a los votos, y «De todo»
 *  se reparte en partes iguales. Un grupo con votos se queda con al menos el 20 %. Devuelve { juegos, anime, desarrollo }. */
export function pollMix(counts = [0, 0, 0, 0]) {
  const total = counts.reduce((x, y) => x + y, 0);
  const mix = {};
  GRUPOS.forEach((g, i) => (mix[g] = total ? (counts[i] + counts[3] / 3) / total : 1 / 3));
  const low = GRUPOS.filter((g) => mix[g] > 0 && mix[g] < MIN_GRUPO);
  const rest = GRUPOS.filter((g) => mix[g] >= MIN_GRUPO);
  const restSum = rest.reduce((x, g) => x + mix[g], 0);
  low.forEach((g) => (mix[g] = MIN_GRUPO));
  rest.forEach((g) => (mix[g] = (mix[g] / restSum) * (1 - MIN_GRUPO * low.length)));
  return mix;
}

/** Cuántas preguntas de cada grupo salen en n (resto mayor), para mostrarlo en la tele. */
export function mixCounts(n, mix) {
  const raw = GRUPOS.map((g) => n * (mix[g] || 0));
  const c = raw.map(Math.floor);
  const order = raw.map((r, i) => [r - c[i], i]).sort((x, y) => y[0] - x[0]);
  for (let k = 0; c.reduce((x, y) => x + y, 0) < n; k++) c[order[k % 3][1]]++;
  return Object.fromEntries(GRUPOS.map((g, i) => [g, c[i]]));
}

// ---------- Dificultad adaptativa ----------
// La sala debería acertar entre 40 % y 50 % (el punto dulce: ni regalado ni frustrante).
export const META = { min: 0.4, max: 0.5 };
export const DIF_LABEL = { 1: 'Fácil', 2: 'Media', 3: 'Difícil' };

/** Nivel 1..3 (con decimales) tras una pregunta con `rate` de aciertos (0..1, null = no cuenta).
 *  Sube si acertaron más del 50 %, baja si menos del 40 %; el paso es mayor si están muy lejos de la meta. */
export function nextLevel(level, rate) {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return level;
  const step = rate > 0.7 || rate < 0.2 ? 0.6 : 0.35;
  if (rate > META.max) level += step;
  else if (rate < META.min) level -= step;
  return Math.round(Math.min(3, Math.max(1, level)) * 100) / 100;
}

/** Dificultad a pedir: mezcla los dos niveles vecinos según la parte decimal (nivel 1.4 → 60 % fácil, 40 % media). */
export function pickDif(level, rng = Math.random) {
  const lo = Math.floor(level);
  return Math.min(3, lo + (rng() < level - lo ? 1 : 0));
}

/** Saca una pregunta del grupo con la dificultad pedida; si se acabaron, usa la dificultad más cercana. */
export function takeFrom(pool, dif) {
  for (const d of [dif, dif - 1, dif + 1, dif - 2, dif + 2]) {
    const i = pool.findIndex((q) => q.d === d);
    if (i >= 0) return pool.splice(i, 1)[0];
  }
  return null;
}

/** Lista barajada de n grupos con la mezcla pedida. */
export function planTemas(n, mix, rng = Math.random) {
  const c = mixCounts(n, mix);
  return shuffle(GRUPOS.flatMap((g) => Array(c[g]).fill(g)), rng);
}

const NOMBRES = ['Goblin', 'Slime', 'Dragón', 'Ninja', 'Golem', 'Kraken', 'Fénix', 'Esqueleto', 'Pato', 'Mimic', 'Paladín', 'Hongo', 'Yeti', 'Robot', 'Vampiro', 'Pingüino'];
const ADJETIVOS = ['Turbo', 'Épico', 'Pixelado', 'Legendario', 'Furioso', 'Glitcheado', 'Dorado', 'Sigiloso', 'Nivel 99', 'Crítico', 'Shiny', 'Caótico', 'Speedrunner', 'Sin Lag'];

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeCode(rng = Math.random) {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let s = '';
  for (let i = 0; i < 4; i++) s += L[Math.floor(rng() * L.length)];
  return s;
}

export function randomNames(n = 3, rng = Math.random) {
  const out = new Set();
  while (out.size < n) out.add(`${pick(NOMBRES, rng)} ${pick(ADJETIVOS, rng)}`);
  return [...out];
}

export function cleanInitials(s) {
  return String(s || '').toUpperCase().replace(/[^A-ZÑ]/g, '').slice(0, 3);
}

export function cleanLook(look = {}, clase = 'guerrero') {
  return {
    linea: (CLASES[clase] || CLASES.guerrero).linea,
    sexo: look.sexo === 'g' ? 'g' : 'b',
    peinado: PEINADOS.includes(look.peinado) ? look.peinado : 'C',
    color: Math.abs(parseInt(look.color, 10) || 0) % N_COLORES,
  };
}

/** Lo que hace falta para dibujar al héroe: aspecto + tier de cada parte del equipo. */
export function heroSpec(p) {
  const t = (s) => Math.min(MAX_TIER, p.levels[s] || 0);
  return { ...p.look, arm: t('armadura'), bot: t('botas'), arma: t('arma') };
}

export function newPlayer(id, name, clase, team, look) {
  clase = CLASES[clase] ? clase : 'guerrero';
  return {
    id, name, clase, team, look: cleanLook(look, clase),
    score: 0, teamPts: 0,
    levels: { armadura: 0, arma: 0, botas: 0, amuleto: 0 },
    comodines: CLASES[clase].stat === 'suerte' ? 1 : 0,
    correct: 0, correctMs: 0, bossDmg: 0, arenaWins: 0, rankAct1: 0,
    connected: true, bot: false,
  };
}

export function stats(p) {
  const s = { vida: 0, ataque: 0, rapidez: 0, suerte: 0 };
  s[CLASES[p.clase].stat] += 1;
  for (const slot of Object.keys(SLOTS)) s[SLOTS[slot].stat] += p.levels[slot];
  return s;
}

/** Kahoot: entre 500 y 1000 si acierta, según lo rápido; 0 si falla. */
export function scoreAnswer(correct, ms, total) {
  if (!correct) return 0;
  const f = Math.min(1, Math.max(0, ms / total));
  return Math.round(1000 * (1 - f / 2));
}

/** Dos piezas de partes distintas para elegir una; prefiere las partes que todavía suben de tier. */
export function offerPieces(p, rng = Math.random) {
  const all = shuffle(Object.keys(SLOTS), rng);
  const grow = all.filter((s) => s === 'amuleto' || (p.levels[s] || 0) < MAX_TIER);
  const pool = grow.length >= 2 ? grow : all;
  return pool.slice(0, 2).map((slot) => ({ slot, tier: Math.min(MAX_TIER, (p.levels[slot] || 0) + 1) }));
}

export function applyPiece(p, slot) {
  if (!SLOTS[slot]) return;
  p.levels[slot] += 1;
  if (SLOTS[slot].stat === 'suerte') p.comodines += 1;
}

export function ranking(players) {
  return players.slice().sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

/** Reparte en serpiente por puntaje: 0,1,2,3,3,2,1,0,... (equipos parejos). */
export function snakeTeams(players, nTeams = 4) {
  const order = ranking(players);
  order.forEach((p, i) => {
    const round = Math.floor(i / nTeams);
    const pos = i % nTeams;
    p.team = round % 2 === 0 ? pos : nTeams - 1 - pos;
  });
  return order;
}

export function smallestTeam(players, nTeams = 4) {
  const count = Array(nTeams).fill(0);
  players.forEach((p) => count[p.team]++);
  return count.indexOf(Math.min(...count));
}

/** Respuesta del equipo = la más votada; empate = la que se votó primero. votes: [{choice, at}] */
export function teamChoice(votes) {
  if (!votes.length) return null;
  const c = {};
  const first = {};
  votes.forEach((v) => {
    c[v.choice] = (c[v.choice] || 0) + 1;
    if (first[v.choice] === undefined || v.at < first[v.choice]) first[v.choice] = v.at;
  });
  return Object.keys(c).map(Number).sort((a, b) => c[b] - c[a] || first[a] - first[b])[0];
}

/** Opción u opciones más votadas en una pregunta de opinión. */
export function majority(choices) {
  const c = {};
  choices.forEach((x) => (c[x] = (c[x] || 0) + 1));
  const max = Math.max(0, ...Object.values(c));
  return Object.keys(c).filter((k) => c[k] === max).map(Number);
}

export const DUMMY = 'muñeco';

/** Empareja por puntaje parecido; si sobra uno, pelea contra el muñeco. */
export function pairArena(players) {
  const order = ranking(players);
  const duels = [];
  for (let i = 0; i < order.length; i += 2) {
    const a = order[i], b = order[i + 1];
    duels.push({ a: a.id, b: b ? b.id : DUMMY });
  }
  return duels;
}

export function duelHp(p) {
  return p ? 3 + stats(p).vida : 3;
}

/**
 * Resuelve una pregunta de duelo. ans: {choice, ms} o null.
 * Devuelve quién pega (a | b | null) y el daño.
 */
export function resolveDuel(pa, pb, ansA, ansB, ok) {
  const okA = !!ansA && ansA.choice === ok;
  const okB = !!ansB && ansB.choice === ok;
  if (!okA && !okB) return { hitter: null, dmg: 0 };
  let hitter;
  if (okA && okB) {
    const ta = ansA.ms - (pa ? stats(pa).rapidez : 0) * 1000;
    const tb = ansB.ms - (pb ? stats(pb).rapidez : 0) * 1000;
    hitter = ta <= tb ? 'a' : 'b';
  } else hitter = okA ? 'a' : 'b';
  const attacker = hitter === 'a' ? pa : pb;
  return { hitter, dmg: 1 + (attacker ? stats(attacker).ataque : 0) };
}

export function bossHp(nPlayers) {
  return Math.max(10, 7 * nPlayers);
}

/** Promedio de puntos de equipo (desde el acto 2) por integrante: equipos chicos no pierden. */
export function teamScores(players, nTeams = 4) {
  return TEAMS.slice(0, nTeams).map((t) => {
    const m = players.filter((p) => p.team === t.id);
    const avg = m.length ? Math.round(m.reduce((s, p) => s + p.teamPts, 0) / m.length) : 0;
    return { ...t, score: avg, members: m.length };
  }).sort((a, b) => b.score - a.score);
}

/** Premios graciosos, siempre positivos, cada uno a una persona distinta. */
export function awards(players) {
  const rank = ranking(players);
  const finalRank = new Map(rank.map((p, i) => [p.id, i + 1]));
  const defs = [
    { id: 'rayo', icon: '⚡', title: 'Rayo', desc: 'El acierto promedio más rápido',
      val: (p) => (p.correct >= 3 ? -p.correctMs / p.correct : null) },
    { id: 'franco', icon: '🎯', title: 'Francotirador', desc: 'Más respuestas correctas', val: (p) => p.correct || null },
    { id: 'matajefes', icon: '🐲', title: 'Matajefes', desc: 'Más daño al jefe final', val: (p) => p.bossDmg || null },
    { id: 'gladiador', icon: '🏟️', title: 'Gladiador', desc: 'Más duelos ganados', val: (p) => p.arenaWins || null },
    { id: 'remontada', icon: '🚀', title: 'Remontada', desc: 'Más puestos escalados desde el acto 1',
      val: (p) => (p.rankAct1 ? p.rankAct1 - finalRank.get(p.id) : null) },
    { id: 'coleccion', icon: '🎒', title: 'Coleccionista', desc: 'Más piezas de equipo',
      val: (p) => Object.values(p.levels).reduce((a, b) => a + b, 0) || null },
  ];
  const used = new Set();
  const out = [];
  for (const d of defs) {
    // rayo usa tiempos negativos (menos es mejor); el resto exige un valor positivo
    const cands = players.filter((p) => !used.has(p.id) && d.val(p) !== null && (d.id === 'rayo' || d.val(p) > 0));
    if (!cands.length) continue;
    cands.sort((a, b) => d.val(b) - d.val(a));
    used.add(cands[0].id);
    out.push({ ...d, val: undefined, player: cands[0].id });
  }
  return out;
}
