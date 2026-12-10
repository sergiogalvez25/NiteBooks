# Progreso

## Estado por fases

| Fase | Estado | Tests |
|---|---|---|
| 0. Base | ✅ Completa | pytest `/health`; e2e: la app abre y el backend responde |
| 1. Datos y Dashboard | ✅ Completa | Vitest: modelo, migraciones y plan; e2e: crear, duplicar, eliminar/restaurar, secciones y ajustes |
| 2. Editor común | ✅ Completa | Vitest: specs KDP, márgenes/geometría, plan, imán, calidad y comprobación previa; e2e: recorrer el wizard con páginas vacías |
| 3. Exportación | ✅ Completa | pytest: validador PDF (páginas, tamaños, fuentes incrustadas) y specs espejo; e2e: exportar un libro de 24 páginas (KDP + A4 + Carta + ficha) y validarlo |
| 4. Pasatiempos | ✅ Completa | pytest: validez de los 7 generadores con muchas semillas (unicidad, sumas, caminos, numeración, diferencias), determinismo y API; e2e: libro mixto completo exportado y gestor de listas |
| 5. Caligrafía | ✅ Completa | Vitest: maquetación de filas, pautas y trazos; pytest: contenido de las fichas e inspección de fuentes; e2e: libro de caligrafía exportado con la fuente incrustada |
| 6. Colorear | ✅ Completa | pytest: limpieza con imágenes sintéticas (umbral, manchas, huecos, grosor, vectorización, transparencia, rutas con tildes), mandalas y patrones; e2e: libro de colorear exportado con imagen importada marcada como IA |
| 7. Pulido | ✅ Completa | Batería completa en verde: 320 pytest, 57 Vitest y 9 e2e; typecheck limpio |
| 8. Empaquetado (opcional) | ✅ Completa | Backend congelado probado (health, generación y limpieza); e2e de la app empaquetada (`win-unpacked`): arranca, lanza el backend y genera una página |

## Fase 0: Base
- Monorepo: `app/` (Electron + electron-vite + React + TS + Tailwind) y `backend/` (FastAPI).
- Electron lanza el backend (`backend/.venv`) en un puerto libre, espera a `/health` y avisa al renderer. Si el proceso cae, reintenta hasta 5 veces y después muestra un aviso con el botón «Reintentar».
- Scripts: `npm run setup`, `npm run dev` y `npm test` (más `test:py`, `test:unit` y `test:e2e`).

## Fase 1: Datos y Dashboard
- Biblioteca en disco (`books/<id>/book.json`, `assets/`, `exports/`, `thumb.png` y `library.json`) con escritura atómica y reconstrucción del índice.
- Modelo `book.json` v1 con migración desde v0. Papelera recuperable.
- Dashboard: tarjetas con miniatura, tipo, estado, progreso y fecha; búsqueda, filtros por tipo y estado, y ordenación; duplicar, exportar y eliminar; estado vacío.
- Paneles de sección y página de Ajustes (biblioteca, Python, tema, unidades e IA «Próximamente»).

## Fase 2: Editor común
- Wizard de 6 pasos con navegación libre y paso recordado (`wizardStep`).
- Paso 1: recuentos por tipo, puzzles por página, orden por bloques, intercalado o manual (arrastrando), soluciones (al final, tras cada bloque o sin soluciones), páginas extra y, en colorear, impresión a una cara. Contador en vivo con avisos de KDP y medianil mínimo. Si un cambio va a borrar páginas ya generadas, pide confirmación.
- Paso 2: trim KDP o personalizado, sangrado, márgenes con mínimo de KDP (en mm o pulgadas), marco, color, tipografías comerciales, cabecera, pie y números de página; plantillas; vista previa a doble página con guías.
- Paso 3: lista de páginas (miniaturas o lista) con progreso, lienzo con react-konva sobre el SVG (seleccionar, mover, redimensionar, rotar, imán a márgenes, centros y otros elementos, bloqueo), zoom y ajuste a pantalla, guías de margen, zona de contenido, sangrado y medianil, y un panel de parámetros, elemento y sobrescrituras. Generar, regenerar (tres variantes), ajustar, confirmar (pasa a la siguiente pendiente), saltar y anterior. Se pueden añadir texto, imagen, forma y SVG de la biblioteca. Atajos de teclado y panel «?». Avisos de calidad en vivo.
- Paso 4: soluciones (derivadas de los puzzles) y páginas extra con su formulario.
- Paso 5: ficha KDP y Etsy/Gumroad, portada importada y calculadora de lomo; generador de portadas «Próximamente».
- Paso 6: vista general, comprobación previa y exportación (ver la fase 3).
- Undo/redo por página (Ctrl+Z / Ctrl+Y) y autoguardado con indicador.

