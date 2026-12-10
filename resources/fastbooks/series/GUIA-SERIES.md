# Guía de las series de NiteBooks

Esta guía recoge las series de libros que se han generado con **Fast Books**. Para cada una explica qué es, a quién va dirigida, qué incluye cada volumen, qué archivos la definen y cómo está planificada su promoción en Pinterest. Se irá ampliando con cada serie nueva.

Todas las series siguen las mismas reglas:
- **Autor:** «Nite Books». Cada libro lleva la serie y el número de volumen en la ficha, para que Amazon los agrupe como serie.
- **Diseño:** los volúmenes de una serie comparten plantilla, composición y textos, y solo cambian la paleta de colores y el nivel. Así se reconocen de un vistazo en la tienda.
- **Contenido:** generado por NiteBooks con semillas fijas (mismo JSON = mismo libro), **sin IA**. En KDP hay que declarar **«No»** en el contenido generado con IA.
- **Formato:** 8,5 × 11 pulgadas (21,6 × 27,9 cm), sin sangrado y con papel blanco.

## Resumen

| # | Serie | Público | Tipo | Interior | Páginas | Plan de Pinterest |
|---|---|---|---|---|---|---|
| 1 | Sopas de Letras de Colores 1–3 | Adultos y mayores | 80 sopas de letras con letra grande | Color | 104 | — |
| 2 | Mente Activa 1–3 | Adultos | 80 pasatiempos variados | Color | 104 | `mente-activa.json` (20 pines) |
| 3 | Mini Genios 1–3 | Niños de 6 a 9 años | 56 pasatiempos infantiles | Color | 74 | — |
| 4 | Hora del Sudoku 1–3 | Adultos | 160 sudokus, 2 por página | Color | 102 | `hora-del-sudoku.json` (14 pines) |
| 5 | Mandalas Serenos 1–3 | Adultos | 40 mandalas para colorear | B/N, a una cara | 84 | `mandalas-serenos.json` (17 pines) |
| 6 | Dibujos de Navidad 1–3 | Niños de 3 a 12 años | 28 dibujos navideños para colorear | B/N, a una cara | 60 | `dibujos-de-navidad.json` (23 pines) |

Archivos:
- Fast Books: `resources/fastbooks/series/sN-<serie>-volN.json`.
- Planes de Pinterest: `resources/publicaciones/planes/<serie>.json`. Se cargan en **Publicaciones → Planes de las series**.

---

## 1. Sopas de Letras de Colores
**Para quién:** adultos y personas mayores que buscan sopas de letras cómodas de leer, y como regalo para abuelos.
**Qué incluye cada volumen:** 80 sopas de letras temáticas en letra grande (cuadrícula de 12 × 12 con 10 palabras), una por página, con soluciones al final.
**Plantilla:** Sopa de colores.

| Vol. | Paleta | Archivo |
|---|---|---|
| 1 | Azul marino y rojo coral (`#1d3557`, `#e63946`, `#f4a261`, `#a8dadc`) | `s1-sopas-de-colores-vol1.json` |
| 2 | Verde esmeralda y mostaza (`#073b3a`, `#0b8a6e`, `#f2c14e`, `#cdeee3`) | `s1-sopas-de-colores-vol2.json` |
| 3 | Morado y amarillo (`#2d0a4e`, `#8338ec`, `#ffbe0b`, `#e8dcff`) | `s1-sopas-de-colores-vol3.json` |

**Palabras:** cada sopa tiene sus propias palabras y ninguna se repite dentro del mismo libro. Entre volúmenes sí se repiten algunas, porque el léxico tiene unas 3.300 palabras.
**Palabras clave:** sopa de letras letra grande, sopas de letras para mayores, pasatiempos para mayores, libro de sopas de letras a color, estimulación cognitiva, regalo para abuelos, pasatiempos en español.

## 2. Mente Activa
**Para quién:** adultos que quieren variedad, y como regalo.
**Qué incluye cada volumen:** 80 pasatiempos alternados, con soluciones al final:
- 20 sopas de letras (15 × 15);
- 20 sudokus;
- 12 crucigramas;
- 12 autodefinidos;
- 10 laberintos;
- 6 kakuros.

La dificultad sube por volumen: fácil a medio, medio, y medio a difícil.
**Plantilla:** Mente zen.

