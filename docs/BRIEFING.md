# BRIEFING — App de escritorio para crear libros (KDP + imprimibles)

> Documento para Claude Code. Léelo entero antes de empezar. Es la especificación completa del producto.
> Nombre provisional de la app: **Estudio de Libros** (el usuario puede cambiarlo; usa una constante `APP_NAME`).

---

## 0. Instrucciones de trabajo para Claude Code

1. **Construye la aplicación completa de una sola vez**, siguiendo las fases de la sección 13 en orden. **No te detengas a pedir confirmación entre fases.**
2. **Las pruebas son internas**: al terminar cada fase, ejecuta sus tests automáticos (unitarios + e2e) y no avances hasta que pasen. Si algo falla, corrígelo tú mismo.
3. Si una decisión no está cubierta aquí, elige la opción más razonable, **apúntala en `docs/DECISIONS.md`** y sigue.
4. Mantén `docs/PROGRESS.md` actualizado (fase, qué funciona, qué falta, problemas conocidos).
5. Entorno del usuario: **Windows + VS Code + PowerShell**. Todos los comandos, rutas y scripts deben funcionar en Windows.
6. **Interfaz en español**. Código, nombres de variables y commits en inglés.
7. Usa Git desde el principio, con commits pequeños por funcionalidad.
8. Al terminar: `README.md` con la instalación y el arranque paso a paso (comandos de PowerShell listos para copiar) y un informe final en `docs/PROGRESS.md`.

---

## 1. Visión del producto

Aplicación de escritorio **local y de un solo usuario** para diseñar, generar, editar y exportar libros de actividades que se venderán:
- **En papel** en Amazon KDP (PDF interior conforme a las especificaciones de KDP).
- **En PDF imprimible** en Etsy y Gumroad (A4 y Carta).

Tres tipos de libro: **Pasatiempos**, **Caligrafía** y **Colorear**. Los tres comparten el mismo **editor guiado página a página**: generar → revisar → colocar → confirmar → siguiente.

Requisito transversal: **interfaz de alta calidad** (moderna, limpia, fluida, cuidada al nivel de una app comercial).

---

## 2. Stack técnico (decidido)

| Capa | Tecnología |
|---|---|
| Contenedor de escritorio | **Electron** (con electron-vite) |
| Frontend | **React + TypeScript + Vite** |
| Estilos / componentes | **Tailwind CSS + shadcn/ui**, iconos **lucide-react** |
| Estado | **Zustand** (con middleware de undo/redo para el editor) |
| Editor de páginas (lienzo) | **react-konva** para la interacción (seleccionar, mover, redimensionar) |
| Render de páginas | Componentes **SVG** compartidos entre vista previa y exportación (WYSIWYG) |
| Motor de generación | **Python 3.12** + **FastAPI** como servicio local (`127.0.0.1`, puerto libre aleatorio) |
| Exportación PDF | `webContents.printToPDF` de Electron sobre una ventana oculta que renderiza las páginas SVG a tamaño exacto |
| Validación PDF | Python **pypdf** (nº de páginas, tamaño, fuentes incrustadas) |
| Procesado de imágenes | **opencv-python-headless**, **numpy**, **Pillow**, **potracer** (vectorización en Python puro, sin compilar en Windows) |
| Tests | **pytest** (Python), **Vitest** (lógica TS), **Playwright for Electron** (e2e) |

**Arranque**: Electron main lanza el backend Python como proceso hijo (en desarrollo, desde el venv `backend/.venv`), espera a `/health` y pasa el puerto al renderer. Si el backend cae, se muestra un aviso y se reintenta.

**Empaquetado** (última fase, opcional): electron-builder + PyInstaller para el backend.

---

## 3. Estructura del repositorio