## Fase 3: Exportación
- PDF interior KDP (tamaño exacto con sangrado opcional, medianil alterno y fuentes incrustadas), con nombre `<titulo>_KDP_interior_<trim>.pdf`.
- PDF imprimible A4 y Carta (márgenes simétricos y escalado a la hoja), con opciones de soluciones y «a una cara».
- Ficha `.txt` y `.json` (KDP + Etsy, con lomo y tamaño de portada).
- Validación automática con pypdf e informe en la interfaz; el libro pasa a «exportado» y queda un historial de exportaciones.

## Fase 4: Pasatiempos
- Generadores deterministas por semilla (backend `generators/puzzles/`), en el orden del briefing:
  - **Sopa de letras**: direcciones configurables, mayúsculas sin tildes conservando la Ñ, relleno según la frecuencia de letras del español, sin apariciones duplicadas por azar y descarte de palabras contenidas en otras.
  - **Sudoku** 4×4, 6×6 y 9×9: solución única y dificultad graduada por pistas y técnicas (singles → parejas/apuntadas → avanzadas).
  - **Laberinto** rectangular o circular (theta), backtracking o Prim, entrada y salida, solución dibujada.
  - **Crucigrama** libre: rejilla conectada, sin palabras accidentales, numeración y pistas.
  - **Kakuro**: solución única, sumas correctas, sin repeticiones; relleno sesgado a sumas extremas y ennegrecimiento de casillas ambiguas.
  - **Autodefinido**: búsqueda en profundidad sobre un trie, con flechas y casillas de pista que definen 1 o 2 palabras; sin letras aisladas ni palabras repetidas.
  - **Encuentra las diferencias**: escena con SVG de Recursos y exactamente N diferencias visibles (quitar, color, mover, voltear y tamaño).
- Soluciones automáticas en miniatura con la numeración de los puzzles; varios puzzles por página; opción «letra grande».
- Botón «Generar pendientes» (en serie, con progreso y opción de detener).
- Recursos incluidos: 22 listas de palabras por tema, 3 diccionarios de pistas (general con más de 400 entradas, animales y comida) y 24 dibujos SVG originales.
- Página Recursos: CRUD, importación y exportación de listas y pistas; fuentes con licencia (importación con lectura de métricas y permiso de incrustación); SVG; paletas y plantillas.

## Fase 5: Caligrafía
- Fuentes OFL verificadas (Playwrite ES, Playwrite ES Guides, Andika, Nunito, Fredoka, Lora, Atkinson Hyperlegible e Inter), con licencia en `resources/fonts/licenses/` y metadatos en `fonts.json`. Las variables se convierten en instancias estáticas para que el PDF lleve TrueType con nombre.
- Ejercicios: trazos de preescritura (líneas, ondas, bucles, zigzag, espirales y arcos), letras (minúscula, mayúscula o ambas; automáticas siguiendo el abecedario), sílabas, palabras (escritas o de una lista), frases y números.
- Pautas Montessori (4 líneas), doble pauta, cuadrícula y una línea, con altura y separación ajustables; tamaño de letra calculado a partir de la altura x de la fuente.
- Fila: modelo en tinta → copias punteadas o en gris (número configurable y desvanecido opcional) → espacio libre; fila vacía final para escribir solo; punto de inicio opcional.
- Los cambios de pauta y estructura se ven al momento; la página de impresión espera a las fuentes antes de maquetar.

