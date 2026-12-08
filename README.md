# NiteBooks

Aplicación de escritorio (Windows) para diseñar, generar, editar y exportar libros de actividades:

- **Pasatiempos**: sopas de letras, sudokus, laberintos, crucigramas, kakuros, autodefinidos y «encuentra las diferencias», con soluciones automáticas.
- **Caligrafía**: fichas con pauta Montessori, doble pauta, cuadrícula o una línea, modelo, copias para repasar y espacio libre.
- **Colorear**: mandalas, patrones geométricos e imágenes importadas que la app limpia y vectoriza.

Exporta el **PDF interior para Amazon KDP** (tamaño exacto, sangrado opcional y medianil alterno), **PDF imprimibles A4 y Carta** para Etsy y Gumroad, y la **ficha** del libro en `.txt` y `.json`. Después de exportar, valida automáticamente cada PDF.

La especificación completa está en [docs/BRIEFING.md](docs/BRIEFING.md), las decisiones de implementación en [docs/DECISIONS.md](docs/DECISIONS.md) y el estado del proyecto en [docs/PROGRESS.md](docs/PROGRESS.md).

---

## Requisitos

| Programa | Versión | Comprobar en PowerShell |
|---|---|---|
| Windows | 10 u 11 | |
| [Node.js](https://nodejs.org) | 20 o superior (probado con 24) | `node --version` |
| [Python](https://www.python.org/downloads/windows/) | 3.10 o superior (probado con 3.10; vale 3.12) | `python --version` |
| Git | cualquiera | `git --version` |

> Al instalar Python, marca **«Add python.exe to PATH»**.

## Instalación (una sola vez)

Abre **PowerShell** en la carpeta del proyecto y ejecuta:

```powershell
npm run setup
```

Esto instala las dependencias de la app (`app\node_modules`) y crea el entorno de Python del motor de generación en `backend\.venv`, con FastAPI, OpenCV, potracer, pypdf, etc.

Si tienes varias versiones de Python, elige una así:

```powershell
$env:PYTHON = "C:\Ruta\a\Python312\python.exe"; npm run setup
```

## Arrancar la app

```powershell
npm run dev
```

Se abre la ventana de **NiteBooks**. La app lanza sola el motor de generación (Python) en un puerto local libre; el punto verde de la barra lateral indica que está listo.

Tus libros se guardan en `Documentos\NiteBooks\` (puedes cambiar la carpeta en **Ajustes**):

```
NiteBooks\
├─ books\<id>\book.json     # el libro (se puede reabrir y reexportar)
├─ books\<id>\assets\       # imágenes importadas y resultados vectorizados
├─ books\<id>\exports\      # PDF y fichas exportados
├─ resources\               # tus listas, pistas, fuentes, SVG, paletas y plantillas
├─ trash\                   # papelera recuperable
└─ library.json             # índice del dashboard
```

## Cómo se usa (resumen)

1. **Nuevo libro** → elige el tipo → se abre el editor.
2. **Plan**: cuántas páginas de cada tipo, orden, soluciones y páginas extra. El contador avisa de los requisitos de KDP (mínimo 24 páginas, total par).
3. **Formato**: tamaño de KDP, sangrado, márgenes (nunca por debajo del mínimo), marco, tipografías, cabecera, pie y números. Se puede guardar como plantilla.
4. **Páginas**: genera, revisa, coloca y confirma página a página (o «Generar pendientes»). Atajos: `Ctrl+Z`, `Ctrl+Y`, `Ctrl+Enter`, `Supr`, flechas y `?` para ver la ayuda.
5. **Extras**: revisa las soluciones y las páginas extra.
6. **Ficha**: datos para KDP y Etsy, palabras clave, portada y calculadora de lomo.
7. **Exportar**: comprobación previa y exportación con validación.

Además:
- **Fast Books** crea un libro entero desde un archivo JSON (`fastbook/1`). Las series ya preparadas están en `resources/fastbooks/series/` (ver `GUIA-SERIES.md`).
- **Publicaciones** planifica Pinterest: tableros, pines con las imágenes de venta de los libros exportados, calendario y planes `pinterest/1` (los de las series se cargan desde «Planes de las series»).

## Tests

```powershell
npm test            # toda la batería: pytest + Vitest + Playwright (e2e)
npm run test:py     # solo Python (generadores, limpieza de imágenes, validación PDF)
npm run test:unit   # solo TypeScript (modelo, márgenes, plan, caligrafía…)
npm run test:e2e    # solo e2e (compila la app y la prueba con Playwright)
```

Los e2e usan carpetas temporales y nunca tocan tu biblioteca.

## Otros comandos

```powershell
npm run build       # compila la app (app\out)
npm run typecheck   # comprobación de tipos
npm run dist        # instalador de Windows (.exe), ver abajo
```

## Instalador de Windows (opcional)

```powershell
npm run dist
```

Congela el motor de Python con PyInstaller (`backend\dist\estudio-backend\`) y empaqueta la app con electron-builder. El instalador queda en `app\dist\`. La app instalada no necesita Node ni Python.

## Problemas frecuentes

- **«Motor no disponible»**: ejecuta `npm run setup` de nuevo o indica la ruta de `python.exe` en **Ajustes → Motor de generación**.
- **PowerShell bloquea `npm`** («la ejecución de scripts está deshabilitada»): ejecuta una vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **El autodefinido no se genera**: necesita un diccionario de pistas amplio con muchas palabras de 2–4 letras (el «Diccionario general» incluido sirve).

## Licencias de los recursos incluidos

- Fuentes: SIL Open Font License 1.1 (textos de licencia en `resources\fonts\licenses\`). Solo se pueden usar en los libros las fuentes marcadas como aptas para uso comercial.
- Dibujos SVG, listas de palabras y diccionarios de pistas: creados para esta app (CC0), uso comercial permitido.
- Las cifras de KDP (márgenes, sangrado y grosor del papel) están en `app\src\lib\kdpSpecs.ts` y `backend\app\core\kdp_specs.py`. **Compruébalas en la guía oficial de KDP antes de publicar.**
