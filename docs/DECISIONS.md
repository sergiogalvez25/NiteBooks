# Decisiones de implementación

Decisiones no cubiertas (o ajustadas) por el briefing. Cada entrada: qué se decidió y por qué.

## Entorno y stack
- **Python 3.10 en lugar de 3.12.** El equipo solo tiene Python 3.10 instalado. El backend es compatible con Python ≥ 3.10, así que no se instala nada en el sistema. Con Python 3.12 funcionaría igual (`npm run setup` usa el `python` del PATH o la variable `PYTHON`).
- **Versiones fijadas a líneas estables**: Electron 36, electron-vite 3, Vite 6, React 18 (react-konva 18 exige React 18), Tailwind 3.4 y Vitest 3. Las versiones mayores más recientes (Vite 8, React 19 y Tailwind 4) aportaban poco y suponían más riesgo de incompatibilidades entre plugins.
- **shadcn/ui escrito a mano.** La CLI de shadcn es interactiva y depende de la red. Los componentes de `app/src/components/ui/` siguen el mismo patrón (Radix + Tailwind + cva) y quedan en el repo, como recomienda shadcn.
- **Toasts con `sonner`**: es el componente de toast que recomienda shadcn.
- **La raíz del repo es la raíz del monorepo** (`d:\Nite_Books`), no una carpeta `estudio-libros/`.
- **Scripts en Node (`scripts/*.mjs`)** en vez de PowerShell, para que `npm run …` funcione igual en PowerShell, cmd o Git Bash.
- **El backend se lanza con `python -m app --port N`**, con uvicorn por código. Así el empaquetado con PyInstaller es directo.
- **Variables de entorno para tests**: `ESTUDIO_USER_DATA` (ajustes), `ESTUDIO_LIBRARY_DIR` (biblioteca) y `ESTUDIO_E2E` (no roba el foco). Los e2e usan carpetas temporales y nunca tocan la biblioteca real.

## Datos
- **La biblioteca la gestiona el proceso principal de Electron** (Node `fs`) por IPC. El backend Python es *stateless*: recibe por petición los datos que necesita (palabras, pistas, rutas de imagen). Así no hay dos escritores sobre `book.json`.
- **Escritura atómica** (archivo temporal + `rename`) para `book.json` y `library.json`. Si `library.json` falta o está corrupto, se reconstruye escaneando `books/` y `trash/`.
- **Papelera**: `trash/<id>` dentro de la biblioteca. Se puede restaurar o eliminar definitivamente.
- **Recursos de usuario**: los recursos incluidos (`resources/`) se copian la primera vez a `<biblioteca>/resources/`, donde el usuario los edita. `.seeded.json` registra lo copiado para no resucitar archivos que el usuario borró.
- **Protocolo `estudio://`** (privilegiado) para servir fuentes, SVG e imágenes de la biblioteca al renderer y a la ventana de impresión: `estudio://res/…` y `estudio://book/<id>/…`.
- **Las coordenadas de los elementos son relativas al origen del área útil (live area)**, no al borde de la página. Así, al alternarse el medianil entre pares e impares o al reordenar páginas, el contenido sigue dentro de los márgenes. El elemento principal («Contenido») tiene `autoFit` y ocupa el área de contenido hasta que el usuario lo mueve o lo redimensiona.
- **Márgenes medidos desde el borde de la página PDF** (con sangrado, desde el borde del sangrado). Esto encaja con la tabla de KDP: 0,375" con sangrado = 0,125" de sangrado + 0,25".
- **Número de página = índice físico** de la página en el PDF. El ajuste «Empezar a numerar en la página N» oculta el número en las páginas anteriores, sin renumerar. Las páginas en blanco y los reversos no llevan número.
- **Varios puzzles por página**: el plan cuenta *puzzles*, no páginas. Una página con 2 sudokus se titula «Sudokus nº 3–4» y cada puzzle lleva su número pequeño.
- **Esquema v1 con migración desde v0** (documentos sin `schemaVersion`). Un libro con una versión de esquema más nueva que la de la app se rechaza con un mensaje claro.