## Fase 6: Colorear
- **Mandalas** vectoriales: simetría radial (4–36 ejes), capas concéntricas, motivos (pétalos, hojas, gotas, arcos y puntos), complejidad y grosor de línea (mínimo 0,5 pt).
- **Patrones geométricos**: hexágonos, triángulos, cuadrados, escamas y círculos, con rellenos tipo zentangle (concéntricos, rayas, puntos y estrella), a página completa o dentro de un círculo, corazón, estrella o cuadrado.
- **Importar imagen**: diálogo antes/después con deslizadores (umbral, zona, manchas, grosor mínimo, cerrar huecos) y vectorización con potracer o PNG limpio con aviso de ppp. Pregunta obligatoria «¿Está generada con IA?»; si se responde que sí, el libro queda con `containsAI = true` y la ficha, la comprobación previa, el copyright y la ficha exportada lo recuerdan.
- **A una cara**: reverso en blanco o con patrón suave tras cada dibujo (paso 1).
- Título y frase opcionales por página; marco del formato común.
- **IA conectada (futuro)**: interfaz `ImageProvider` con `DisabledProvider` (y lo mismo para sugerencias de palabras); en Ajustes y en el editor aparece como «Próximamente».

## Fase 7: Pulido
- Revisión visual con capturas en tema claro y oscuro a 1280×800 y 1440×900: stepper sin cortes, barra de herramientas del lienzo adaptable (solo iconos con `aria-label` por debajo de 1536 px), zoom «ajustar a pantalla» corregido y miniaturas del dashboard.
- Paleta aplicable desde Recursos en el paso «Formato»; soluciones por página configurables también en el paso 4.
- Las fuentes variables se sustituyeron por instancias estáticas (PDF con TrueType con nombre).
- README con la instalación y el arranque en PowerShell, tests y problemas frecuentes.

## Fase 8: Empaquetado
- `npm run dist` congela el backend con PyInstaller (`backend/freeze.py` + `estudio-backend.spec`, una carpeta de unos 160 MB) y genera con electron-builder el instalador NSIS x64 `app\dist\NiteBooks-Setup-1.0.0.exe`. La app instalada no necesita Node ni Python.
- `npm run test:packaged` prueba la app empaquetada (`app\dist\win-unpacked`).

---

