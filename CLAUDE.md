# CLAUDE.md

La especificación completa del producto está en [docs/BRIEFING.md](docs/BRIEFING.md). **Léela entera antes de tocar el código.**

App: **NiteBooks** (constante `APP_NAME`), una app de escritorio local (Electron + React + TS, con un backend Python/FastAPI) para crear libros de actividades (pasatiempos, caligrafía y colorear) para Amazon KDP y para imprimibles de Etsy y Gumroad.

## Reglas de trabajo (resumen de la sección 0 del briefing)

1. Construir siguiendo las fases de la sección 13 **en orden**, sin pedir confirmación entre fases.
2. Al terminar cada fase, ejecutar sus tests (unitarios + e2e) y no avanzar hasta que pasen; si algo falla, corregirlo.
3. Las decisiones que el briefing no cubra: elegir la opción más razonable, apuntarla en [docs/DECISIONS.md](docs/DECISIONS.md) y seguir.
4. Mantener [docs/PROGRESS.md](docs/PROGRESS.md) al día (fase, qué funciona, qué falta, problemas conocidos).
5. Entorno: **Windows + VS Code + PowerShell**. Los comandos, rutas y scripts tienen que funcionar en Windows.
6. **Interfaz en español**. Código, nombres de variables y commits en inglés.
7. Git desde el principio, con commits pequeños por funcionalidad.
8. Al final: `README.md` con la instalación y el arranque paso a paso (PowerShell) y un informe final en `docs/PROGRESS.md`.

## Reglas legales y de calidad (sección 15)
- Solo fuentes y SVG con licencia que permita uso comercial, registrada en metadatos (`resources/fonts/fonts.json`).
- Sin marcas ni personajes ajenos (no usar, por ejemplo, "Rubio").
- Recordar la declaración de contenido con IA en KDP (`containsAI`).
- Mínimos de impresión: líneas ≥ 0,5 pt, texto ≥ 7 pt e imágenes ≥ 300 ppp.

## Fast Books
Si el usuario pide un libro «para Fast Books», escribe un JSON `fastbook/1` siguiendo [resources/fastbooks/guia-fastbook.md](resources/fastbooks/guia-fastbook.md). Usa solo ids de plantillas y temas que existan (`resources/templates.json` y `resources/lexicon/index.json`) y comprueba que el total sea de 24 páginas o más. Puedes validarlo con los tests de `app/src/lib/fastbook.test.ts` como modelo.

## Comandos (desde la raíz del repo, en PowerShell)
- `npm run setup`: instala las dependencias de Node y crea `backend/.venv` con las de Python.
- `npm run dev`: arranca la app en modo desarrollo.
- `npm test`: ejecuta pytest, Vitest y Playwright (e2e).
- `npm run test:py`, `npm run test:unit`, `npm run test:e2e`: cada batería por separado.

## Arquitectura en breve
- `app/electron/`: proceso principal (biblioteca en disco, lanzamiento del backend, exportación con printToPDF) y preload.
- `app/src/render/`: componentes SVG de página, compartidos entre el editor y la exportación (WYSIWYG).
- `app/src/lib/kdpSpecs.ts` y `backend/app/core/kdp_specs.py`: **únicas** fuentes de las cifras de KDP; deben estar sincronizadas.
- `backend/app/generators/`: generadores deterministas por semilla (puzzles, caligrafía y colorear).
- Unidades internas: puntos tipográficos (pt).
