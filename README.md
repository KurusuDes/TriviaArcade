# Trivia Arcade

Trivia de videojuegos para toda la clase. La tele (proyector) muestra el juego y cada alumno responde en su celular mientras arma a su héroe. Hay rondas individuales, votación por equipos, duelos 1 contra 1 y un jefe final cooperativo.

Es un sitio estático (HTML + JS, sin compilar): se publica tal cual en GitHub Pages. La tele y los celulares se conectan por WebRTC con [PeerJS](https://peerjs.com/): la tele hace de servidor, así que no hay backend.

## Cómo se juega (~25 min, hasta ~30 alumnos)

1. Abre `tv.html` en la PC conectada a la tele. Sale un QR y un código de 4 letras.
2. Los alumnos escanean el QR (o entran a `play.html` y escriben el código), eligen un nombre de héroe, sus iniciales y una clase.
3. Avanza con **Espacio**, **→** o el botón **Siguiente**. **M** silencia y **F** pone pantalla completa.

| Acto | Qué pasa |
|---|---|
| 1 · Trivia relámpago | 8 preguntas, 20 s. Acertar da 500–1000 pts según la rapidez y deja elegir 1 de 2 piezas (armadura, arma, guantes y botas, amuleto) que sube de tier ese equipo. |
| Draft | Los equipos se rearman en serpiente por puntaje para que queden parejos; los 3 últimos reciben un comodín 50/50. |
| 2 · Votación de equipo | 4 preguntas: la respuesta del equipo es la más votada (+600 c/u si acierta). Una pregunta de opinión: gana quien vota con la mayoría. |
| 3 · La Arena | 3 rondas de duelos 1 contra 1, todos a la vez, emparejados por puntaje. El que acierta antes pega. Si sobra uno, pelea contra un monstruo de práctica. |
| 4 · Jefe final | Toda la clase contra el jefe: cada acierto le quita 1 + ataque. Si cae, +1000 para todos. |
| Final | Podio de equipos (promedio desde el acto 2), top 3 y premios positivos. |

Los héroes son los modelos 3D de Grand Fantasia que usa la mazmorra del examen: 4 clases (Guerrero, Arquero, Sacerdote, Mago), chico o chica, 4 peinados y 10 colores de pelo. Cada pieza que eliges sube un tier (0 → 2) de esa parte del equipo y se ve en el modelo: **armadura** +1 vida, **arma** +1 daño, **guantes y botas** 1 s de ventaja si los dos aciertan, **amuleto** +1 comodín. Cada clase empieza con +1 en una de ellas. El jefe y el rival de práctica son monstruos de una de las 3 mazmorras (al azar o `tv.html?mazmorra=forja|cripta|templo`).

Los retratos se renderizan una vez con three.js (toon, luz de borde y contorno, como en el examen) y se guardan como imagen, así 30 héroes no pesan en la tele.

## Probar sin alumnos

- `tv.html?bots=12` agrega 12 bots que responden solos. Abre `play.html` en otra pestaña para jugar tú también.
- `tv.html?mute=1` arranca sin sonido.
- Tests de la lógica: `node tests/game.test.mjs`.
- Servidor local: `py -m http.server 8095` y abre `http://localhost:8095/tv.html`. Los módulos JS no cargan con `file://`.

## Arte de Grand Fantasia (no va en `main`)

El arte es de X-Legend: se usa como homenaje en clase y **nunca se commitea en `main`** (`gf/` está en `.gitignore`).

- Copiarlo desde el horneado del examen: `py herramientas/copiar_arte.py` (≈ 51 MB en `gf/`).
- Publicarlo solo mientras dure la clase: va en la rama `gh-pages` (código + `gf/`) y Pages se sirve desde ahí. Al terminar, se borra la rama `gh-pages` y el sitio y el arte desaparecen; `main` queda limpia.

## Preguntas

Están en `js/preguntas.js`: `{ q, o: [4 opciones], ok: índice de la correcta }`. Las opciones se barajan al jugar. `OPINION` son preguntas sin respuesta correcta.

Regla de diseño: las votaciones y los premios nunca son sobre personas del aula, solo sobre juegos y personajes.

## Riesgo conocido

WebRTC necesita que la red deje pasar conexiones entre dispositivos. Si el WiFi de la institución lo bloquea, algunos celulares no conectarán (el indicador arriba a la derecha dice «no encuentro la tele»). Prueba con datos móviles o con un hotspot. Si pasa seguido, la alternativa es cambiar `js/net.js` por un canal en tiempo real (Supabase o Firebase) sin tocar el resto.

## v0.2 · Identidad propia, encuesta y siluetas
- **Botones del mando:** las 4 respuestas van en △ arriba, □ izquierda, ○ derecha y ✕ abajo, como en un mando de PlayStation, con la pregunta al centro, igual en la tele y en el cel. El borde del cuadro central es el reloj.
- **Encuesta inicial:** 🎮 Videojuegos / 🌸 Anime / 🎲 De todo. La mezcla es proporcional a los votos («De todo» cuenta mitad y mitad), con al menos 25 % de cada tema si tuvo votos.
- **Imágenes de adorno:** las preguntas con `img` muestran un personaje de ese juego o anime, en silueta mientras responden y en color al revelar. La imagen es solo decoración: la pregunta nunca trata de ella ni la imagen delata la respuesta (los tests lo revisan).
- **Imágenes:** PNG/WebP con fondo transparente en `siluetas/` (fuera de git, como `gf/`), bajadas con `py -I herramientas/bajar_siluetas.py` desde Wikipedia, Super Mario Wiki, Zelda Wiki, WiKirby y Bulbapedia (las wikis de Fandom bloquean descargas automáticas). Origen de cada una en `siluetas/fuentes.json`. Si una imagen no carga, sale una pregunta normal del mismo grupo.

## v0.3 · Banco nuevo y dificultad adaptativa
- **Banco:** 82 preguntas de videojuegos y 74 de anime (calibradas para alumnos de desarrollo de videojuegos: motores, géneros y jerga del oficio cuentan como fáciles), escritas con la guía de `design/buena-pregunta.md`. Cada una tiene dificultad (1 fácil, 2 media, 3 difícil) y un dato curioso que sale al revelar, en la tele y en el cel. Algunas ideas vienen de Open Trivia DB (CC BY-SA 4.0), traducidas y reescritas.
- **Dificultad adaptativa:** la partida empieza en nivel 1. Después de cada pregunta mira cuántos acertaron, contando a los que no respondieron como fallo: si fue más del 50 % sube el nivel, si fue menos del 40 % lo baja, y si está muy lejos de la meta el salto es mayor. Cada pregunta se elige recién al llegar a ella, con el nivel de ese momento. La tele muestra las estrellas de la dificultad.
- En la prueba con bots que aciertan 80 / 50 / 25 % según la dificultad, el nivel llegó a difícil en 6 preguntas y, después de eso, la sala acertó en promedio 47 %. El historial queda en `__S.levelLog`.

## v0.4 · Tres grupos: Videojuegos, Anime y Desarrollo
- **Encuesta de 4 opciones** (una por botón △ □ ○ ✕): 🎮 Videojuegos, 🌸 Anime, 🛠️ Desarrollo y 🎲 De todo. La mezcla es proporcional a los votos, «De todo» se reparte en tercios y un grupo con votos se queda con al menos el 20 %.
- **Videojuegos** es trivia de gamer: juegos, personajes y cultura gamer (79 preguntas). **Desarrollo** junta Unity, Unreal, Godot, Blender, Git y diseño de juegos (41). **Anime** mezcla clásicos (Caballeros del Zodiaco, Supercampeones, Sailor Moon, Digimon, Yu-Gi-Oh!, Conan, Ranma, Akira) con modernos populares (89).