```
estudio-libros/
├─ app/                      # Electron + React
│  ├─ electron/              # main, preload, gestión del backend, export PDF
│  └─ src/
│     ├─ pages/              # Dashboard, Pasatiempos, Caligrafia, Colorear, Recursos, Ajustes
│     ├─ editor/             # Wizard, lienzo, paneles, undo/redo
│     ├─ render/             # Componentes SVG de página y de cada elemento (compartidos)
│     ├─ components/         # UI (shadcn)
│     ├─ store/              # Zustand
│     └─ lib/                # API client, unidades, specs KDP
├─ backend/
│  ├─ app/
│  │  ├─ api/                # Rutas FastAPI
│  │  ├─ core/               # specs KDP, márgenes, unidades, seeds
│  │  ├─ generators/
│  │  │  ├─ puzzles/         # wordsearch, sudoku, crossword, arrowword, maze, kakuro, differences
│  │  │  ├─ handwriting/
│  │  │  └─ coloring/        # mandala, patterns, import_cleanup, ai_provider (stub)
│  │  └─ validation/         # validación PDF
│  └─ tests/
├─ resources/                # Recursos por defecto incluidos en la app
│  ├─ wordlists/             # listas de palabras por tema (es)
│  ├─ clues/                 # diccionarios palabra;pista
│  ├─ fonts/ + fonts.json    # fuentes con metadatos de licencia
│  ├─ svg-assets/            # objetos SVG para "encuentra las diferencias"
│  └─ templates/             # plantillas de formato predefinidas
└─ docs/  (BRIEFING.md, DECISIONS.md, PROGRESS.md)
```

---

## 4. Almacenamiento y modelo de datos

**Un libro es un documento de datos, no un PDF.** Así se puede reabrir, editar, regenerar una página y reexportar.

Carpeta de biblioteca configurable (por defecto `Documentos/EstudioLibros/`):
```
books/<bookId>/book.json
books/<bookId>/assets/      # imágenes importadas, SVG generados
books/<bookId>/exports/     # PDFs exportados
books/<bookId>/thumb.png    # miniatura para el dashboard
library.json                # índice ligero para el dashboard
```

Esquema orientativo de `book.json` (con versión de esquema y migraciones):
```jsonc
{
  "schemaVersion": 1,
  "id": "uuid", "type": "puzzles | handwriting | coloring",
  "status": "draft | in_progress | complete | exported",
  "createdAt": "...", "updatedAt": "...",
  "plan": {
    "items": [{ "kind": "wordsearch", "count": 30 }, { "kind": "sudoku", "count": 20 }],
    "orderMode": "blocks | interleaved | manual",
    "solutionsMode": "end | after_each_block | none",
    "extraPages": ["title_page", "copyright", "instructions", "belongs_to", "blank_to_even"]
  },
  "format": { /* ver sección 6 */ },
  "pages": [{
    "id": "uuid", "index": 1, "role": "content | solution | extra",
    "status": "pending | generated | confirmed",
    "kind": "wordsearch",
    "params": { /* parámetros del generador */ },
    "seed": 123456,                  // reproducibilidad
    "generated": { /* resultado del generador (rejilla, solución, svg…) */ },
    "elements": [{                   // lo que hay en el lienzo
      "id": "uuid", "type": "puzzle | text | image | svg | shape",
      "x": 0, "y": 0, "w": 0, "h": 0, "rotation": 0, "locked": false, "props": {}
    }],
    "overrides": {}                  // excepciones al formato común en esta página
  }],
  "metadata": { /* ver sección 10 */ },
  "cover": { "file": null, "notes": "" },
  "containsAI": false
}
```
- Unidades internas: **puntos tipográficos (pt)**; conversión a mm o pulgadas solo en la interfaz.
- **Autoguardado** (con indicador visual) y **undo/redo** por página.

---

## 5. Pantallas principales

### 5.1 Navegación
Barra lateral fija: **Dashboard · Pasatiempos · Caligrafía · Colorear · Recursos · Ajustes**.

### 5.2 Dashboard general
- Rejilla de tarjetas con los libros: miniatura, título, tipo (con icono y color), estado, progreso (páginas confirmadas / total) y fecha de modificación.
- Búsqueda y filtros por tipo y por estado; ordenación por fecha o por nombre.
- Acciones por libro: **Abrir/Editar**, **Duplicar** (para series y variantes), **Exportar**, **Eliminar** (a una papelera recuperable).
- Botón destacado **"Nuevo libro"** → diálogo para elegir el tipo → lleva a la sección correspondiente y abre el editor.
- Estado vacío atractivo, con una llamada a crear el primer libro.