## Mejoras posteriores
- **Portada propia** como página extra opcional (importada desde el ordenador, a página completa o dentro de márgenes, con avisos de ppp y sangrado y declaración de IA).
- **Léxico NiteBooks**: 35 temas, **3.253 palabras y 6.241 pistas originales** con nivel (fácil, medio o difícil). Temas nuevos: historia, ciencia, lengua, campo, dinero y viajes, cine y televisión, construcción. Más palabras cortas para autodefinidos. Los usan la sopa de letras, el crucigrama, el autodefinido y la caligrafía (palabras).
- **Frases de caligrafía**: 2.690 frases de Tatoeba (CC BY 2.0 FR) filtradas y revisadas, en tres longitudes. Si el ejercicio «Frases» se deja vacío, se eligen solas (las menos usadas en la biblioteca) y la página de copyright añade la atribución.
- **Sin repetir entre libros**: registro de uso de la biblioteca (palabras, pistas y frases) e indicador de cobertura («N palabras · M sin usar»). Hay e2e que lo verifican.
- **Plantillas de diseño**: 44 plantillas listas (20 para pasatiempos, 20 para caligrafía y 25 para colorear) con paleta, tipografías, marco, estilo de título, adornos y número de página. Se eligen en el paso «Formato» con «Elegir plantilla», en una galería con vista previa real, en color o en blanco y negro. Motor de diseño nuevo: 12 marcos, 7 estilos de título, 11 adornos, fondos suaves y números en píldora o círculo de color. 12 fuentes OFL nuevas (20 en total) y 44 paletas nuevas en Recursos.
- **Portada y contraportada generadas** para KDP (con lomo, sangrado y zona de código de barras): cada plantilla trae su composición. Se editan en «Ficha → Portada» y se exportan como «PDF de portada KDP» (validado por tamaño).
- **Fast Books**: sección nueva que lee un archivo `fastbook/1` (ficha, formato, plantilla, plan, secciones con parámetros por página, extras y portada), lo valida y genera el libro completo, que queda en la biblioteca para revisarlo. Incluye guía copiable para pedírselo a Claude, 3 ejemplos y referencia de plantillas y temas.
- Tests tras estas mejoras: 324 pytest, 78 Vitest y 16 e2e en verde.
- **Catálogo listo para vender**: 30 Fast Books (10 por tipo) diseñados a partir de una investigación de mercado de KDP: letra grande para mayores, autodefinidos, sudoku experto, lectoescritura por edades, Bold & Easy, temporada… Cada uno con ficha completa. Se cargan o generan en lote desde Fast Books → Catálogo. Documento: `resources/fastbooks/catalogo/README.md`; validación en `catalog.test.ts`; generación y exportación completas en `e2e/catalog-full.spec.ts` (con `NB_CATALOG=1`).
- Posible siguiente paso: seguir ampliando el léxico (objetivo de 6.000 a 8.000 palabras) por tandas revisadas.
- **Publicaciones**: planificador de Pinterest con tableros, pines (con libro e imagen de venta), calendario mensual con arrastrar y soltar, lista, subida de planes `pinterest/1` con calendarización automática y exportación a JSON y al CSV de Pinterest. Tres imágenes de venta nuevas en vertical 2:3 para pines. Tests: `publications.test.ts` y `e2e/publications.spec.ts`.
- **Dibujos navideños para colorear**: generador nuevo con 14 motivos y 5 niveles de complejidad (origen «Navidad» en las páginas de colorear y en Fast Books). Tests en `test_coloring.py`.
- **Series generadas** (guía en `resources/fastbooks/series/GUIA-SERIES.md`): Sopas de Letras de Colores, Mente Activa, Mini Genios, Hora del Sudoku, Mandalas Serenos y Dibujos de Navidad, con 3 volúmenes cada una (18 libros en la biblioteca). Planes de Pinterest para Mente Activa, Hora del Sudoku, Mandalas Serenos y Dibujos de Navidad.
- **Crucigramas sin repeticiones**: el generador usa primero las palabras menos usadas de la biblioteca (70 crucigramas, 840 palabras distintas sin repetir). El formulario del crucigrama y la comprobación previa a exportar muestran las palabras repetidas y en qué páginas.
- **Mandalas por estilos**: motor nuevo con 45 piezas (pétalos, hojas, plumas, cúpulas, grecas, cadenas, escamas…) curvadas sobre anillos y 9 estilos (Floral, Loto, Geométrico, Sol y estrellas, Celta, Naturaleza, Ornamental, Marroquí y Encaje), más «Variado» y «Clásico». Hay selector de estilo, ejes y anillos en el editor y en Fast Books, y no se repiten estilos ni piezas gracias al registro de uso. Hoja de muestras en `scripts/mandala_sheet.py`, guía en `resources/mandalas/GUIA-MANDALAS.md` y tests en `test_mandala_styles.py` y `mandalaStyles.test.ts`.
- **Tiendas y archivo**: en el menú «⋯» de cada libro se puede marcar «Subido a KDP» o «Subido a Etsy» (aparece una etiqueta en la tarjeta) y archivar o desarchivar. La biblioteca tiene un filtro por tienda, el botón «Archivados (N)» y contadores «En KDP» y «En Etsy». Tests en `bookMarks.test.ts` y `e2e/marks.spec.ts`. La vista de Archivados agrupa los libros por serie, ordenados por volumen y sin etiqueta de archivado.
- **Serie Mundo Mandala** (`s7-mundo-mandala-vol1..3.json`): 3 volúmenes de 40 mandalas, cada uno de un tipo (flores y naturaleza; geometría y estrellas; encajes y ornamentos), que alterna 3 estilos afines y varía las piezas con el registro de uso.
- **Calendario de Pinterest de los libros publicados** (`resources/publicaciones/planes/libros-publicados.json`): 8 tableros y 46 pines, dos al día del 11 de diciembre de 2026 al 2 de enero de 2027, solo con los 14 libros subidos a Etsy y KDP. Cada pin, cada tablero y el menú «Exportar» permiten exportar las publicaciones: una carpeta por pin con sus imágenes y un `Publicación.txt`. Tests en `pinExport.test.ts` y `e2e/pin-export.spec.ts`.
- **Enlaces, pines publicados y sugerencias**: al marcar un libro como subido a Etsy o KDP se guarda su enlace, que usan los pines sin enlace propio y la exportación. Los pines se marcan como publicados desde el calendario y la lista. «Generar sugerencias de publicaciones» elige libros por series, propone tableros y pines (título, descripción, texto alternativo, hashtags, imagen y enlace) editables y pasa al calendario los elegidos. Tests en `pinSuggestions.test.ts`, `e2e/suggest.spec.ts` y `e2e/marks.spec.ts`. Total: 408 pytest, 143 Vitest y 23 e2e en verde.
- **Publicaciones por tablero entero**: el calendario muestra un recuadro por tablero y día (se arrastra, se marca como publicado y se abre para ver sus pines). «Un tablero por día» reorganiza lo pendiente. Exportar crea `NiteBooks/Pinterest/<fecha> - <tablero>` con una imagen por pin y un único `Publicaciones.txt`. «Liberar espacio» borra la carpeta de lo ya publicado. La barra lateral muestra cuánto ocupa la carpeta NiteBooks. Tests en `pinExport.test.ts` y `e2e/pin-export.spec.ts`. Total: 408 pytest, 145 Vitest y 23 e2e en verde.

