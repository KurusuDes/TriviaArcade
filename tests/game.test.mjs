// node tests/game.test.mjs
import assert from 'node:assert/strict';
import * as G from '../js/game.js';
import { BANCO, OPINION, ANIME, OPINION_ANIME, DESARROLLO, OPINION_DEV, IMAGENES } from '../js/preguntas.js';
import { existsSync } from 'node:fs';

const mk = (id, score, clase = 'guerrero') => Object.assign(G.newPlayer(id, id, clase, 0), { score });

// puntaje estilo Kahoot
assert.equal(G.scoreAnswer(true, 0, 20000), 1000);
assert.equal(G.scoreAnswer(true, 20000, 20000), 500);
assert.equal(G.scoreAnswer(false, 0, 20000), 0);

// serpiente: 8 jugadores -> 2 por equipo y el 1º y el 8º juntos
const ps = Array.from({ length: 8 }, (_, i) => mk(`p${i}`, 1000 - i * 100));
G.snakeTeams(ps);
assert.equal(ps[0].team, ps[7].team);
for (let t = 0; t < 4; t++) assert.equal(ps.filter((p) => p.team === t).length, 2);

// voto de equipo: mayoría; empate gana la primera votada
assert.equal(G.teamChoice([{ choice: 2, at: 5 }, { choice: 1, at: 1 }, { choice: 2, at: 9 }]), 2);
assert.equal(G.teamChoice([{ choice: 3, at: 5 }, { choice: 1, at: 1 }]), 1);
assert.equal(G.teamChoice([]), null);
assert.deepEqual(G.majority([0, 0, 1, 1, 2]).sort(), [0, 1]);

// piezas y stats
const p = mk('a', 0, 'mago');
assert.equal(G.stats(p).ataque, 1);
G.applyPiece(p, 'arma');
G.applyPiece(p, 'amuleto');
assert.equal(G.stats(p).ataque, 2);
assert.equal(p.comodines, 1);
const off = G.offerPieces(p);
assert.equal(off.length, 2);
assert.notEqual(off[0].slot, off[1].slot);

// duelos: impar -> muñeco; el que acierta pega
const duels = G.pairArena([mk('x', 3), mk('y', 2), mk('z', 1)]);
assert.equal(duels.length, 2);
assert.equal(duels[1].b, G.DUMMY);
const A = mk('A', 0), B = mk('B', 0, 'arquero');
assert.deepEqual(G.resolveDuel(A, B, { choice: 1, ms: 3000 }, { choice: 0, ms: 1000 }, 1), { hitter: 'a', dmg: 1 });
// ambos aciertan: el arquero tiene 1 s de ventaja
assert.equal(G.resolveDuel(A, B, { choice: 1, ms: 3000 }, { choice: 1, ms: 3500 }, 1).hitter, 'b');
assert.equal(G.resolveDuel(A, B, null, null, 1).hitter, null);

// tiers del héroe: suben con las piezas y se topan en 2
const h = mk('h', 0, 'arquero');
['arma', 'arma', 'arma', 'botas'].forEach((s) => G.applyPiece(h, s));
assert.deepEqual(G.heroSpec(h), { linea: 1, sexo: 'b', peinado: 'C', color: 0, arm: 0, bot: 1, arma: 2 });
assert.ok(G.offerPieces(h).every((o) => o.slot !== 'arma'));
assert.equal(G.newPlayer('s', 's', 'sacerdote', 0).comodines, 1);
assert.equal(G.cleanLook({ sexo: 'g', peinado: 'X', color: 70 }, 'mago').peinado, 'C');

// equipos por promedio
const t = [mk('a', 0), mk('b', 0), mk('c', 0)];
t[0].team = 0; t[0].teamPts = 1000; t[1].team = 1; t[1].teamPts = 600; t[2].team = 1; t[2].teamPts = 0;
assert.equal(G.teamScores(t)[0].id, 0);

// premios: distintos y solo con mérito
const aw = G.awards([Object.assign(mk('q', 10), { correct: 5, correctMs: 10000, bossDmg: 4 }), Object.assign(mk('r', 5), { correct: 2, arenaWins: 2 })]);
assert.equal(new Set(aw.map((a) => a.player)).size, aw.length);