## Editor
- **Undo/redo por página** con una pila propia en el store (máx. 100 pasos), en vez del middleware `zundo`: el historial tiene que ir por página y `zundo` es global. Los cambios de formato, plan y ficha no entran en el historial (no son «de página»).
- **Lienzo híbrido**: el contenido se dibuja con los mismos componentes SVG que la exportación (WYSIWYG) y encima va un `Stage` de react-konva con rectángulos transparentes para seleccionar, mover, redimensionar y rotar. Así nunca hay dos implementaciones del render.
- **El plan se aplica al momento** (sin botón «Aplicar»). Si un cambio va a borrar páginas con contenido generado, se pide confirmación.
- **Las páginas extra nacen como «generadas»** (no necesitan generador), pero hay que confirmarlas en el paso 4 igual que el resto.
- **Miniatura del dashboard**: `thumb.png` se genera rasterizando el SVG de la página más representativa (unos segundos después de editar). Si se importa una portada, la portada tiene prioridad. En la miniatura las fuentes web pueden salir con la fuente de respaldo (limitación de SVG→canvas); no afecta a los PDF.

## Pasatiempos
- **El backend no lee los recursos**: el frontend le envía las palabras, las pistas o la lista de SVG. Si una página no tiene lista elegida, se va **rotando entre las listas** (o diccionarios) según el número del puzzle, para dar variedad sin configurar nada.
- **Semilla por puzzle**: con varios puzzles por página, cada uno usa `seed + i·104729`.
- **Sudoku**: la técnica exigida solo se garantiza en 9×9; en 4×4 y 6×6 la dificultad se gradúa solo por pistas (con singles basta para resolverlos todos).
- **Autodefinido**: con un diccionario pequeño no es viable el autodefinido «denso» clásico (toda letra cruzada dos veces). Se permite que una letra pertenezca a una sola palabra, siempre que no quede aislada. Las casillas que no definen ninguna palabra se dibujan como bloques negros. Se generan 3 rejillas válidas y se elige la de menos bloques; nunca se corta por tiempo, para conservar el determinismo.
- **Kakuro**: las casillas negras van en gris oscuro (#4a4a4a) para gastar menos tinta, con los números en blanco.
- **Diferencias**: la escena mide 1000×620 unidades. Umbrales de visibilidad: objetos ≥ 80 u, desplazamientos ≥ 180 u, cambios de tamaño ×1,4 o ×0,7, cambios de color de al menos 2 escalones de gris y volteo solo en dibujos asimétricos. La solución marca la posición en el dibujo B (y, en «mover», también la original con línea discontinua).
- **Dibujos SVG incluidos**: hechos para esta app (CC0) por `scripts/build_svg_assets.py`. El cuerpo va relleno con `currentColor` para poder cambiar el color.

## Caligrafía
- **La maquetación de filas va en el frontend** (`lib/handwriting.ts`, función pura con medición inyectada), porque depende de las métricas reales de la fuente en el navegador. El backend (`generators/handwriting`) solo elige el contenido de forma determinista (letra por ficha, sílabas automáticas, muestra de palabras de una lista).
- **Contenido automático**: con el contenido vacío, cada ficha de letras toma la letra siguiente del abecedario (con Ñ) según su número, y las sílabas rotan por consonantes. Un libro nuevo sale variado sin escribir nada.
- **Instancias estáticas de las fuentes variables** (`scripts/instance_fonts.py`): Chromium incrusta las fuentes variables como Type 3 sin nombre. El texto punteado de las copias (trazo con `stroke-dasharray`) también sale como glifos Type 3, que siguen siendo vectoriales e incrustados; el validador lo indica como aviso informativo.
- **Pautas en gris** (no en color) para que valgan en interiores en blanco y negro; la banda de la altura x de la pauta Montessori va sombreada muy suave (#f3f3f3).
- **No se usa ningún nombre comercial** de cuadernos de caligrafía.

## Colorear
- **Cerrar huecos** = dilatación de radio r + erosión de radio r/2. Un *closing* clásico no une extremos de líneas finas; esta variante une huecos de hasta ~1,5·r a cambio de engrosar ligeramente la línea (bien para colorear). Se avisa en la interfaz.
- **Desenfoque gaussiano 3×3 en lugar de mediana** antes del umbral: la mediana borraba las líneas de 1 px.
- **Resolución de trabajo**: el lado mayor se limita a 2400 px para la limpieza y a 1600 px para vectorizar (potracer es Python puro: entre unos segundos y un minuto según la imagen).
- **La pregunta de IA es un sí/no obligatorio** (no una casilla que se puede pasar por alto): sin respuesta no se puede aplicar la limpieza ni generar la página. `containsAI` se recalcula a partir del contenido generado vigente.
- **El resultado de la importación** se guarda en `books/<id>/assets/` (SVG o PNG) junto al original; «Regenerar» vuelve a procesar el original con los parámetros actuales.
- **Costura de pruebas**: con `ESTUDIO_E2E`, el IPC `test:setNextOpenFile` permite a los e2e responder al diálogo nativo «Abrir archivo». No existe fuera de las pruebas.

## Léxico (palabras y pistas)
- **Fuentes revisadas**: Wikidata y Wikidata Lexemes (CC0), WordNet MCR 3.0 (CC BY 3.0), Hunspell RLA-ES y frecuencias de FrequencyWords (solo como herramientas internas), Tatoeba (CC BY 2.0 FR). **Descartadas**: Wikcionario (CC BY-SA obligaría a licenciar el libro igual), EsPal, SUBTLEX, PAROLE y la RAE.
- **Curación manual**: los datos en bruto traían ruido (polisemia, palabras en inglés, vulgarismos, pistas torpes traducidas a máquina). Las fuentes se usan para proponer candidatos; la selección final y **todas las pistas son originales** (CC0 de NiteBooks).
- **Origen editable**: `data/lexicon/*.tsv` (`palabra|nivel|pista corta|pista larga…`). `scripts/build_lexicon.py` valida (longitudes, pista que contiene la raíz de la respuesta) y genera `resources/lexicon/*.json`. El léxico es de solo lectura y se actualiza con la app; las listas propias del usuario siguen en Recursos.
- **Niveles**: 1 fácil (vocabulario común, apto para niños), 2 medio, 3 difícil. Pista corta ≤ 22 caracteres (autodefinidos) y pista larga ≤ 60 (crucigramas).
- **Sin repeticiones**: `<biblioteca>/usage.json` registra las palabras y pistas que usa cada página. Los generadores eligen primero lo no usado (por tramos de uso; el orden dentro de cada tramo depende de la semilla). Cuenta también el propio libro, para que no se repita a sí mismo. Al borrar un libro definitivamente, se elimina su uso.
- **Autodefinidos**: se rellenan siempre con todo el léxico (necesitan muchas palabras cortas); el tema elegido solo se suma.
- **Temas repartidos en varios archivos**: `animales-2.tsv` y similares amplían el tema con la cabecera `# theme: <id>`; el script los fusiona. Solo se admiten palabras sueltas (sin espacios).
- **Frases de Tatoeba** (`resources/phrases/tatoeba-es.json`, CC BY 2.0 FR): solo 37 frases en español son CC0, así que se usa la licencia CC BY y se acredita en la página de copyright de forma automática cuando el libro usa alguna. Filtro (`scripts/select_tatoeba_phrases.py`): de 3 a 7 palabras y ≤ 38 caracteres; sin cifras, comillas ni nombres propios (detectados en el propio corpus); empieza sin negación; todas las palabras entre las 12.000 más frecuentes; al menos un sustantivo concreto del léxico; lista de bloqueo por raíces (violencia, alcohol, sexo, religión, política, enfermedad…). Después, revisión manual de palabras sensibles (10 descartadas a mano). Se guarda el id de cada frase para poder rastrearla. Nivel 1: ≤ 4 palabras y ≤ 22 caracteres; nivel 2: ≤ 5 y ≤ 30; nivel 3: el resto.
- **Uso de frases**: se registran por su texto en el apartado de pistas de `usage.json` (no hace falta otro formato). Las frases escritas por el usuario siempre tienen prioridad.

## Diseño y plantillas
- **`format.design`** (estilo del título, adornos, fondo, color del título) amplía el formato sin cambiar la versión del esquema: los libros antiguos reciben valores neutros al abrirse y se ven igual.
- **Paleta con papeles fijos**: [tinta, acento, acento 2, claro]. En blanco y negro cada color se convierte a su gris (luminancia), así una plantilla de color también sirve para un interior en B/N. El color del título se oscurece hasta tener contraste ≥ 3:1 sobre blanco, y el texto sobre cintas y píldoras elige blanco o tinta según el contraste.
- **Nada decorativo encima del contenido**: los adornos van en las esquinas del marco y junto al título, y los fondos solo tiñen la banda del título o el borde («tarjeta» blanca bajo el contenido). `framePad` reserva el espacio que ocupa cada marco o adorno, y los contenidos con `autoFit` se recolocan solos al cambiar de plantilla.
- **44 plantillas incluidas** (`scripts/build_templates.py` → `resources/templates.json`, con `builtin: true`): 20 aptas para pasatiempos, 20 para caligrafía y 25 para colorear (algunas sirven para varios tipos). Cada una añade su paleta a Recursos. No tocan el tamaño, el sangrado ni los márgenes. Las plantillas propias del usuario siguen restaurando el formato completo.
- **En libros de colorear**, una plantilla no activa la cabecera (los dibujos no suelen tener título), y una cabecera sin texto no dibuja nada.
- **Galería con vista previa real**: genera una sola página de muestra por tipo (sopa de letras, ficha de palabras y mandala) y dibuja con ella la portadilla y una página de cada plantilla. Tiene un conmutador Color / Blanco y negro, y el modo elegido es el que se aplica.
- **12 fuentes nuevas** (OFL, Google Fonts): Baloo 2, Comfortaa, Quicksand, Playfair Display, Caveat, Cinzel, Amatic SC, Patrick Hand, Pacifico, Righteous, Sniglet y Bubblegum Sans. Las variables se instancian a Regular y Bold estáticas (`scripts/add_template_fonts.py`) para que el PDF no use Type 3. Todas tienen ñ, tildes y ¿¡.

## Portada generada (KDP)
- **Portada completa en un solo PDF** (destino de exportación `cover`): sangrado + contraportada + lomo + portada + sangrado, con el ancho de lomo de `coverDimensions` (páginas × grosor del papel). Se exporta después del interior, para usar el número final de páginas.
- **Siempre a color**: KDP imprime las portadas en color, así que usan la paleta real aunque el interior sea en B/N.
- **Cifras nuevas en `kdpSpecs`/`kdp_specs.py`** (con test de sincronía; VERIFICAR): zona segura 0,125", texto en el lomo desde 100 páginas y a 0,0625" de los pliegues, zona de código de barras de 2 × 1,2" a 0,25" de los bordes, abajo a la derecha de la contraportada. Esa zona queda en blanco.
- **6 composiciones** (banda, marco, diagonal, medallón, franjas, arco) × 3 fondos (claro, color, oscuro). Cada plantilla trae la suya (`cover` en `templates.json`). La imagen de portada es una vista previa real del interior: el contenido se maqueta a su tamaño real y se reduce a escala, como se imprime. También puede usarse una imagen importada, o solo adornos.
- **Textos automáticos**: distintivo («22 pasatiempos»), puntos de la contraportada (contenido, soluciones, letra grande, formato) y texto (la descripción KDP), todo editable.
- Si la portada está activada, la miniatura del libro en la biblioteca es su portada.

## Fast Books
- **Formato JSON `fastbook/1`** (guía en `resources/fastbooks/guia-fastbook.md`): JSON para que lo escriba un asistente sin ambigüedad; se tolera un bloque ```json pegado de un chat.
- **Mismo camino que el editor**: el libro se crea con el plan y `buildPages`, y cada página se genera con los generadores registrados de `editor/kinds`. Así un Fast Book es un libro normal (páginas «generadas», sin confirmar) que se revisa en el editor.
- **Variación por página** con `{cycle}` y `{progression}` en cualquier parámetro, también anidado. Las secciones del mismo tipo se encadenan en orden (por ejemplo, letras y después sílabas).
- **Validación en español** con errores (bloquean) y avisos: tamaño, plantilla, temas, valores de cada parámetro, `perPage` coherente, mínimo de 24 páginas, temas que se quedarían sin palabras.
- **Sin repeticiones**: el generador de sopas y el de caligrafía respetan el orden de las palabras que envía la app (`ordered`); antes las barajaban y podían usar palabras ya gastadas habiendo otras libres.
- **Semilla opcional** (`seed`): misma semilla, mismos rompecabezas.
- **Secuencias automáticas por sección**: en caligrafía, las letras y sílabas automáticas empiezan de nuevo en cada sección (`params.autoIndex`), para que el abecedario empiece por la «a» aunque antes haya fichas de trazos.
- **Catálogo del usuario y archivados**: se guardan en `<biblioteca>/resources/fastbooks.json` (`{archived, books}`), junto a los demás recursos, así se copian con la biblioteca. Al generar un libro del catálogo (en lote o desde el panel) se archiva solo; archivar es reversible («Mostrar archivados» → Restaurar). Al eliminar un libro subido no se borran los libros ya generados con él.
- **Subida de JSON**: acepta un libro, una lista o `{books: […]}`. Cada libro se valida por separado: los válidos se añaden y los demás se listan con su error.
- **Catálogo de ejemplo**: se genera desde `scripts/build_catalog.py`, que comprueba los límites de KDP (7 palabras clave de ≤ 50 caracteres) y de Etsy (13 etiquetas de ≤ 20). Se deja el autor vacío para que el usuario ponga su marca. Los libros de Navidad usan listas de palabras y frases escritas para ellos, porque el léxico no tiene tema navideño. Colorear se limita a mandalas y patrones (sin ilustraciones), con enfoques concretos para no competir con el «mandala genérico».

## Exportación
- **Carpeta legible**: los archivos van a `<biblioteca>/Exportados/<Título>/` con nombres como «Título - Interior KDP (8.5x11).pdf» (antes iban a `books/<id>/exports`, difícil de encontrar). Un archivo oculto `.nitebooks-libro.json` indica qué libro es dueño de la carpeta; si dos libros tienen el mismo título, el segundo usa «Título (2)». «Abrir carpeta» abre la del libro, y el Dashboard tiene «Carpeta de exportados».
- **PDF por ventana oculta + `printToPDF`** con `preferCSSPageSize` y `@page { size: W pt H pt; margin: 0 }`. La ventana avisa con `print:ready` cuando las fuentes (`document.fonts.load`) y los recursos (contador de cargas pendientes) están listos.
- **Imprimible A4/Carta**: la página de diseño (tamaño trim, sin sangrado) se reescala de manera uniforme (≤ 100 %) y se centra en el papel. Los márgenes se vuelven simétricos manteniendo el mismo ancho y alto de área útil, así la maquetación es idéntica. La numeración se recalcula según las páginas incluidas.
- **«A una cara» en el imprimible** = quitar reversos y páginas en blanco (pensado para impresoras domésticas). En el PDF de KDP, la opción equivalente del paso 1 *añade* los reversos.
- **Validación**: tolerancia de ±0,75 pt en el tamaño de página (Chromium redondea a micras). Las fuentes Type 3 cuentan como incrustadas. Si el backend no está disponible, la exportación se completa con el aviso «No se pudo validar».
- **Ficha .txt en UTF-8 con BOM y saltos CRLF**, para que el Bloc de notas de Windows la abra bien.

## Imprimibles y material de venta
- **Imprimibles (A4/Carta)**: por defecto llevan la portada como primera hoja y, al final, una hoja de agradecimiento con las condiciones de uso personal. El interior KDP nunca lleva portada (va en su propio PDF).
- **Imágenes de venta**: se componen con las mismas piezas SVG del libro y se convierten a PNG con las fuentes incrustadas como data URL (una imagen SVG no puede cargar fuentes externas). Las fotos para Etsy usan 2700 × 2025 (4:3) y el banner A+ de Amazon, 970 × 600.

## Empaquetado
- **Temporales del instalador junto al destino** (`app/build/installer.nsh`): el instalador estándar copia el paquete a %TEMP% y lo descomprime allí entero (más de 600 MB en C:), y al actualizar el desinstalador antiguo mueve la app vieja a %TEMP%. Con C: lleno ambos fallaban, aunque se instalase en otra unidad. Ahora el instalador usa `<destino>-instalando` y el desinstalador `<destino>-desinstalando`, en la misma unidad, para que mover sea renombrar. Tienen que estar **fuera** de la carpeta de destino: la 1.1.0 la puso dentro (`.instalando`) y al actualizar el desinstalador antiguo la vaciaba. Probado con una app de prueba de otro `appId`: instalar, actualizar y desinstalar, con C: < 2 MB. Desde la 1.1.0 no se puede actualizar automáticamente si C: está lleno (su desinstalador usa %TEMP%): hay que desinstalarla antes.
- **PyInstaller en modo carpeta** (no un solo archivo): arranca más rápido y evita descomprimir 160 MB en cada inicio. Sin consola (`console=False`); el punto de entrada redirige stdout y stderr a `devnull` porque en ese modo son `None`.
- **`freeze.py` parchea `dis._get_const_info`** solo con Python 3.10.0 (fallo conocido que rompe PyInstaller); no toca el Python del sistema.
- **electron-builder**: NSIS x64 por usuario, con elección de carpeta. Los recursos incluidos y el backend congelado van como `extraResources` (`resources/` y `backend/estudio-backend/`). `node_modules` se excluye del asar porque el renderer ya va empaquetado por Vite y el proceso principal solo usa Electron y Node. Sin firma de código ni icono propio (pendiente).
- **Prueba de la app empaquetada sobre `win-unpacked`** en vez de ejecutar el instalador, para no modificar el sistema durante el desarrollo.

## Publicaciones (planificador de Pinterest)
- **Solo planificación, sin API de Pinterest**: la sección simula tableros, pines y calendario. No publica nada; para subir en bloque exporta el CSV de subida masiva de Pinterest (Title, Media URL, Pinterest board, Thumbnail, Description, Link, Publish date, Keywords). Como Pinterest pide en «Media URL» una dirección pública, el CSV pone el nombre del archivo de imagen para saber cuál subir.
- **Datos en `<biblioteca>/resources/publications.json`** (`{version, boards, pins}`), como los demás recursos, para que se copien con la biblioteca. La lógica pura vive en `app/src/lib/publications.ts` (con tests) y el estado en un store de zustand.
- **Imágenes de los pines = imágenes de venta exportadas**: se buscan en `Exportados/<carpeta>/Imágenes` identificando la carpeta por su `.nitebooks-libro.json` (nunca se crean carpetas) y se sirven con el protocolo `estudio://export/…`. Un pin guarda el nombre del archivo, no la ruta, así sigue funcionando si se vuelve a exportar. Sin imagen se usa la miniatura del libro.
- **Tres imágenes verticales 2:3 (1000 × 1500)** en el material de venta («Pinterest 1 Portada», «Pinterest 2 Interior», «Pinterest 3 Qué incluye»), el formato que recomienda Pinterest.
- **Formato `pinterest/1`** (guía en `resources/publicaciones/guia-pinterest.md`): tableros que se emparejan por nombre (si no existen se crean), pines que enlazan libros por id o título, y una regla `schedule` (inicio, cada N días, horas y días de la semana) que fecha los pines sin fecha sin pisar los ya programados. Subir el mismo archivo dos veces no duplica pines (mismo tablero, título y fecha).
- **Planes de las series** en `resources/publicaciones/planes/*.json`, generados por `scripts/build_pin_plans.py`, que comprueba los límites de Pinterest (título 100, descripción 500, texto alternativo 500 y nombre de tablero 50). Se incluyen en la app con `import.meta.glob` y se cargan desde «Planes de las series». Los enlaces se dejan vacíos, con una nota, hasta que el libro esté publicado.

## Dibujos navideños para colorear
- **Generador propio (`christmas`), sin IA ni imágenes externas**: 14 motivos (árbol, muñeco de nieve, regalos, bolas, bastones, campanas, copo, calcetín, estrella, casita de jengibre, corona, velas, galleta y taza) dibujados con formas geométricas y curvas de Bézier. La semilla cambia los detalles (adornos, decoraciones, posición de la nieve) y la complejidad (1–5) añade guirnaldas, decoraciones interiores (rayas, puntos, zigzags), suelo nevado, nieve cayendo y un marco.
- **Estilos por trazo** (`styles`: `s` solo línea, `f` relleno blanco + línea, `u` unión): así las formas de delante tapan a las de detrás (como en un dibujo a mano) y las piezas de una misma silueta (galleta, copo, bastón) se dibujan con un solo contorno exterior, con una línea doble por detrás y el relleno blanco encima. Los mandalas y patrones antiguos no llevan `styles` y se dibujan igual que antes.
- En Fast Books se usa con `"source": "christmas"` y `"christmas": { "motif", "complexity", "background" }`. `motif: "auto"` lo elige la semilla, pero para no repetir es mejor un `cycle` con los motivos.

## Series de libros
- **Guía de las series** en `resources/fastbooks/series/GUIA-SERIES.md`, con los JSON de cada volumen en la misma carpeta. Los generan `scripts/build_series.py` (sopas, Mente Activa y Mini Genios: reparte las palabras sin repetir dentro de cada libro) y `scripts/build_series_extra.py` (sudokus, mandalas y Navidad).
- **Coherencia de serie**: los volúmenes comparten plantilla, composición de portada y textos, y cambian la paleta (`format.overrides`) y la dificultad.
- **Libros para colorear con el interior en B/N y a una cara** (reverso en blanco): es lo habitual y abarata mucho la impresión; la portada sale siempre a color. Las series de pasatiempos van con el interior a color, porque se pidieron «con color»; la guía explica cómo pasarlas a B/N.
- **Crucigramas con palabras propias por página** (`entries`): se hizo así cuando el generador automático repetía las palabras más largas del tema. Ya está corregido (ver «Crucigramas sin palabras repetidas»).

## Crucigramas sin palabras repetidas

- **Causa del fallo**: la app enviaba las pistas ordenadas de menos a más usadas, pero el generador las reordenaba por longitud y siempre arrancaba con las más largas del tema (NUTRICIONISTA salía en 32 de 70 crucigramas).
- **Uso por palabra**: cada entrada lleva `uses`, el número de páginas de la biblioteca que ya usan la palabra. Al regenerar una página no cuentan sus propias palabras.
- **Generador**: trabaja con un grupo de las palabras menos usadas (al menos 3 veces las pedidas, mínimo 30). Dentro del grupo coloca primero las largas, que forman el esqueleto, y deja al final las ya usadas. Solo amplía el grupo, que puede incluir palabras usadas, si no consigue cruzar las pedidas. Entre intentos con las mismas palabras colocadas, elige el que repite menos.
- **Varios crucigramas por página**: cada uno evita las palabras de los anteriores.
- **Resultado** (simulación de 70 crucigramas con todo el léxico): antes 84 palabras repetidas y un máximo de 32 apariciones; ahora 840 palabras distintas sin ninguna repetida.
- **Visibilidad**: el formulario del crucigrama muestra qué palabras de la página salen en otros crucigramas (páginas de este libro y páginas de otros libros). La comprobación previa a exportar añade el aviso «Palabras repetidas en los crucigramas» con las más repetidas y sus páginas. Es un aviso, no bloquea la exportación.
- Los libros ya generados no cambian solos: hay que regenerar sus crucigramas.

## Mandalas por estilos
- **Motor nuevo por anillos y piezas** (`backend/app/generators/coloring/mandalas/`): cada pieza se dibuja en una baldosa recta y se curva sobre el anillo, así cualquier cenefa (greca, cadena, escamas…) sirve en cualquier radio. Hay 45 piezas y 9 estilos en `resources/mandalas/estilos.json`. Guía: `resources/mandalas/GUIA-MANDALAS.md`.
- **Compatibilidad**: los libros existentes no tienen `mandala.style` y siguen con el generador clásico. Las páginas nuevas usan «Variado» por defecto. «Clásico» sigue disponible en el selector.
- **Salida por grupos con rotación** (`groups: [{paths, styles, rot}]`) en vez de repetir cada trazado: archivos 10–20 veces más pequeños. El visor los repite con `rotate()`.
- **El catálogo de estilos viaja con la petición** (`styleDefs`): la app lo empaqueta al compilar y el backend empaquetado no necesita archivos de recursos. En desarrollo y tests, el backend lee el JSON del repo.
- **Variedad entre páginas y libros** con el registro de uso (cubo de pistas): `mandala-style:<id>` y `mandala:<pieza>`. «Variado» recorre los estilos según el número de página.
- **Control de calidad automático**: rasterizado con OpenCV y recuento de zonas cerradas demasiado pequeñas para colorear. Las piezas omiten detalles si no caben.

## Marcas de tienda y archivo
- **«Subido a KDP» y «Subido a Etsy» se guardan en el libro** (`book.publishing = {kdp, etsy}`, con la fecha en que se marcó) y se copian al índice `library.json` para filtrar sin abrir cada libro. Son campos opcionales: los libros antiguos no necesitan migración.
- **Archivar no es borrar**: `book.archivedAt` saca el libro de la cuadrícula principal, pero se queda en `books/`. Así sigue contando en el registro de uso, que evita repetir palabras entre libros, y en Publicaciones. Se ve con el botón «Archivados» de la barra de filtros.
- **Las marcas no cambian «Modificado»** (`library.setMarks` escribe sin tocar `updatedAt`): marcar un libro como publicado no es editarlo.
- **Al duplicar un libro, la copia empieza sin marcas.**
- **Archivados por series**: el índice guarda `series` y `volume` (de la ficha KDP). Los índices antiguos que no los tienen se reconstruyen una vez al leerlos. En la vista de Archivados, la serie es el título de cada grupo y la etiqueta «Archivado» de la tarjeta sobra.

## Exportar publicaciones de Pinterest
- **Una carpeta por pin**, en `Exportados/Pinterest/<tablero>/<AAAA-MM-DD HH.mm - título>`: el nombre empieza por la fecha para que el explorador las ordene como el calendario. Los caracteres que Windows no admite se quitan.
- **Imágenes**: la del pin va primero (`1 Imagen del pin - …`). Las otras imágenes verticales `Pinterest *` del libro se añaden como alternativas. Si el pin no tiene imagen, se usa `Pinterest 1 Portada.png`.
- **`Publicación.txt` en UTF-8 con BOM y saltos CRLF**, para que el Bloc de notas lo abra bien. Incluye la descripción con los hashtags ya unida y avisa si así supera los 500 caracteres de Pinterest.
- **El proceso principal solo copia imágenes que estén dentro de `Exportados`** y rechaza nombres de carpeta no válidos.
- **Calendario reorganizado (10-12-2026)** solo con los libros marcados como subidos a Etsy o KDP. El calendario anterior se guardó como `resources/publications.antes-2026-12-10.json` en la biblioteca.

## Enlaces de tienda, pines publicados y sugerencias
- **El enlace va en el libro, no en cada pin**: al marcar «Subido a Etsy» o «Subido a KDP» se abre una ventana para pegar el enlace (`book.publishing.links`), que también se copia al índice. Un pin con el enlace vacío usa el del libro (primero Etsy y, si no hay, KDP) en la tarjeta, el CSV, el contador «sin enlace» y el `Publicación.txt`. Así, si cambia el enlace del libro, cambian todos sus pines.
- **Marcar un pin como publicado** es un círculo en el chip del calendario y en la lista. Al quitar la marca, el pin vuelve a «Programada» si tiene fecha o a «Lista» si no la tiene.
- **Las sugerencias son deterministas y locales** (`lib/pinSuggestions.ts`), escritas a partir de la ficha, el contenido y las imágenes de venta de cada libro, sin llamar a ninguna IA. Por libro se proponen pines de portada, interior, «qué incluye / regalo» y montaje (si existe `Montaje del libro.png`). Se añade un pin de presentación cuando se eligen 2 o más volúmenes de una serie.
- **Tableros**: uno por serie y tipo, más tableros temáticos y de regalo por público. Si ya existe un tablero con ese nombre, los pines van a él. Los pines que repiten libro e imagen de otro existente salen desmarcados.

## Publicaciones por tablero entero y espacio en disco
- **La unidad del calendario es la publicación de un tablero** (todos los pines de un tablero con la misma fecha, `lib/boardPosts.ts`): el usuario sube cada tablero entero de una vez. No hay un campo nuevo en los datos: se agrupa por tablero y día, así los planes `pinterest/1` y los pines siguen igual. Arrastrar un recuadro mueve todos sus pines; el check los marca todos como publicados.
- **«Un tablero por día»** reorganiza los pines programados sin publicar: cada tablero va a un solo día, en el orden de su primer pin pendiente, saltando los días que ya tienen algo publicado. Los publicados y los que no tienen fecha no se mueven. Las sugerencias también se programan así (un tablero cada N días).
- **Exportación en `<biblioteca>/Pinterest/<fecha> - <tablero>/`** (fuera de `Exportados`, que es de los libros): una imagen por pin, numerada en el orden de publicación (`01 - título.png`), y un único `Publicaciones.txt` con todos los pines. Ya no se copian las imágenes alternativas, para ocupar menos.
- **Liberar espacio** borra la carpeta exportada de una publicación (desde su ventana o «Exportar → Liberar espacio de lo ya publicado», que también borra la antigua `Exportados/Pinterest`). El proceso principal solo borra carpetas con nombre válido dentro de `Pinterest`.
- **Medidor de la carpeta NiteBooks** en la barra lateral: tamaño total por partes (Exportados, Pinterest, libros, papelera y otros) y espacio libre del disco (`fs.statfs`). Se recalcula al cambiar de sección, al volver a la ventana y después de exportar o liberar.

- **Paso al calendario** con el importador de planes `pinterest/1`: ocupa los huecos libres desde la fecha elegida (1, 2 o 3 pines al día, alternando libros) o entran como ideas sin fecha.