| Vol. | Paleta | Archivo |
|---|---|---|
| 1 | Salvia (`#2f3e46`, `#52796f`, `#84a98c`, `#cad2c5`) | `s2-mente-activa-vol1.json` |
| 2 | Azul (`#1b2a41`, `#3d6a9e`, `#8fb3d9`, `#d6e4f2`) | `s2-mente-activa-vol2.json` |
| 3 | Terracota (`#3b2320`, `#b5543a`, `#e0a370`, `#f3e0d2`) | `s2-mente-activa-vol3.json` |

**Crucigramas:** cada crucigrama tiene sus propias palabras, como mucho 3 largas, y ninguna respuesta se repite dentro del libro. Tres crucigramas del volumen 3 tienen 11 palabras en lugar de 12.
**Estado:** los tres volúmenes están exportados (interior y portada para KDP, ficha e imágenes de venta) en `Documentos/NiteBooks/Exportados/`.
**Pinterest:** `mente-activa.json` tiene 5 tableros y 20 pines, uno al día a las 19:30, del 14 de diciembre de 2026 al 2 de enero de 2027. Los pines de regalo van antes del 21 de diciembre.

## 3. Mini Genios
**Para quién:** niños y niñas de 6 a 9 años, como cuaderno de vacaciones o regalo.
**Qué incluye cada volumen:** 56 pasatiempos, con instrucciones para niños y soluciones:
- 20 laberintos (rectangulares y circulares);
- 20 sopas de letras fáciles (10 × 10, 8 palabras, sin diagonales);
- 16 sudokus de 4 × 4 y 6 × 6.

**Plantilla:** Fiesta pop.

| Vol. | Paleta | Archivo |
|---|---|---|
| 1 | Fucsia y azul (`#2d0a4e`, `#ff006e`, `#3a86ff`, `#ffe5f1`) | `s3-mini-genios-vol1.json` |
| 2 | Naranja y turquesa (`#0a2e4e`, `#ff7b00`, `#00b4d8`, `#fff0e0`) | `s3-mini-genios-vol2.json` |
| 3 | Verde y amarillo (`#0b3d20`, `#2bb24c`, `#ffb703`, `#e6f9e9`) | `s3-mini-genios-vol3.json` |

## 4. Hora del Sudoku
**Para quién:** adultos aficionados al sudoku, de principiantes a expertos.
**Qué incluye cada volumen:** 160 sudokus clásicos 9 × 9, **dos por página**, con la dificultad creciente a lo largo del libro. Incluye una página de instrucciones y las soluciones al final (9 por página). Son 102 páginas, de modo que el lomo lleva texto.
**Plantilla:** Geométrico, con el interior a color.

| Vol. | Nivel | Paleta | Archivo |
|---|---|---|---|
| 1 | Fácil → medio | Verde azulado y naranja (`#0f3d3e`, `#1b998b`, `#f4a259`, `#e3f4f1`) | `s4-hora-del-sudoku-vol1.json` |
| 2 | Medio → difícil | Índigo y ámbar (`#22223b`, `#5a4fcf`, `#ffb84c`, `#ecebff`) | `s4-hora-del-sudoku-vol2.json` |
| 3 | Difícil → experto | Granate y oro (`#3d0c11`, `#b3263e`, `#e9b44c`, `#fbe9ea`) | `s4-hora-del-sudoku-vol3.json` |

**Palabras clave:** sudoku para adultos, sudokus de (nivel), libro de sudokus, pasatiempos para adultos, sudoku 9x9 con soluciones, regalo para amantes del sudoku, juegos de lógica.
**Pinterest:** `hora-del-sudoku.json` tiene 4 tableros y 14 pines, uno al día a las 16:00, del 26 de diciembre de 2026 al 8 de enero de 2027. Encaja con los propósitos de Año Nuevo («un sudoku al día»). Reutiliza los tableros «Sudokus y juegos de lógica», «Regalos para amantes de los pasatiempos» y «Ejercicios para la mente y la memoria» de Mente Activa.
**A tener en cuenta:** un libro de sudokus suele imprimirse en blanco y negro. Si quieres abaratarlo, cambia `"colorMode": "color"` por `"bw"` en los tres JSON y vuelve a generarlos: el diseño se mantiene en grises.

