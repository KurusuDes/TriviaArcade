# Registro de lentes

| Fecha | Objeto | Fase | Lentes (nota) | Top corrección | Estado |
|---|---|---|---|---|---|
| 2026-12-10 | Idea completa (mensaje de Juan) | idea | L1 2 · L16 3 · L32 2 · L38 2 · L30 2 · L87 2 · L61 2 · L75 3 | Las piezas del héroe dan stats para duelos y jefe (L32, L75, L38) | Aplicado en el prototipo v0.1 |
| 2026-12-10 | Pedido 2: que no parezca Kahoot + encuesta de tema + siluetas | prototipo | L9 2 · L59 2 · L2 2 · L4 3 · L16 3 · L71 2 · L30 3 · L1 3 | Respuestas en cruz de mando (▲◀▶▼) alrededor de la pregunta, en la tele y en el cel (L9, L59) | Aplicado en v0.2 |
| 2026-12-10 | Banco y dificultad (pedido de Juan) | prototipo | L31 Desafío 2→4 · L18 Flujo 2→4 · L4 Curiosidad 3→4 | Dificultad adaptativa hacia 40–50 % de aciertos + dato curioso al revelar | Aplicado en v0.3 |
| 2026-12-10 | Flujo visual completo, playtest simulado (4 alumnos + 8 bots) | prototipo | L57 2→4 · L41 2→4 · L37 2→3 · L55 2→4 · L56 3→4 · L80 2→4 · L59 4 · L18 4 | El ✕ de PlayStation se leía como «incorrecto»: la respuesta va con el ícono en color | Aplicado en v0.5 (design/flujo-visual.md) |

## Frase de experiencia (L1)
"Toda la clase grita frente a la tele: lo que marcas en el cel arma a tu héroe y empuja a tu equipo."

## Decisiones tomadas en el prototipo
- Eje competir/cooperar en 4/10: los puntos individuales suman al equipo y el jefe final es cooperativo (L38).
- Justicia (L30): bono de rapidez de 50 % como máximo, draft en serpiente tras el acto 1, comodín para los 3 últimos, duelos por puntaje parecido y equipos medidos por promedio.
- Acoso (L87): nombres generados + iniciales, votaciones solo sobre juegos y premios solo positivos.
- Curva (L61): lobby con avatares → 4 actos con valles (tabla, draft, opinión) → clímax en el jefe y el podio.
- Cambio respecto a la idea: los duelos son todos a la vez (no de a uno en la tele) para que con 30 alumnos nadie quede mirando; se quitó la apuesta de espectadores.

## Solo se sabe jugando
- ¿Alcanzan 20 s para leer en la tele del aula? Medir: menos del 10 % de respuestas en blanco.
- ¿El WiFi del aula deja pasar WebRTC? Medir: cuántos celulares conectan al primer intento.
- ¿La votación de equipo genera conversación? Observar si cambian de voto o discuten antes de que acabe el tiempo.

## 2026-12-10 · Arte
- Juan: los personajes son los modelos RPG de la mazmorra del examen (Grand Fantasia). Las 4 clases pasan a ser las 4 líneas de GF y "armar al héroe" = subir de tier armadura, arma y guantes/botas (se ve en el modelo). La mascota se cambió por un amuleto (GF no trae mascotas).
- Juan decidió publicarlo en GitHub Pages solo ~1 hora durante la clase: el arte va solo en la rama `gh-pages` y se borra después.