### 5.3 Panel de sección (Pasatiempos, Caligrafía, Colorear)
- Cabecera con la descripción de la sección y el botón **"Comenzar libro"** → abre el editor (wizard).
- Debajo, los libros de ese tipo (la misma tarjeta que en el dashboard).

### 5.4 Recursos (biblioteca)
Gestores con CRUD e importación y exportación:
- **Listas de palabras** por tema (txt/csv, una palabra por línea).
- **Diccionarios de pistas** (`palabra;pista`) para crucigramas y autodefinidos.
- **Fuentes**: lista con licencia; solo se pueden usar las marcadas como aptas para uso comercial.
- **Recursos SVG** (para "encuentra las diferencias" y decoraciones).
- **Paletas de color**.
- **Plantillas de formato** (presets del paso 2 del wizard, reutilizables).

### 5.5 Ajustes
Carpeta de biblioteca, ruta de Python, tema claro/oscuro, unidades (mm o pulgadas), proveedor de IA (desactivado; ver 9.4).

---

## 6. Editor común (wizard de 6 pasos)

Stepper visible arriba, con navegación libre hacia atrás. Una página confirmada se puede reabrir.

### Paso 1 — Planificación
- Cuántas páginas de cada tipo (por ejemplo: 30 sopas de letras, 20 sudokus, 10 laberintos), con el total visible.
- **Orden de páginas** (opción): por bloques / intercalado / manual (arrastrando en la lista de páginas).
- **Soluciones** (opción): al final / tras cada bloque / sin soluciones. Las páginas de solución **se generan automáticamente** a partir de los puzzles.
- **Páginas extra** opcionales: portadilla, página de copyright, instrucciones, "Este libro pertenece a…", página en blanco para cuadrar el número de páginas.
- **Contador de páginas en vivo** con avisos:
  - mínimo de KDP: 24 páginas;
  - el total debe ser par;
  - el número de páginas cambia los márgenes (ver paso 2).

### Paso 2 — Formato común
Se aplica a todas las páginas. Se puede guardar o cargar como **plantilla**.
- **Tamaño (trim) KDP**: 6×9", 8×10", 8.25×11", 8.5×11", 8.5×8.5", 8.27×11.69" (A4) y personalizado.
- **Sangrado** (bleed) sí/no: +0,125" arriba, abajo y en el exterior.
- **Márgenes**: se calculan solos con los mínimos de KDP y se pueden ampliar, nunca reducir por debajo del mínimo:
  - medianil (margen interior) según el número de páginas: 24–150 → 0,375"; 151–300 → 0,5"; 301–500 → 0,625"; 501–700 → 0,75"; 701–828 → 0,875";
  - exterior, superior e inferior: ≥ 0,25" sin sangrado y ≥ 0,375" con sangrado;
  - el medianil se alterna entre páginas pares e impares.
  - *(Las cifras deben ir en `core/kdp_specs`, en un único sitio, con un comentario que pida verificarlas en la guía oficial de KDP.)*
- **Bordes y marcos**: ninguno, simple, doble, redondeado o decorativo; grosor y color.
- **Paleta de colores**: se avisa de que el interior a color encarece la impresión en KDP; por defecto, blanco y negro.
- **Tipografías** de títulos y textos (solo fuentes con licencia comercial).
- **Números de página**: posición, estilo, página inicial y si se ocultan en las páginas extra.
- **Estructura común**: cabecera (título del pasatiempo, por ejemplo "Sopa de letras nº 12", y tema) y pie de página.
- Vista previa en vivo de una página de ejemplo, con dos páginas enfrentadas para ver el medianil.

### Paso 3 — Páginas (el núcleo)
Disposición en tres columnas:
- **Izquierda**: lista o miniaturas de todas las páginas con su estado (pendiente / generada / confirmada) y una barra de progreso.
- **Centro**: el lienzo de la página actual.
  - Zoom y ajuste a pantalla.
  - Guías visibles: margen, zona segura, sangrado y medianil.
  - Elementos que se pueden seleccionar, mover y redimensionar, con imán a guías y márgenes y alineación.
  - Bloqueo de elementos.
  - Los elementos del formato común (cabecera, pie, número) se pueden sobrescribir en esa página.
