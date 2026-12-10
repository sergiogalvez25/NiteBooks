# Guía del formato Fast Book (`fastbook/1`)

Un **Fast Book** es un archivo JSON que describe un libro entero de NiteBooks: datos de la ficha, formato y plantilla, plan, cada sección de contenido con sus parámetros, páginas extra y portada. La sección **Fast Books** de la app lo lee, lo valida y genera el libro de una vez. El resultado es un libro normal de la biblioteca, con todas las páginas generadas (sin confirmar) y listo para revisarlo y editarlo en el editor.

Esta guía está pensada para que un asistente (por ejemplo, Claude) escriba estos archivos a partir de una petición como «hazme un libro de 100 sopas de letras de animales con letra grande».

## Reglas para escribir el archivo

- Devuelve **solo JSON válido**: comillas dobles y sin comentarios ni comas finales.
- `"nitebooks": "fastbook/1"` y `"type"` son obligatorios. Usa solo las claves de esta guía; las que no se reconocen se ignoran con un aviso.
- Textos en **español**, sin marcas ni personajes ajenos (nada de nombres comerciales ni personajes con derechos).
- **KDP pide al menos 24 páginas.** El total incluye contenido, soluciones y extras. Con `"blank_to_even"` el total queda par.
- Interior en blanco y negro (`"colorMode": "bw"`) salvo que se pida color: el color encarece mucho la impresión. La portada se imprime siempre a color.

## Estructura

```json
{
  "nitebooks": "fastbook/1",
  "type": "puzzles",            // "puzzles" | "handwriting" | "coloring"
  "seed": 2026,                 // opcional: mismo número = mismo libro
  "book":     { … },            // ficha KDP / Etsy
  "format":   { … },            // tamaño, plantilla, color, márgenes
  "plan":     { … },            // orden, soluciones, páginas extra
  "sections": [ … ],            // bloques de contenido (obligatorio)
  "extras":   { … },            // textos de las páginas extra (opcional)
  "cover":    { … }             // portada generada (opcional; false = sin portada)
}
```
(Los comentarios `//` son solo para esta guía: no los pongas en el archivo).

### `book` (ficha)
| Clave | Tipo | Notas |
|---|---|---|
| `title` | texto | **Obligatorio**. |
| `subtitle`, `author`, `series`, `volume` | texto | |
| `description` | texto | Hasta 4000 caracteres. Se usa también en la contraportada. |
| `keywords` | lista de textos | Hasta 7, de 50 caracteres como máximo cada una. |
| `categories`, `ageRange`, `priceNotes` | texto | `ageRange`, por ejemplo, `"4-6 años"`. |
| `language` | texto | Por defecto, `"Español"`. |
| `paperType` | `"white"` \| `"cream"` | Cambia el ancho del lomo. |
| `etsy` | `{ "title", "tags": [hasta 13 de 20 caracteres], "description" }` | Opcional. |

### `format`
| Clave | Valores |
|---|---|
| `trim` | `"6x9"`, `"8x10"`, `"8.25x11"`, `"8.5x11"`, `"8.5x8.5"`, `"a4"` (o el id que muestre la app) o `{ "widthIn": 7, "heightIn": 10 }`. Por defecto, `"8.5x11"`. |
| `bleed` | `true` / `false` (sangrado). |
| `template` | Id o nombre de una plantilla (ver la lista). Define colores, fuentes, marco, títulos, adornos y la portada. |
| `colorMode` | `"bw"` (por defecto) o `"color"`. |
| `margins` | `{ "insideIn", "outsideIn", "topIn", "bottomIn" }` en pulgadas (nunca quedan por debajo del mínimo de KDP). |
| `overrides` | Avanzado: retoques del formato con los nombres internos, por ejemplo `{ "header": { "sizePt": 26 }, "fonts": { "title": "baloo2" } }`. |

### `plan`
| Clave | Valores |
|---|---|
| `order` | `"blocks"` (por tipos) o `"interleaved"` (alternados). |
| `solutions` | `"end"`, `"after_each_block"` o `"none"` (solo pasatiempos). |
| `solutionsPerPage` | 1–9 (por defecto 4). |
| `extras` | Lista con `"belongs_to"`, `"title_page"`, `"copyright"`, `"instructions"` y `"blank_to_even"`. Por defecto: `["title_page", "copyright", "blank_to_even"]`. |
| `singleSided` | Colorear: `true` = cada dibujo con su reverso en blanco. |
| `backStyle` | `"blank"` o `"soft_pattern"` (reversos de colorear). |

