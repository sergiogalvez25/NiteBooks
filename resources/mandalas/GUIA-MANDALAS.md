# Guía de mandalas (motor por estilos)

El generador de mandalas construye cada dibujo como una serie de **anillos** alrededor del centro. Cada anillo repite una **pieza** (un pétalo, una hoja, una greca…) un número de veces alrededor del círculo. Qué piezas se usan, cuántos ejes de simetría hay y cómo se reparten los anillos lo decide el **estilo**.

- Código: `backend/app/generators/coloring/mandalas/` (`geometry.py`, `pieces.py`, `compose.py`, `raster.py`).
- Estilos: `resources/mandalas/estilos.json` (este archivo se incluye en la app al compilar y se envía al backend en cada petición).
- Hoja de muestras: `backend\.venv\Scripts\python.exe scripts\mandala_sheet.py --out hoja.png` (una fila por estilo; `--style`, `--complexity`, `--count`, `--line`).

## Cómo funciona

1. **Baldosa recta.** Cada pieza se dibuja en una baldosa: `u` va de 0 a 1 a lo ancho (una repetición) y `v` de 0 (borde interior del anillo) a 1 (borde exterior).
2. **Curvado.** La baldosa se dobla sobre el sector del anillo (`Ring.warp`): las líneas rectas radiales siguen rectas y las curvas se convierten en curvas de Bézier que siguen la curvatura. La salida solo usa M, L, C y Z.
3. **Grupos con rotación.** Cada anillo se guarda una sola vez como grupo `{paths, styles, rot}` y el visor lo repite `rot` veces. Por eso un mandala ocupa solo 3–6 KB.
4. **Estilos de trazo.** `s` = solo línea; `f` = relleno blanco más línea, para que una forma tape lo que hay debajo. Se dibuja de fuera hacia dentro, así que los pétalos «que desbordan» (`spill`) pueden montar sobre el anillo exterior.
5. **Sin repetir.** El registro de uso de la biblioteca guarda `mandala-style:<id>` y `mandala:<pieza>`. El motor da menos peso a lo más usado. Con el estilo **Variado**, las páginas consecutivas recorren todos los estilos antes de repetir uno.

## Parámetros (`params.mandala`)

| Clave | Valores | Notas |
|---|---|---|
| `style` | `variado`, un id de estilo o `clasico` | `clasico` (o sin estilo en libros antiguos) usa el generador anterior, con `motifs` |
| `complexity` | 1–5 | Más anillos y más detalle interior |
| `axes` | 0 o 4–36 | 0 = lo elige el estilo |
| `layers` | 0 o 2–10 | Anillos; 0 = según la complejidad |

El grosor de línea de la página (`lineWidthPt`) también se usa para separar anillos y decidir el tamaño mínimo de las piezas.

## Estilos

| Id | Nombre | Descripción |
|---|---|---|
| `floral` | Floral | P�talos de varias formas, rosetas, tulipanes y festones. Alegre y suave. |
| `loto` | Loto | Flores de loto con p�talos superpuestos en capas, gotas y cuentas. |
| `geometrico` | Geom�trico | Rombos, hex�gonos, celos�as, grecas, almenas y rayos rectos. |
| `sol` | Sol y estrellas | Rayos, llamas, estrellas y lunas alrededor de un centro radiante. |
| `celta` | Celta | Cordones, cadenas, arcos y c�rculos entrelazados y volutas. |
| `naturaleza` | Naturaleza | Hojas, plumas, helechos, gotas y escamas, con ritmo org�nico. |
| `ornamental` | Ornamental | Cachemir, volutas, almendras, burbujas y escamas: mucho detalle tipo zentangle. |
| `marroqui` | Marroqu� | Estrellas, cuadrifolios, arcos ojivales, c�pulas, ventanas y celos�a. |
| `encaje` | Encaje | Festones, arcos entrelazados, cuentas y p�talos finos, como un tapete de ganchillo. |

Cada estilo define:

- `axes`: ejes posibles;
- `pieces`: piezas y su peso;
- `centers`: piezas para el centro;
- `edge`: borde `circle` u `open`;
- `separators`: `single`, `double` o `none`;
- `bandRatio`: proporción de cenefas estrechas frente a anillos anchos;
- `spill`: probabilidad de que las piezas desborden;
- `center`: tamaño del centro, como fracción del radio.