// banco: guía de design/buena-pregunta.md
for (const q of [...BANCO, ...ANIME, ...DESARROLLO]) {
  assert.equal(q.o.length, 4, q.q);
  assert.equal(new Set(q.o).size, 4, q.q);
  assert.equal(q.ok, 0, q.q);
  assert.ok([1, 2, 3].includes(q.d), `dificultad: ${q.q}`);
  assert.ok(q.dato && q.dato.length <= 125, `dato: ${q.q}`);
  assert.ok(q.q.length <= 75, `pregunta larga para la tele: ${q.q}`);
  assert.ok(q.o.every((o) => o.length <= 32), `opción larga: ${q.q}`);
  const L = q.o.map((o) => o.length);
  assert.ok(L[0] <= Math.max(...L.slice(1)) * 1.6, `la correcta se nota por lo larga: ${q.q}`);
  assert.ok(!/\bNO\b|silueta|este personaje|esta imagen/.test(q.q), `negativa o sobre la imagen: ${q.q}`);
}
assert.equal(new Set([...BANCO, ...ANIME, ...DESARROLLO].map((q) => q.q)).size, BANCO.length + ANIME.length + DESARROLLO.length, 'preguntas repetidas');
// Videojuegos es trivia de gamer: lo de motores y programación va en Desarrollo
for (const q of BANCO) assert.ok(!/\bmotor\b|C#|C\+\+|Blueprints|\bUnity\b|Unreal Engine/.test(q.q + q.o.join()), `es de Desarrollo: ${q.q}`);
// suficientes de cada dificultad para una partida entera de un solo grupo (27 preguntas)
for (const B of [BANCO, ANIME]) {
  assert.ok(B.length >= 45);
  for (const d of [1, 2, 3]) assert.ok(B.filter((q) => q.d === d).length >= 14, `pocas de dificultad ${d}`);
}
assert.ok(DESARROLLO.length >= 30);
for (const d of [1, 2, 3]) assert.ok(DESARROLLO.filter((q) => q.d === d).length >= 10, `desarrollo: pocas de dificultad ${d}`);
assert.ok(OPINION.length >= 2 && OPINION_ANIME.length >= 2 && OPINION_DEV.length >= 2);
// las imágenes son adorno: si hay carpeta, cada una existe
if (existsSync('siluetas')) for (const id of IMAGENES) assert.ok(existsSync(`siluetas/${id}.webp`), id);

// dificultad adaptativa: meta 40-50 % de aciertos
assert.equal(G.nextLevel(1, 0.9), 1.6);   // muy fácil: sube rápido
assert.equal(G.nextLevel(2, 0.6), 2.35);  // algo fácil: sube poco
assert.equal(G.nextLevel(2, 0.45), 2);    // en la meta: se queda
assert.equal(G.nextLevel(2, 0.3), 1.65);  // algo difícil: baja poco
assert.equal(G.nextLevel(1.2, 0.1), 1);   // tope inferior
assert.equal(G.nextLevel(2.9, 1), 3);     // tope superior
assert.equal(G.nextLevel(2, null), 2);
assert.equal(G.pickDif(1), 1);
assert.equal(G.pickDif(3), 3);
assert.equal(G.pickDif(1.5, () => 0.4), 2);
assert.equal(G.pickDif(1.5, () => 0.6), 1);
const pool = [{ d: 1 }, { d: 3 }];
assert.equal(G.takeFrom(pool, 2).d, 1);   // sin medias: toma la más cercana (primero la de abajo)
assert.equal(G.takeFrom(pool, 2).d, 3);
assert.equal(G.takeFrom(pool, 2), null);
// simulación: una sala que acierta según la dificultad converge al nivel donde acierta ~45 %
{
  const acierto = { 1: 0.8, 2: 0.5, 3: 0.25 };
  const rng = G.mulberry(7);
  let lv = 1; const rates = [];
  for (let i = 0; i < 27; i++) { const d = G.pickDif(lv, rng); const r = acierto[d]; rates.push(r); lv = G.nextLevel(lv, r); }
  const tail = rates.slice(6);
  const avg = tail.reduce((a, b) => a + b, 0) / tail.length;
  assert.ok(avg > 0.35 && avg < 0.6, `promedio tras calentar: ${avg}`);
}

// encuesta: [juegos, anime, desarrollo, de todo]; proporcional, «De todo» en tercios, mínimo 20 % si hay votos
const near = (x, y) => Math.abs(x - y) < 1e-9;
const sum = (m) => m.juegos + m.anime + m.desarrollo;
let m = G.pollMix([0, 0, 0, 0]);
assert.ok(near(m.juegos, 1 / 3) && near(sum(m), 1));
m = G.pollMix([10, 0, 0, 0]);
assert.deepEqual(m, { juegos: 1, anime: 0, desarrollo: 0 });
m = G.pollMix([0, 0, 0, 6]);
assert.ok(near(m.anime, 1 / 3) && near(m.desarrollo, 1 / 3));
m = G.pollMix([18, 1, 0, 0]);                 // anime con un voto: sube al 20 %
assert.ok(near(m.anime, 0.2) && near(m.juegos, 0.8) && m.desarrollo === 0);
m = G.pollMix([6, 3, 3, 3]);
assert.ok(near(sum(m), 1) && m.juegos > m.anime && near(m.anime, m.desarrollo));
assert.deepEqual(G.mixCounts(27, { juegos: 0.5, anime: 0.3, desarrollo: 0.2 }), { juegos: 14, anime: 8, desarrollo: 5 });
const plan = G.planTemas(27, { juegos: 0.5, anime: 0.3, desarrollo: 0.2 }, G.mulberry(3));
assert.equal(plan.length, 27);
assert.equal(plan.filter((c) => c === 'desarrollo').length, 5);
assert.equal(G.TEMAS.length, 4); // una opción por botón del mando
assert.equal(G.DIRS.length, 4);
assert.equal(new Set(G.DIR_POS).size, 4);

console.log('OK · todos los tests pasan');