- **Derecha**: el formulario de parámetros del tipo de página. Acciones:
  - **Generar**;
  - **Regenerar** (nueva semilla), con opción de mantener los parámetros;
  - **Ajustar** (posición y tamaño; por ejemplo, centrar o ajustar al área útil);
  - **Confirmar página** → pasa automáticamente a la siguiente pendiente;
  - Saltar y Anterior.
- Elementos extra que se pueden añadir a cualquier página: texto, imagen, forma y SVG de la biblioteca.
- Atajos de teclado: Ctrl+Z / Ctrl+Y, Supr, flechas para desplazar, Ctrl+Enter para confirmar.
- Avisos de calidad en vivo: un elemento fuera del área segura, texto demasiado pequeño para imprimir o una imagen con menos de 300 ppp a su tamaño de colocación.

### Paso 4 — Soluciones y páginas extra
Generación automática según el paso 1. Las soluciones van en miniatura (N por página, configurable), numeradas igual que los puzzles. Se revisan y confirman igual que el resto.

### Paso 5 — Ficha del libro
Formulario de metadatos (sección 10). Al guardar, el libro queda como "completo".

### Paso 6 — Revisión y exportación
- Vista general de todas las páginas.
- **Comprobación previa**: todas las páginas confirmadas, número de páginas, márgenes, fuentes y resolución.
- Exportar (sección 11).

---

## 7. Sección Pasatiempos — generadores

Requisitos comunes a todos:
- Son deterministas dada una semilla.
- Devuelven **puzzle y solución** en datos estructurados; el frontend los dibuja en SVG.
- Opción **"letra grande"**, que escala tipografía y celdas para lectores mayores.
- Opción **puzzles por página** (por defecto 1).
- Las palabras siempre se toman de las listas de *Recursos* (temas seleccionables). El usuario puede editar, añadir o quitar palabras para una página concreta antes de generar.

| Pasatiempo | Parámetros | Validación obligatoria (tests) |
|---|---|---|
| **Sopa de letras** | tamaño de rejilla, nº de palabras, tema o lista, direcciones (horizontal, vertical, diagonal, invertidas), mayúsculas sin tildes (conservar Ñ), relleno con frecuencias del español, disposición de la lista (columnas, orden alfabético) | todas las palabras colocadas y encontrables; ninguna palabra de la lista aparece dos veces por azar |
| **Sudoku** | 4×4, 6×6, 9×9; dificultad (fácil, media, difícil, experto) | **solución única**; dificultad graduada por número de pistas y técnicas necesarias |
| **Crucigrama** | lista de palabras con pista (diccionario), tamaño máximo, nº de palabras; tipo libre (no denso) | rejilla conectada; numeración correcta; cada palabra con su pista horizontal o vertical |
| **Autodefinido** | tamaño, tema, diccionario de pistas cortas | todas las casillas de pista apuntan a palabras válidas del diccionario; rejilla completa |
| **Laberinto** | rectangular o circular, tamaño, dificultad; algoritmo (backtracking recursivo o Prim); entrada y salida marcadas | camino único de la entrada a la salida; solución dibujada |
| **Kakuro** | tamaño, dificultad | solución única; sumas correctas; sin dígitos repetidos en cada bloque |
| **Encuentra las diferencias** | escena compuesta con objetos SVG de *Recursos*, nº de diferencias (5–10), tipos (quitar, cambiar color, mover, voltear, cambiar tamaño) | exactamente N diferencias, visibles a tamaño de impresión; solución con las diferencias marcadas |

**Orden interno de implementación**: sopa de letras → sudoku → laberinto → crucigrama → kakuro → autodefinido → diferencias.

---

## 8. Sección Caligrafía

Mismo wizard. Parámetros de cada página:
- **Fuente**: selector visual con vista previa, solo con fuentes de `fonts.json` que tengan `commercialUse: true`.
  - Incluir de partida fuentes OFL de Google Fonts pensadas para aprender a escribir. Candidata: familia **Playwrite ES** y su variante con guías. Claude Code debe **verificar la licencia de cada fuente** y registrarla en `fonts.json` (nombre, archivo, licencia, URL, uso comercial).
  - **No usar nombres de marcas comerciales** (por ejemplo, "Rubio") en la app ni en los libros.
