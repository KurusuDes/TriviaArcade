# Revisión visual del flujo con lentes (2026-12-10)

**Objeto:** la partida completa vista como la viven la tele y los celulares, no el código. **Fase:** prototipo con playtest simulado.

**Cómo se probó:** la tele más 4 alumnos simulados en celulares reales de navegador y 8 bots. Se capturó la tele y los 4 cels en cada uno de los 79 pasos.
- **Rápida:** contesta al instante y usa el comodín.
- **Lenta:** contesta a los 6 s.
- **Distraída:** se salta una de cada tres y se le cae la conexión en mitad de la partida.
- **Tardía:** entra cuando ya empezó.

Las láminas se arman con `scratchpad/compose.py` (no están en git porque muestran arte de GF).

## Lo que funciona (se mantiene)
- **L59 Canales:** la tele muestra la pregunta, la imagen y el resultado de todos; el cel, solo lo personal (tus botones, tu duelo, tu pieza). En las pantallas de espera el cel queda casi vacío a propósito: la mirada va a la tele.
- **L18 Flujo:** la Tardía entró en el título del acto 1, recibió equipo y jugó todo. La Distraída perdió la conexión y al volver siguió con su puntaje, su equipo y su héroe.
- **L53 Control:** los botones △ □ ○ ✕ están en el mismo lugar en la tele y en el cel; nadie tiene que leer dos veces.
- **L61 Curva de interés:** hay valles en los títulos, la tabla y el draft, picos en los duelos y el jefe, y cierre con podio y premios. La dificultad llegó a ★★★ en la pregunta 4 y se quedó entre 42 % y 75 % de aciertos.

## Problemas encontrados y corrección
| # | Lente | Nota | Qué se veía | Corrección |
|---|---|---|---|---|
| 1 | L57 Feedback | 2 | En el cel, debajo de «Incorrecto» con una ✕ roja, decía «Respuesta: ✕ Humanoid»: el botón ✕ de PlayStation se leía como otra cruz de error | La respuesta va con el ícono del botón en color: «Respuesta (✕ azul) **Humanoid**» |
| 2 | L41 Castigo · L87 | 2 | En la opinión, quien votó distinto a la mayoría veía una ✕ roja y «La sala pensó distinto» dos veces: castiga tener gustos propios | 🗳️ «Tu voto fue minoría» + «La sala eligió: Yoshi»; 🎉 si coincidió; sin línea de «Respuesta» |
| 3 | L55 Interfaz | 2 | Jefe con imagen: la barra del jefe achica el cuadro, la imagen tapa el reloj y la pregunta se sale sobre la opción ✕ | La imagen es más baja con el jefe (máx. 210 px), el reloj queda encima y el cuadro no deja salir nada |
| 4 | L55 Interfaz | 2 | Revelado con imagen y dato: el dato curioso se montaba sobre la respuesta correcta | La imagen se achica al revelar para dejar sitio al dato |
| 5 | L37 Cooperación | 2 | En la votación de equipo, los votos de los compañeros eran un 👤 diminuto: no se puede negociar lo que no se ve | Insignia dorada «👥 2» en cada opción del cel |
| 6 | L41 Castigo · L80 Estatus | 2 | Final: «Quedaste 12º de 12» en grande para el último | La mitad de arriba ve su puesto; la de abajo ve «¡Terminaste la aventura!». Todos ven «Acertaste N preguntas» y el puesto de su equipo |
| 7 | L55 Interfaz | 3 | Texto de las opciones del cel de unos 14 px en botones enormes | 17–18 px |
| 8 | L56 Transparencia | 3 | «❤️ 2 ⚔️ 1 💨 0 🍀 1» sin explicar | Cada número lleva su nombre debajo (vida, ataque, rapidez, comodín) |
| 9 | L55 Interfaz | 3 | El confeti del final pintaba puntos encima del podio y de los nombres | El confeti va detrás y más tenue |

Correcciones concretas: 9/9.

## Solo se sabe jugando (con la clase real)
- **Lectura de la tele desde el fondo del aula:** que nadie pregunte «¿qué dice?» en las 3 primeras preguntas. Si pasa, subir el tamaño de la pregunta.
- **Votación de equipo:** ¿miran el «👥 2» y cambian de idea? Observar si alguien vota después de ver a su equipo.
- **Opinión:** ¿la minoría se ríe o se queja? Si se quejan, bajar el premio por votar con la mayoría de 500 a 300.
- **Aciertos:** revisar `__S.levelLog` al final. Después de las 6 primeras preguntas debería quedar entre 40 % y 50 %.
