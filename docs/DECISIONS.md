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
- **Esquema v1 con migración desde v0** (documentos sin `schemaVersion`). Un libro con una versión de esquema más nueva que la de la app se rechaza con un mensaje claro.