## 5. Mandalas Serenos
**Para quién:** adultos que colorean para relajarse, del nivel principiante al experto.
**Qué incluye cada volumen:** 40 mandalas originales. Cada uno va **impreso a una cara**, con el reverso en blanco, para que los rotuladores no traspasen. Incluye las páginas «Este libro pertenece a», la portada interior y los créditos.
**Plantilla:** Mandala zen. El interior es en blanco y negro (es un libro para colorear) y la portada, a color.

| Vol. | Nivel | Mandalas | Grosor de línea | Paleta de portada | Archivo |
|---|---|---|---|---|---|
| 1 | Fáciles y relajantes | Estilo «Variado» (recorre los 9 estilos), complejidad 2→3 | 1,6 pt | Malva (`#2b2d42`, `#6d597a`, `#b56576`) | `s5-mandalas-serenos-vol1.json` |
| 2 | Dificultad media | Estilo «Variado», complejidad 3→4 | 1,2 pt | Azul noche (`#0b2545`, `#13315c`, `#5c8dbe`) | `s5-mandalas-serenos-vol2.json` |
| 3 | Detallados para expertos | Estilo «Variado», complejidad 4→5 | 1,0 pt | Tierra (`#3c1f0f`, `#9c6644`, `#ddb892`) | `s5-mandalas-serenos-vol3.json` |

**Palabras clave:** mandalas para colorear adultos, libro para colorear antiestrés, mandalas (nivel), colorear para relajarse, regalo para adultos, libro de mandalas, arteterapia.
**Pinterest:** `mandalas-serenos.json` tiene 3 tableros y 17 pines, uno al día a las 13:00, del 10 al 26 de diciembre de 2026. Los pines de regalo van primero.

## 6. Dibujos de Navidad
**Para quién:** niños y niñas de 3 a 12 años en Navidad: calendario de Adviento, vacaciones, regalo de Navidad o de Reyes.
**Qué incluye cada volumen:** 28 dibujos navideños originales, cada uno **impreso a una cara** y con su título. Son los 14 motivos, cada uno dos veces con variaciones distintas, en un orden diferente en cada volumen:
- árbol, muñeco de nieve, regalos, bolas del árbol y bastones de caramelo;
- campanas, copo de nieve, calcetín, estrella y casita de jengibre;
- corona, velas, galleta de jengibre y taza de chocolate.

Los dibujos los hace un generador nuevo de NiteBooks (origen **Navidad** en las páginas de colorear) a partir de formas geométricas, **sin IA**.
**Plantilla:** Navidad. El interior es en blanco y negro y la portada, a color.

| Vol. | Edad | Complejidad | Grosor de línea | Paleta de portada | Archivo |
|---|---|---|---|---|---|
| 1 | 3 a 6 años | 2: formas grandes y algo de nieve | 2,6 pt | Rojo y verde (`#1b4332`, `#c1121f`, `#2d6a4f`) | `s6-dibujos-de-navidad-vol1.json` |
| 2 | 5 a 9 años | 3: suelo nevado, regalos y más detalles | 2,1 pt | Azul invierno y rojo (`#0d1b2a`, `#1d4e89`, `#c1121f`) | `s6-dibujos-de-navidad-vol2.json` |
| 3 | 8 años en adelante | 4→5: decoraciones, nieve cayendo y marco | 1,6 pt | Oliva y cobre (`#283618`, `#bc6c25`, `#606c38`) | `s6-dibujos-de-navidad-vol3.json` |

**Palabras clave:** libro para colorear navidad niños, dibujos de navidad para colorear, colorear niños (edad), regalo de navidad para niños, actividades de navidad, cuaderno para colorear, regalo reyes magos niños.
**Pinterest:** `dibujos-de-navidad.json` tiene 4 tableros y 23 pines:
- 16 pines, uno al día a las 10:00, del 9 al 24 de diciembre de 2026, y uno más el 25;
- 3 pines de Reyes con fecha fija (27 y 30 de diciembre y 3 de enero);
- 3 ideas sin fecha para la próxima temporada. Prográmalas en septiembre u octubre de 2027, cuando empiezan las búsquedas de Navidad en Pinterest.

**Urgente:** es un libro de temporada. Si quieres venderlo estas Navidades, revísalo y súbelo ya. KDP tarda hasta 72 horas en publicar, y la copia impresa, algo más.

---

## 7. Mundo Mandala