- **Tipo de ejercicio**:
  - trazos de preescritura (líneas, ondas, bucles, zigzag, espirales);
  - letra (minúscula y mayúscula);
  - sílabas;
  - palabras;
  - frases;
  - números.
- **Pauta**: Montessori de 4 líneas, doble pauta, cuadrícula, una línea; separación entre líneas ajustable.
- **Estructura de la fila**: modelo en tinta sólida → copias punteadas o en gris para repasar (número configurable, con desvanecimiento progresivo opcional) → espacio libre para escribir solo.
- **Contenido**: el usuario escribe las letras, sílabas, palabras o frases, o las toma de una lista de *Recursos*.
- **Render del punteado**: texto SVG sin relleno con `stroke-dasharray` (y una alternativa en gris claro). Opcional: punto de inicio del trazo.

---

## 9. Sección Colorear

Mismo wizard. En cada página se elige el **origen de la imagen**.

### 9.1 Generado por código (sin IA)
- **Mandalas**: simetría radial (número de ejes), capas concéntricas, motivos (pétalos, hojas, gotas, arcos, puntos), complejidad y grosor de línea.
- **Patrones geométricos**: teselaciones y rellenos tipo zentangle dentro de formas.
- Salida en SVG vectorial; semilla reproducible.

### 9.2 Importar imagen (por ejemplo, creada con una IA fuera de la app)
Proceso de limpieza en Python con vista **antes/después** y deslizadores para ajustar el resultado:
1. escala de grises;
2. umbral adaptativo a blanco y negro puro;
3. eliminación de ruido y manchas pequeñas;
4. grosor de línea mínimo ajustable (dilatación);
5. cierre de huecos pequeños para que las zonas se puedan colorear;
6. **vectorización a SVG** (potracer).

Además:
- Si la imagen se queda en mapa de bits, se comprueba que tenga ≥ 300 ppp a su tamaño de colocación.
- Casilla obligatoria al importar: **"Esta imagen está generada con IA"**. Si se marca, el libro queda con `containsAI = true` y la ficha y la exportación recuerdan que hay que declararlo en KDP.

### 9.3 Opciones de libro de colorear
- **Impresión a una cara**: inserta automáticamente una página trasera en blanco o con un patrón suave, para que la tinta no traspase.
- Marco, título de página opcional y frase opcional.

### 9.4 IA conectada (FUTURO — no implementar ahora)
Dejar una interfaz `ImageProvider` con implementación `DisabledProvider`, y el ajuste en *Ajustes* marcado como "Próximamente". Futuro proveedor: API de Gemini (de pago, aparte de la suscripción). El flujo previsto es: descripción → imagen → la misma limpieza de 9.2 → `containsAI = true` automático.

---

## 10. Ficha del libro (metadatos)

**KDP**:
- título, subtítulo, serie y número de volumen, autor;
- descripción (con contador de caracteres);
- **7 palabras clave** (una por casilla);
- categorías sugeridas (texto libre);
- idioma, rango de edad (para libros infantiles);
- tipo de papel (blanco o crema) y tinta (blanco y negro o color);
- tamaño (solo lectura), número de páginas (solo lectura);
- contiene IA (solo lectura, calculado);
- notas de precio.

**Etsy/Gumroad**: título, **13 etiquetas**, descripción.