### `sections`
Cada sección es `{ "kind", "count", "perPage", "params", "pages" }`:
- `kind`: el tipo de página (ver abajo). Debe encajar con `type`.
- `count`: número de pasatiempos o fichas (1–500).
- `perPage`: pasatiempos por página (1–4; solo pasatiempos). Si un tipo aparece en varias secciones, todas deben usar el mismo `perPage`.
- `params`: parámetros de todas las páginas de la sección.
- `pages`: opcional, lista de objetos que sustituyen parámetros página a página (el primero es la primera página de la sección).

Las secciones del mismo `kind` se encadenan en orden. Por ejemplo, 10 fichas de letras y después 5 de sílabas.

**Variación por página.** Cualquier valor de `params` (también dentro de objetos) puede ser:
- `{ "cycle": [a, b, c] }`: va rotando (a, b, c, a, b…).
- `{ "progression": [a, b, c] }`: reparte la sección en tramos en orden (primer tercio a, segundo b, último c). Es ideal para una dificultad creciente.

**Fuentes de palabras (`source`).** Es un tema del léxico NiteBooks. `"*"` (o `"mix"`) rota por todos los temas. Temas: acciones, animales, ciencia, cine-tv, colores-formas, comida, construccion, cualidades, deportes, calendario, dinero-viajes, campo, cuerpo, espacio, mar, tiempo-clima, emociones, familia-ciudad, fantasia, frutas-verduras, herramientas-tecnologia, historia, juegos-fiestas, casa, escuela, lengua, musica-arte, naturaleza, geografia, plantas, profesiones, ropa, salud, transporte, general.
`level`: 1 = solo fácil, 2 = fácil y media, 3 = todas. Las palabras y pistas menos usadas en la biblioteca se eligen primero (no se repiten entre libros).
Cada tema tiene un número limitado de palabras: general 662, animales 283, profesiones 171, comida 164, acciones 145, geografía 142, cualidades 124, plantas 113, casa 88, frutas-verduras 80, y el resto entre 37 y 70. Calcula `páginas × wordCount`: si supera las palabras del tema, alterna temas con `{ "cycle": [...] }` (la app avisa si un tema se queda corto).

#### Pasatiempos (`type: "puzzles"`)
| kind | params |
|---|---|
| `wordsearch` (sopa de letras) | `source`, `level`, `words` (lista propia; sustituye a `source`), `theme` (texto de la cabecera), `rows`, `cols` (8–20), `wordCount` (6–30), `directions` `{horizontal, vertical, diagonal, reversed}`, `listColumns` (1–5), `alphabetical`, `largePrint` (12×12 y 10 palabras) |
| `sudoku` | `size` 4 \| 6 \| 9, `difficulty` easy \| medium \| hard \| expert, `largePrint` |
| `maze` (laberinto) | `difficulty` (fija el tamaño), `shape` rect \| circular, `rows`, `cols`, `rings`, `algorithm` backtracker \| prim |
| `crossword` (crucigrama) | `source` (pistas largas), `level`, `entries` (lista de `{word, clue}` propias; con 3 o más se usan solo esas), `maxSize` (7–21), `wordCount` (4–30), `theme`, `largePrint` |
| `arrowword` (autodefinido) | `source` (pistas cortas; se completa con todo el léxico), `level`, `rows` (6–12), `cols` (6–11), `largePrint` |
| `kakuro` | `rows`, `cols` (5–14), `difficulty`, `largePrint` |
| `differences` (diferencias) | `count` (5–10 diferencias), `objectCount`, `types` [remove, color, move, flip, resize]. Necesita objetos SVG marcados en Recursos. |

#### Caligrafía (`type: "handwriting"`, kind `handwriting`)
| params | valores |
|---|---|
| `exercise` | `prewriting`, `letters`, `syllables`, `words`, `phrases`, `numbers` |
| `content` | texto o lista. Vacío = automático: letras en orden alfabético, sílabas por consonante, palabras del léxico, frases de Tatoeba y números 0–9. |
| `strokes` | para `prewriting`: lines, waves, loops, zigzag, spirals, arcs |
| `source`, `level` | para `words` sin contenido |
| `phraseCount` (1–6), `phraseLevel` (1 cortas, 2 medias, 3 largas) | para `phrases` automáticas |
| `case` | lower \| upper \| both |
| `guide` | montessori \| double \| grid \| single |
| `fontId` | `playwrite-es` (por defecto), `playwrite-es-guides`, `andika` |
| `rowHeightPt` (24–140), `rowGapPt`, `copies` (0–12), `traceStyle` dashed \| gray, `fade`, `freeSpace`, `startDot` | estructura de la fila |
| `title` | título de la ficha |