**Para quién:** adultos que prefieren un tipo concreto de mandala.

**Qué incluye cada volumen:** 40 mandalas de un mismo tipo, **impresos a una cara**. Cada página alterna 3 estilos afines, y el generador cambia las piezas, los anillos y la simetría, así que no hay dos mandalas con el mismo patrón. La dificultad sube a lo largo del libro (complejidad 2 → 4) y la línea es de 1,2 pt.

**Plantilla:** Vintage. El interior es en blanco y negro y la portada, a color.

| Vol. | Tipo | Estilos | Paleta de portada | Archivo |
|---|---|---|---|---|
| 1 | Flores y naturaleza | Floral, Loto, Naturaleza | Verde y terracota | `s7-mundo-mandala-vol1.json` |
| 2 | Geometría y estrellas | Geométrico, Marroquí, Sol y estrellas | Azul y ámbar | `s7-mundo-mandala-vol2.json` |
| 3 | Encajes y ornamentos | Encaje, Ornamental, Celta | Burdeos y arena | `s7-mundo-mandala-vol3.json` |

## Calendario de Pinterest (todas las series)
| Hora | Serie | Fechas |
|---|---|---|
| 10:00 | Dibujos de Navidad | 9 dic. → 25 dic. y Reyes (27 dic., 30 dic. y 3 ene.) |
| 13:00 | Mandalas Serenos | 10 dic. → 26 dic. |
| 16:00 | Hora del Sudoku | 26 dic. → 8 ene. |
| 19:30 | Mente Activa | 14 dic. → 2 ene. |

Entre el 14 y el 24 de diciembre salen tres pines al día, uno de cada serie, a horas distintas. Está dentro de lo que recomienda Pinterest (de 1 a 3 pines nuevos al día).

## Pasos para publicar una serie
1. **Revisar** cada libro en el editor. Las páginas quedan «generadas»: revísalas y confírmalas (o pulsa «Confirmar todas»).
2. **Exportar** desde la biblioteca con **Exportar → KDP** y las **imágenes de muestra** activadas. Se crean el interior, la portada, la ficha y 11 imágenes, 3 de ellas para Pinterest (1000 × 1500 px).
3. **Subir a KDP:** título, subtítulo, serie y volumen; las 7 palabras clave de la ficha; las categorías; y la declaración de IA en **«No»**. Añade los libros de la serie a la misma serie en KDP.
4. **Pinterest:** en **Publicaciones → Planes de las series**, carga el plan. Cuando el libro esté publicado, pega el enlace de Amazon en cada pin (los pines llevan una nota recordándolo). Desde **Exportar → CSV de Pinterest** puedes hacer la subida masiva.

## Cómo volver a generar
- **Sopas de Letras de Colores, Mente Activa y Mini Genios:** los JSON los escribe `scripts/build_series.py`, que reparte las palabras sin repetir dentro de cada libro. No hace falta volver a ejecutarlo: los JSON ya tienen las palabras de cada página.
- **Hora del Sudoku, Mandalas Serenos y Dibujos de Navidad:** `python -X utf8 scripts/build_series_extra.py`.
- **Planes de Pinterest:** `python -X utf8 scripts/build_pin_plans.py [serie]`.
- **Cada libro:** NiteBooks → **Fast Books** → carga el JSON → **Generar**. Si el libro ya existe en la biblioteca, se crea otro: borra antes el anterior (y vacía la papelera) para no duplicarlo.

## Problemas conocidos
- **Coste del color:** las series 1 a 4 tienen el interior a color. En KDP el color cuesta bastante más de imprimir, así que pon un precio que lo cubra o pásalas a blanco y negro (`"colorMode": "bw"`).
- **Palabras compartidas entre volúmenes:** dentro de cada libro no se repite ninguna palabra, pero entre volúmenes de la misma serie sí se repiten algunas.
- **Crucigramas automáticos:** corregido. El generador usaba siempre las palabras más largas del tema (NUTRICIONISTA salía en 32 de los 70 crucigramas de «Crucigramas para adultos»); ahora prefiere las que menos se han usado. Los libros generados antes del cambio hay que regenerarlos. Para ver si quedan repeticiones, mira el recuadro bajo los parámetros del crucigrama o el aviso «Palabras repetidas en los crucigramas» de la comprobación previa a exportar.