## 2026-12-10 · Pasada 2: identidad propia, encuesta y siluetas
| Lente | Nota | Evidencia | Señal | Corrección | Dónde |
|---|---|---|---|---|---|
| L9 Unificación | 2 | `game.js` SHAPES ▲◆●■ + fichas roja/azul/amarilla/verde + fondo morado en `style.css` | La pantalla de pregunta es la de Kahoot; el mundo RPG solo aparece en el jefe | Tema en una línea: "una noche de gremio en la mazmorra". Fondo de la mazmorra en todas las pantallas, losas de piedra, oro de botín | Documento/código |
| L59 Canales | 2 | Tele↔cel se enlazan solo por color+forma (como Kahoot) | Lo crítico depende del color | Enlazar por **posición**: ▲ arriba, ◀ izquierda, ▶ derecha, ▼ abajo, igual en la tele y en el cel (cruz de mando); el color queda de apoyo | Código |
| L2 Sorpresa | 2 | Todas las preguntas son texto | Formato idéntico 25 min | Preguntas de **silueta**: la imagen sale en negro y se revela en color al cerrar (3 en el acto 1, 2 en el jefe) | Código + playtest |
| L4 Curiosidad | 3 | El jefe se ve recién en el acto 4 | — | La silueta deja una pregunta abierta 20 s; el cel no muestra la imagen (hay que mirar la tele) | Código |
| L16 Jugador | 3 | Banco solo de videojuegos | Parte de la clase es más de anime | Encuesta inicial: 🎮 Videojuegos / 🌸 Anime / 🎲 De todo | Código |
| L71 Libertad | 2 | Ninguna decisión sobre el contenido | "Me llevan de la mano" | La encuesta decide el tema, con 3 opciones (no más) | Código |
| L30 Justicia | 3 | — | Si gana la mayoría, la minoría juega 25 min de lo que no eligió | La mezcla es **proporcional** a los votos ("De todo" cuenta mitad y mitad), con al menos 25 % de cada tema si alguien lo votó | Código |
| L1 Experiencia | 3 | Frase de experiencia vigente | — | Sin cambio: la encuesta y la silueta la refuerzan | — |

Correcciones concretas: 7/8. Top 3: (1) cruz de mando ▲◀▶▼ en tele y cel; (2) encuesta proporcional; (3) siluetas con revelado.

Solo se sabe jugando: ¿la cruz se lee rápido desde el fondo del aula? Medir errores de "marqué la que no era" (preguntar al final; umbral: menos de 3 alumnos). ¿Las siluetas se adivinan? Objetivo: entre 30 % y 70 % de aciertos.

Siluetas: 20 personajes reales (10 de videojuegos y 10 de anime), cada uno de su grupo de la encuesta. Juan descartó la silueta de «¿qué clase de héroe es?» (no es trivia del tema).

## 2026-12-10 · Correcciones de Juan
- Las imágenes son **adorno** del juego o anime de la pregunta (silueta → color al revelar). Ninguna pregunta trata de la imagen y la imagen no puede delatar la respuesta. 33 de 92 preguntas llevan imagen (20 personajes).
- Las flechas se veían feas: las respuestas usan los botones del mando de PlayStation (△ arriba, □ izquierda, ○ derecha, ✕ abajo), en la misma posición en la tele y en el cel. Se mantiene el enlace por posición (L59).

## 2026-12-10 · Banco v0.3 y dificultad adaptativa
- Juan pidió llegar a un 40–50 % de aciertos: es el punto dulce, ni regalado ni frustrante (L18 Flujo, L31 Desafío). La meta está en `game.js` (`META`) y la medición por pregunta en `tv.js` (`adapt`).
- Cada pregunta trae un dato curioso al revelar (L4 Curiosidad): quien falla igual se lleva algo.
- Solo se sabe jugando: ¿la sala real se parece a los bots? Revisar `__S.levelLog` al final de la clase; la meta es que, después de las 6 primeras preguntas, el promedio de aciertos quede entre 40 % y 50 %.
- Recalibración (Juan, 2026-12-10): el público estudia desarrollo de videojuegos; lo que es «media» para el público general (motor con C#, FPS, roguelike, FromSoftware) es fácil para ellos. 30 de videojuegos y 13 de anime bajaron de nivel, y se agregaron 20 medias y difíciles. Reparto: videojuegos 38/29/15 y anime 37/23/14.
- Juan (2026-12-10): «videojuegos» es trivia de gamer, no de desarrollo. Desarrollo pasa a ser un tercer grupo en la encuesta, y anime debe ser general (clásicos y modernos populares, sin nicho).
