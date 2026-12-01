# Fast Books

- **Formato**: [resources/fastbooks/guia-fastbook.md](../resources/fastbooks/guia-fastbook.md) es la guía completa de `fastbook/1`. Es también la que se muestra y se copia desde la app (Fast Books → Guía).
- **Ejemplos**: [resources/fastbooks/ejemplos/](../resources/fastbooks/ejemplos/), uno por tipo de libro.
- **Código**:
  - `app/src/lib/fastbook.ts`: lee el archivo, lo valida con errores en español y lo convierte en un libro (formato, plantilla, plan, páginas con sus parámetros, extras y portada). Es puro y tiene tests.
  - `app/src/fastbooks/runner.ts`: crea el libro y genera cada página con los mismos generadores que el editor (registra el uso de palabras y pistas para no repetir), sincroniza soluciones y miniatura.
  - `app/src/pages/FastBooks.tsx`: la sección de la app.

Para pedir un libro a Claude: «Escribe un Fast Book (formato fastbook/1 de NiteBooks) para…» y pega la guía si la conversación no la tiene. El JSON resultante se carga en Fast Books (archivo o pegado).