#### Colorear (`type: "coloring"`, kind `coloring`)
| params | valores |
|---|---|
| `source` | `mandala`, `pattern` o `christmas` (dibujos navideños). No se pueden importar imágenes desde Fast Books |
| `mandala` | `{ "style": …, "complexity": 1–5, "axes": 0 o 4–36, "layers": 0 o 2–10 }`. `style`: `variado` (cambia de estilo en cada página y no repite hasta agotarlos), `floral` (Floral), `loto` (Loto), `geometrico` (Geométrico), `sol` (Sol y estrellas), `celta` (Celta), `naturaleza` (Naturaleza), `ornamental` (Ornamental), `marroqui` (Marroquí), `encaje` (Encaje) o `clasico` (el generador anterior, que además admite `"motifs": [petal, leaf, drop, arc, dots]`). Sin `style` se usa `variado`. `axes` y `layers` a 0 (o sin poner) los elige el estilo. Admite `{ "cycle": [...] }` en `style` para alternar estilos concretos. |
| `pattern` | `{ "tiling": hexagon \| triangle \| square \| scales \| circles, "shape": none \| circle \| heart \| star \| square, "fill": "zentangle", "density": 1–5 }` |
| `christmas` | `{ "motif": auto \| tree \| snowman \| gifts \| ornaments \| candycane \| bells \| snowflake \| stocking \| star \| house \| wreath \| candles \| gingerbread \| mug, "complexity": 1–5, "background": true \| false }`. `auto` elige el dibujo según la semilla; para no repetir, usa `"motif": { "cycle": [...] }`. La complejidad 1–2 es para peques (formas grandes) y 4–5 añade decoraciones y fondo con nieve y marco |
| `lineWidthPt` | grosor de línea (≥ 0,5) |
| `title`, `phrase` | título y frase al pie del dibujo |

### `extras` (textos de las páginas extra)
`{ "title_page": { "title", "subtitle", "author" }, "copyright": { "text" }, "instructions": { "title", "text" }, "belongs_to": { "text" } }`.
En copyright se pueden usar `{year}`, `{author}` y `{title}`.

### `cover` (portada y contraportada generadas)
Por defecto se genera con la composición de la plantilla. `"cover": false` la desactiva.
| Clave | Valores |
|---|---|
| `layout` | `band`, `frame`, `split`, `centered`, `stripes`, `arch` |
| `background` | `light`, `accent`, `dark` |
| `art` | `content` (vista previa del interior) o `none` |
| `tagline` | distintivo de la portada (vacío = automático, por ejemplo «100 sopas de letras») |
| `backText` | texto de la contraportada (vacío = la descripción) |
| `backPoints` | lista de puntos destacados (vacío = automáticos) |
| `spineText` | texto en el lomo (solo con 100 páginas o más) |

## Plantillas
Los ids empiezan por `tpl-` (también vale el nombre). Para pasatiempos: clasico-elegante, sopa-de-colores, cuaderno-de-viaje, mente-zen, letra-grande, retro-70, noche-estrellada, jardin-ingles, marino, detective, fiesta-pop, navidad, otono, minimal-moderno, geometrico, musica, cuaderno-clasico, granja, art-deco y vintage. Para caligrafía: arcoiris-escolar, pizarra-azul, animalitos, jardin-de-letras, montessori-natural, espacio, oceano, dulce, caligrafia-elegante, cuaderno-clasico, sol-y-verano, invierno, granja, notas-musicales, cuaderno-de-viaje, fiesta-pop, navidad, minimal-moderno, kawaii y arcoiris. Para colorear: mandala-zen, bosque-magico, kawaii, mar-profundo, flores-silvestres, galaxia, amigos-del-bosque, solo-dibujo, art-deco, verano-feliz, vintage, arcoiris, primavera, ritmo, mente-zen, noche-estrellada, navidad, musica, animalitos, espacio, oceano, dulce, sol-y-verano, invierno y minimal-moderno. La lista exacta está en la sección Fast Books → Referencia.

## Subir varios libros al catálogo
En Fast Books → «Subir JSON al catálogo» se pueden añadir uno o varios archivos. Cada archivo puede tener:
- un libro;
- una lista `[ {libro}, {libro} ]`;
- un objeto `{ "books": [ … ] }`.

Cada libro puede llevar además `"nota"` (texto corto que se muestra en su tarjeta: público, por qué vende…). Los libros con errores no se añaden y la app explica por qué.

## Ejemplo mínimo
```json
{
  "nitebooks": "fastbook/1",
  "type": "puzzles",
  "book": { "title": "Sudokus para mayores", "author": "Ana", "description": "50 sudokus con letra grande." },
  "format": { "trim": "8.5x11", "template": "letra-grande" },
  "plan": { "solutions": "end", "extras": ["title_page", "copyright", "blank_to_even"] },
  "sections": [ { "kind": "sudoku", "count": 50, "params": { "difficulty": { "progression": ["easy", "medium"] }, "largePrint": true } } ]
}
```