# Informe final

## Qué funciona
- Las 8 fases del briefing, con sus tests de cierre en verde: **320 tests de pytest**, **57 de Vitest**, **9 e2e de Playwright** (más 1 e2e de la app empaquetada) y typecheck limpio.
- Flujo completo para los tres tipos de libro: crear → planificar → formato → generar, revisar, colocar y confirmar página a página → soluciones y extras → ficha → comprobación previa → exportar PDF KDP, A4, Carta y ficha, con validación automática.
- Los e2e exportan y validan con pypdf libros reales: uno de prueba de 24 páginas, uno mixto con los 7 pasatiempos, uno de caligrafía y uno de colorear con imagen importada marcada como IA.

## Cómo comprobarlo
```powershell
npm run setup      # una vez
npm test           # toda la batería
npm run dev        # usar la app
```

## Limitaciones y problemas conocidos
- **Cifras de KDP**: están centralizadas en `kdpSpecs.ts` y `kdp_specs.py` (con un test que comprueba que coinciden), pero **hay que verificarlas en la guía oficial** antes de publicar.
- **No se ha probado una subida real a KDP** ni una impresión física; la validación es estructural (páginas, tamaños, fuentes).
- **Autodefinido «ligero»**: con un diccionario de ~400 palabras no se puede rellenar un autodefinido denso clásico. Algunas letras pertenecen a una sola palabra y aparecen bloques negros. Ampliar el diccionario mejora el resultado.
- **Texto punteado de caligrafía**: en el PDF sale como glifos Type 3 (vectoriales e incrustados). El validador lo indica como aviso informativo.
- **Vectorización** con potracer (Python puro): de unos segundos a un minuto con imágenes grandes y complejas (el lado mayor se limita a 1600 px).
- **Sudoku**: la graduación por técnicas solo se garantiza en 9×9; en 4×4 y 6×6 la dificultad va solo por pistas.
- **Lienzo**: los elementos rotados no usan el imán.
- **Miniaturas del dashboard**: se rasterizan desde SVG y pueden mostrar la fuente de respaldo (no afecta a los PDF).
- **Instalador sin firmar** y con el icono por defecto de Electron: Windows SmartScreen mostrará un aviso. El instalador NSIS se generó pero **no se ejecutó** en esta máquina (para no modificar el sistema); se probó su contenido (`win-unpacked`).
- **Python 3.10.0**: tiene un fallo que rompe PyInstaller; `freeze.py` lo sortea solo para ese proceso. Se recomienda Python 3.12.

## Fuera de alcance (preparado)
- Generador de portadas: hueco en el modelo (`cover.generator`) y en la interfaz («Próximamente»).
- Proveedor de IA de imágenes y de sugerencias de palabras: interfaces `ImageProvider` y `WordSuggestionProvider` con proveedores desactivados; «Próximamente» en Ajustes y en el editor.
- Subida automática a KDP o Etsy: no se intenta (no hay API pública de KDP).