**Portada** (por ahora se hace fuera):
- Importar el archivo de portada para la miniatura y para tenerlo junto al libro.
- Calculadora de **ancho de lomo y tamaño total de la portada**:
  - lomo = nº de páginas × grosor por página (blanco ≈ 0,002252"; crema ≈ 0,0025"; color ≈ 0,002347");
  - portada total = sangrado + contraportada + lomo + portada + sangrado;
  - centralizar los valores en `kdp_specs` y verificarlos en la guía de KDP.
- **Generador de portadas: FUTURO.** Dejar el hueco en el modelo de datos y en la interfaz ("Próximamente").

---

## 11. Exportación

1. **PDF interior KDP**:
   - tamaño de página exacto (más sangrado si se activó);
   - medianil alternado;
   - fuentes incrustadas;
   - sin marcas de corte;
   - nombre: `<titulo>_KDP_interior_<trim>.pdf`.
2. **PDF imprimible**:
   - **A4** y **Carta**;
   - márgenes simétricos, sin medianil;
   - opción a una cara;
   - opción de incluir o no las soluciones.
3. **Metadatos**: `.txt` y `.json` con la ficha completa, listos para copiar en KDP y Etsy.
4. **Validación automática después de exportar** (pypdf): número de páginas, tamaño de cada página en pt, fuentes incrustadas e informe en la interfaz (OK / avisos).
5. El estado del libro pasa a "exportado" y queda un historial de exportaciones.

---

## 12. Diseño de interfaz (calidad alta)

- Estética moderna y limpia, del estilo de Linear, Notion o Canva: mucho aire, jerarquía tipográfica clara y bordes suaves.
- **Tema claro y oscuro**. Cada tipo de libro tiene un color de acento (pasatiempos, caligrafía, colorear).
- Microanimaciones discretas (transiciones de paso, hover en tarjetas), skeletons de carga, toasts de confirmación e indicador de autoguardado.
- Estados vacíos y mensajes de error útiles, todo en español.
- Lienzo fluido incluso con páginas complejas: memoizar el render SVG y generar en el backend de forma asíncrona, con spinner.
- Accesible: foco visible, atajos documentados (panel "?") y contraste suficiente.
- Ventana mínima de 1280×800; diseño adaptable a pantallas grandes.

---

## 13. Fases de construcción (todas en una sola ejecución)

Cada fase termina con sus tests en verde. Después se actualiza `PROGRESS.md`, se hace commit y se pasa a la siguiente **sin pedir confirmación**.

| Fase | Contenido | Tests de cierre |
|---|---|---|
| **0. Base** | Monorepo, Electron + React + Tailwind + shadcn, backend FastAPI con `/health`, lanzamiento del backend desde Electron, scripts `npm run dev` / `test`, venv de Python | e2e: la app abre y el backend responde |
| **1. Datos y Dashboard** | Biblioteca, `book.json`, índice, CRUD de libros, dashboard completo, paneles de sección, Ajustes | unitarios del modelo y las migraciones; e2e: crear, duplicar y eliminar un libro |
| **2. Editor común** | Wizard completo (pasos 1–6), lienzo con react-konva, formato común, plantillas, guías KDP, undo/redo, autoguardado | unitarios de márgenes y specs KDP; e2e: recorrer el wizard con páginas vacías |
| **3. Exportación** | printToPDF (KDP + A4 + Carta), validación con pypdf, metadatos | e2e: exportar un libro de prueba de 24 páginas y validar tamaños y número de páginas |
| **4. Pasatiempos** | Los 7 generadores (en el orden de la sección 7), soluciones automáticas, gestor de listas y pistas | pytest de validez de cada generador (con muchas semillas); e2e: libro mixto completo exportado |
| **5. Caligrafía** | Gestor de fuentes con licencias, pautas, ejercicios, punteado | unitarios de maquetación de filas; e2e: libro de caligrafía exportado |
| **6. Colorear** | Mandalas, patrones, importación con limpieza y vectorización, opción a una cara, indicador de IA | pytest del proceso de limpieza con imágenes de prueba; e2e: libro de colorear exportado |
| **7. Pulido** | Revisión visual completa, rendimiento, mensajes, README de Windows, informe final | toda la batería de tests en verde |
| **8. Empaquetado** (opcional) | electron-builder + PyInstaller → instalador `.exe` | la app instalada arranca |

---

## 14. Fuera de alcance por ahora (dejar preparado)
- Generador de portadas (hueco en el modelo de datos y en la interfaz).
- Proveedor de IA de imágenes (interfaz `ImageProvider` con un proveedor desactivado).
- Sugerencia de listas de palabras con IA (mismo patrón de proveedor desactivado).
- Subida automática a KDP o Etsy (no existe API pública de KDP; no intentarlo).

## 15. Reglas legales y de calidad que la app debe respetar
- Solo fuentes y recursos SVG **con licencia que permita uso comercial**, registrada en metadatos.
- Sin marcas ni personajes ajenos en recursos, plantillas ni textos de ejemplo.
- Marcar y recordar la **declaración de contenido con IA** en KDP cuando corresponda.
- Mínimos de impresión: líneas ≥ 0,5 pt, texto ≥ 7 pt (avisar si es menor) e imágenes ≥ 300 ppp.