**Añadir un estilo:** copiar uno del JSON, cambiar `id`, `name`, `description` y los pesos, y pasar `pytest tests/test_mandala_styles.py`, que comprueba que todas las piezas existen. Después, mirar la hoja de muestras.

## Piezas

| Id | Nombre | Papeles |
|---|---|---|
| `petal_round` | P�talos redondos | band, center, edge, feature |
| `petal_pointed` | P�talos de punta | band, center, edge, feature |
| `petal_lotus` | P�talos de loto | center, edge, feature |
| `petal_notched` | P�talos de coraz�n | center, edge, feature |
| `petal_ogee` | P�talos ojivales | center, edge, feature |
| `petal_layered` | P�talos anidados | center, edge, feature |
| `lotus_double` | Loto doble | edge, feature |
| `leaf` | Hojas | center, edge, feature |
| `feather` | Plumas | edge, feature |
| `fern` | Helechos | feature |
| `drop` | Gotas | band, center, edge, feature |
| `tulip` | Tulipanes | feature |
| `lotus_flower` | Flor de loto | feature |
| `rosette` | Rosetas | band, feature |
| `bubbles` | Burbujas | band, feature |
| `spikes` | Rayos | band, center, edge, feature |
| `flame` | Llamas | edge, feature |
| `star` | Estrellas | band, feature |
| `quatrefoil` | Cuadrifolios | band, feature |
| `crescent` | Lunas | feature |
| `eye` | Almendras | band, feature |
| `heart` | Corazones | center, edge, feature |
| `paisley` | Cachemir | feature |
| `spiral_scroll` | Volutas | band, feature |
| `arch_gothic` | Arcos ojivales | edge, feature |
| `onion_dome` | C�pulas | edge, feature |
| `keyhole` | Ventanas | feature |
| `diamonds` | Rombos | band, feature |
| `lattice` | Celos�a | band, feature |
| `hexagons` | Hex�gonos | band, feature |
| `triangles` | Tri�ngulos | band, feature |
| `zigzag` | Zigzag | band |
| `battlements` | Almenas | band |
| `meander` | Greca | band |
| `comb` | Peine | band |
| `beads` | Cuentas | band |
| `beads_alt` | Cuentas alternas | band |
| `dots` | Puntos | band |
| `waves` | Ondas | band |
| `rope` | Cord�n | band |
| `chain` | Cadena | band |
| `interlaced_arches` | Arcos entrelazados | band, feature |
| `interlaced_circles` | C�rculos entrelazados | band, center, feature |
| `scallops` | Festones | band, edge, feature |
| `scales` | Escamas | band, feature |

Papeles:

- `feature`: anillo ancho principal;
- `band`: cenefa estrecha;
- `edge`: puede formar el borde exterior;
- `center`: puede ir en el centro.

**Añadir una pieza:**

1. Escribir una función `def mi_pieza(t: Tile)` en `pieces.py` que añada formas con `t.add(shape, "s"|"f")`. Usa `t.circle` para círculos que no se deformen, `t.size` para saber cuánto sitio hay y `t.d` para el nivel de detalle.
2. Registrarla en `PIECES` con `_p(id, nombre, fn, papeles, aspecto, spill, min_h)`.
3. Añadirla con un peso a uno o varios estilos.

## Reglas de diseño (calidad de impresión)

- **Simetría.** Las formas rellenas (`f`) quedan dentro de `u` ∈ [0, 1]. Lo que cruza el borde de la baldosa va solo en línea (`s`), porque la repetición lo completa.
- **Nada de tangencias.** Dos curvas que casi se tocan dejan rendijas imposibles de colorear. Hay que separar las formas de los bordes del anillo o cruzarlas claramente.
- **El detalle depende del tamaño.** Cada detalle interior se activa solo si `t.size` lo permite. Si no hay sitio, se omite.
- **Medición.** `raster.py` rasteriza el mandala y cuenta las zonas blancas cerradas. Los tests exigen que con complejidad 1 menos del 6 % sean diminutas (menos de 60 px a 1000 px de ancho).
- **Grosor.** La línea es siempre la de la página (≥ 0,5 pt). El borde exterior no lleva un trazo más fino.
