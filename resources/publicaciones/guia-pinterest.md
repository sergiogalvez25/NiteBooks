# Guía del formato de publicaciones (`pinterest/1`)

Un archivo **pinterest/1** describe una planificación de Pinterest: **tableros**, **pines** (cada uno puede promocionar un libro de la biblioteca) y su **calendario**. La sección **Publicaciones** de NiteBooks lo lee, lo valida y añade los tableros y pines a tu planificación. Subir el mismo archivo dos veces no duplica nada.

Esta guía está pensada para que un asistente (por ejemplo, Claude) escriba estos archivos a partir de una petición como «planifica los pines de la serie Mente Activa durante 4 semanas».

## Reglas para escribir el archivo
- Devuelve **solo JSON válido**: comillas dobles, sin comentarios ni comas finales.
- `"nitebooks": "pinterest/1"` es obligatorio. También debe haber `"boards"`, `"pins"` o ambos.
- Textos en **español**, sin marcas ni personajes ajenos.
- Límites de Pinterest (la app avisa si se superan): título del pin **100** caracteres, descripción **500**, texto alternativo **500**, nombre del tablero **50** y descripción del tablero **500**.
- Fechas `AAAA-MM-DD` y horas `HH:mm` (hora local).

## Estructura
```json
{
  "nitebooks": "pinterest/1",
  "name":     "Mente Activa",     // nombre del plan (opcional; se muestra en «Planes de las series»)
  "boards":   [ … ],            // tableros (opcional si los pines usan tableros que ya existen)
  "schedule": { … },            // regla para fechar los pines sin fecha (opcional)
  "pins":     [ … ]             // pines
}
```
(Los comentarios `//` son solo para esta guía: no los pongas en el archivo).

### `boards`
| Clave | Notas |
|---|---|
| `id` | Clave corta para referirse al tablero desde los pines del archivo (por ejemplo `"mente-activa"`). |
| `name` | **Obligatorio**. Si ya existe un tablero con ese nombre, se reutiliza. |
| `description` | Descripción del tablero (con palabras clave: Pinterest es un buscador). |
| `color` | Color `#rrggbb` para el calendario (opcional). |

### `pins`
| Clave | Notas |
|---|---|
| `board` | **Obligatorio**. `id` de un tablero del archivo o nombre de un tablero existente (si no existe, se crea). |
| `title` | **Obligatorio**. Hasta 100 caracteres; las primeras palabras son las que más cuentan. |
| `description` | Hasta 500 caracteres: qué es, para quién y una llamada a la acción. |
| `link` | Enlace de destino (Amazon, Etsy, Gumroad…), con `https://`. Se puede dejar vacío y añadirlo después. |
| `altText` | Descripción de la imagen para accesibilidad (hasta 500). |
| `hashtags` | Lista (`["sudoku", "pasatiempos"]`) o texto separado por comas. Sin `#`. |
| `book` | Título exacto (o id) de un libro de la biblioteca. |
| `image` | Nombre de una imagen de la carpeta **Imágenes** del libro exportado (ver abajo). Vacío = miniatura del libro. |
| `date`, `time` | Día y hora de publicación. Sin `date`, el pin lo fecha `schedule` o queda como idea. |
| `status` | `idea`, `ready` (lista), `scheduled` (programada) o `published` (publicada). Por defecto: `scheduled` si tiene fecha y `idea` si no. Un pin con `"status": "idea"` y sin fecha se queda sin fechar aunque haya `schedule`. |
| `notes` | Notas internas (no se publican). |

### `schedule` (calendarización automática)
| Clave | Notas |
|---|---|
| `start` | **Obligatorio**. Primer día. |
| `everyDays` | Días entre publicaciones (1 = todos los días). Por defecto 1. |
| `times` | Horas de cada día, por ejemplo `["10:00", "20:00"]`. Por defecto `["10:00"]`. |
| `weekdays` | Días permitidos: números (1 lunes … 7 domingo) o nombres (`"lunes"`, `"miércoles"`…). Vacío = todos. |

Los pines sin `date` ocupan, por orden, los huecos libres de la regla (no pisan los pines ya programados).

## Imágenes de los pines
Al exportar un libro con **Imágenes de muestra**, NiteBooks guarda en `Exportados/<título>/Imágenes` las imágenes de venta, entre ellas tres en vertical 2:3 (1000 × 1500 px, el formato que recomienda Pinterest):
- `Pinterest 1 Portada.png`: título, portada y distintivo.
- `Pinterest 2 Interior.png`: cuatro páginas del interior.
- `Pinterest 3 Qué incluye.png`: portada y lista de lo que incluye.

También están `Montaje del libro.png`, `Interior.png`, `Qué incluye.png`, `Portada.png`, `Página de muestra 1.png`… (apaisadas o de página).

## Consejos para Pinterest (2026)
- **Constancia** mejor que volumen: 1–3 pines al día, todos los días o casi.
- **Pines nuevos**: varias imágenes y textos distintos para el mismo libro (portada, interior, qué incluye) en tableros diferentes.
- **Palabras clave** en el título, la descripción y el nombre del tablero, como las que la gente busca («sudoku para adultos», «pasatiempos para regalar»).
- **Temporada**: Pinterest se planifica con antelación; los pines de Navidad funcionan desde septiembre y octubre.

## Subir y exportar
- **Generar sugerencias de publicaciones**: elige libros (agrupados por series; por defecto solo los subidos a Etsy o KDP). NiteBooks propone tableros y pines con su imagen, título, descripción y hashtags. Revisa y edita, marca los que quieras y elige desde qué día y cuántos pines al día: se colocan en los huecos libres del calendario.
- **Enlace**: si un pin no tiene enlace, se usa el del libro (lo pones al marcarlo como «Subido a Etsy» o «Subido a KDP»).
- **Publicado**: el círculo de cada pin en el calendario o en la lista lo marca como publicado.
- **Exportar publicación** (en la ventana de cada pin), **Exportar publicaciones** (en cada tablero) o **Exportar → Todas las publicaciones**: crea una carpeta por pin en `Exportados/Pinterest/<tablero>/<fecha hora - título>`. Dentro están la imagen del pin (`1 Imagen del pin - …`), las otras imágenes verticales del libro (`Otra imagen - …`) y `Publicación.txt`, con el tablero, la fecha, el libro, el enlace, el título, la descripción, los hashtags, la descripción con los hashtags lista para pegar, el texto alternativo y las notas. Si exportas otra vez el mismo pin, se reemplazan sus imágenes.
- **Subir JSON**: añade los tableros y pines (puedes revisar los avisos antes de confirmar).
- **Exportar → JSON**: guarda tu planificación completa en este mismo formato.
- **Exportar → CSV de Pinterest**: columnas de la subida masiva de Pinterest (Title, Media URL, Pinterest board, Thumbnail, Description, Link, Publish date, Keywords). Pinterest pide en «Media URL» una dirección pública de la imagen: el CSV pone el nombre del archivo para que sepas cuál subir.

## Ejemplo mínimo
```json
{
  "nitebooks": "pinterest/1",
  "boards": [ { "id": "sudokus", "name": "Sudokus para adultos", "description": "Sudokus imprimibles y libros de sudoku de todos los niveles." } ],
  "schedule": { "start": "2026-12-15", "everyDays": 1, "times": ["19:00"] },
  "pins": [
    { "board": "sudokus", "title": "200 sudokus de fácil a experto", "description": "Un libro para practicar cada día.", "book": "Sudoku Diario 1", "image": "Pinterest 1 Portada.png", "hashtags": ["sudoku", "pasatiempos"] }
  ]
}
```
