/**
 * Pinterest suggestions for library books: boards and pins (titles, descriptions, alt text,
 * hashtags, image and link) written from each book's listing, contents and sales images.
 * Pure and deterministic: the Publicaciones dialog lets the user pick which ones to keep, and
 * `suggestionsToPlan` turns the choice into a `pinterest/1` plan that the importer schedules.
 */
import { KINDS } from './kinds'
import type { Book, PublishChannel } from './model'
import { bookStoreLink } from './model'
import { freeDays } from './boardPosts'
import { PIN_LIMITS, slugify, type Pin, type PinBoard } from './publications'

/** What the generator needs to know about a book. */
export interface SuggestBook {
  id: string
  title: string
  subtitle: string
  series: string
  volume: string
  type: Book['type']
  ageRange: string
  keywords: string[]
  /** Content pages by kind, in book order: [{kind:'sudoku', count:160}…]. */
  contents: { kind: string; count: number }[]
  /** Coloring source of the drawings (mandala, christmas, pattern, import). */
  coloring: string | null
  /** Trim, e.g. "6x9" (pocket size). */
  trim: string
  link: string
  store: PublishChannel | null
  /** Sales images in the book's export folder (file names). */
  images: string[]
}

export interface BoardSuggestion {
  key: string
  name: string
  description: string
  color: string
  /** A board with this name already exists (its pins go there). */
  exists: boolean
}

export type PinAngle = 'series' | 'cover' | 'inside' | 'includes' | 'mockup'

export interface PinSuggestion {
  key: string
  boardKey: string
  bookId: string
  bookTitle: string
  angle: PinAngle
  image: string | null
  title: string
  description: string
  altText: string
  hashtags: string[]
  link: string
  /** The plan already has a pin of this book with this image. */
  duplicate: boolean
}

export interface Suggestions {
  boards: BoardSuggestion[]
  pins: PinSuggestion[]
}

export const ANGLE_LABEL: Record<PinAngle, string> = {
  series: 'Presentación de la serie',
  cover: 'Portada',
  inside: 'Interior',
  includes: 'Qué incluye / regalo',
  mockup: 'Montaje del libro'
}

const IMAGE: Record<Exclude<PinAngle, 'series'>, string[]> = {
  cover: ['Pinterest 1 Portada.png', 'Portada.png'],
  inside: ['Pinterest 2 Interior.png', 'Interior.png', 'Página de muestra 1.png'],
  includes: ['Pinterest 3 Qué incluye.png', 'Qué incluye.png'],
  mockup: ['Montaje del libro.png', 'Pinterest 1 Portada.png']
}

const COLORS = ['#e60023', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#db2777', '#0891b2', '#52796f', '#b5543a', '#1f2937']

// ------------------------------------------------------------------ reading a book
/** Summary of a full book for the generator (images and link come from outside). */
export function toSuggestBook(b: Book, images: string[], link = bookStoreLink(b as any)): SuggestBook {
  const k = b.metadata?.kdp ?? ({} as any)
  const counts = new Map<string, number>()
  let coloring: string | null = null
  for (const p of b.pages) {
    if (p.role !== 'content' || !KINDS[p.kind as keyof typeof KINDS]?.bookType) continue
    counts.set(p.kind, (counts.get(p.kind) ?? 0) + (p.kind === 'coloring' ? 1 : Number(p.params?.puzzleCount ?? 1)))
    if (p.kind === 'coloring' && !coloring) coloring = p.params?.source ?? null
  }
  const store: PublishChannel | null = b.publishing?.etsy ? 'etsy' : b.publishing?.kdp ? 'kdp' : null
  return {
    id: b.id,
    title: (k.title || 'Libro sin título').trim(),
    // "… · Volumen 1" says nothing in a pin
    subtitle: (k.subtitle || '').replace(/\s*·\s*volumen\s+\d+\s*$/i, '').trim(),
    series: (k.series || '').trim(),
    volume: String(k.volume ?? '').trim(),
    type: b.type,
    ageRange: k.ageRange || '',
    keywords: (k.keywords ?? []).map((x: string) => x.trim()).filter(Boolean),
    contents: [...counts.entries()].map(([kind, count]) => ({ kind, count })),
    coloring,
    trim: b.format?.trimId ?? '',
    link,
    store,
    images
  }
}

type Audience = 'kids' | 'seniors' | 'adults'

function audience(b: SuggestBook): Audience {
  const text = `${b.ageRange} ${b.title} ${b.subtitle} ${b.keywords.join(' ')}`.toLowerCase()
  if (/niñ|infantil|\b\d{1,2}\s*(a|-)\s*\d{1,2}\s*años/.test(text)) return 'kids'
  if (/mayores|abuel|letra grande/.test(text)) return 'seniors'
  return 'adults'
}

const total = (b: SuggestBook) => b.contents.reduce((s, c) => s + c.count, 0)

/** "sudokus", "mandalas para colorear", "pasatiempos"… */
function noun(b: SuggestBook): string {
  if (b.type === 'coloring') return b.coloring === 'mandala' ? 'mandalas para colorear' : b.coloring === 'christmas' ? 'dibujos de Navidad para colorear' : 'dibujos para colorear'
  if (b.type === 'handwriting') return 'fichas de caligrafía'
  if (b.contents.length === 1) return (KINDS[b.contents[0].kind as keyof typeof KINDS]?.plural ?? 'pasatiempos').toLowerCase()
  return 'pasatiempos'
}

/** "20 sopas de letras, 20 sudokus y 12 crucigramas" */
export function contentsLine(b: SuggestBook): string {
  const parts = b.contents
    .filter((c) => c.count > 0)
    .map((c) => {
      if (c.kind === 'coloring') return `${c.count} ${noun(b).replace(' para colorear', '')}`
      const plural = (KINDS[c.kind as keyof typeof KINDS]?.plural ?? c.kind).toLowerCase()
      return `${c.count} ${c.count === 1 ? (KINDS[c.kind as keyof typeof KINDS]?.label ?? c.kind).toLowerCase() : plural}`
    })
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`
}

/** Level or theme taken from the subtitle after "·" or a "de X a Y" span. */
function level(b: SuggestBook): string {
  const m = /\bde (fácil|medio|difícil|muy fácil)[^,·]*?(a|hasta) (medio|difícil|experto|fácil)\b/i.exec(`${b.subtitle} ${b.keywords.join(' ')}`)
  if (m) return m[0]
  const n = /nivel [a-záéíóú ]+?(?=$|[,·.])/i.exec(b.subtitle)
  return n ? n[0].trim() : ''
}

function tag(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúüñ]+/gi, '')
    .slice(0, 40)
}

function hashtags(b: SuggestBook, extra: string[]): string[] {
  const out: string[] = []
  // long keyword phrases make unreadable hashtags: keep the short ones
  for (const t of [...extra, ...b.keywords].map(tag)) if (t && t.length <= 24 && !out.includes(t) && out.length < 6) out.push(t)
  return out
}

const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`)

function cta(b: SuggestBook): string {
  return b.store === 'etsy' ? 'Descárgalo e imprímelo en casa desde Etsy.' : b.store === 'kdp' ? 'Disponible en Amazon.' : 'Guárdalo para más tarde.'
}

// ------------------------------------------------------------------ boards
interface ThemeBoards {
  theme: { name: string; description: string }
  gift: { name: string; description: string }
}

function themeBoards(b: SuggestBook): ThemeBoards {
  const a = audience(b)
  if (b.type === 'coloring')
    return {
      theme: { name: 'Colorear para relajarse (antiestrés)', description: 'Mandalas y libros para colorear antiestrés para adultos: colorear para desconectar, concentrarse y relajarse.' },
      gift: { name: 'Regalos para quien ama colorear', description: 'Ideas de regalo para quien disfruta coloreando: libros de mandalas y dibujos originales para Navidad, Reyes y cumpleaños.' }
    }
  if (b.type === 'handwriting')
    return {
      theme: { name: 'Caligrafía y lectoescritura para niños', description: 'Cuadernos y fichas de caligrafía para aprender a escribir: trazos, letras, sílabas, palabras y frases.' },
      gift: { name: 'Material educativo para niños', description: 'Cuadernos y fichas educativas para practicar en casa o en el aula.' }
    }
  if (a === 'kids')
    return {
      theme: { name: 'Actividades y pasatiempos para niños', description: 'Laberintos, sopas de letras, sudokus y actividades para niños: aprender jugando y entretenerse sin pantallas.' },
      gift: { name: 'Regalos para niños sin pantallas', description: 'Ideas de regalo para niños: cuadernos de actividades y pasatiempos para Navidad, Reyes, cumpleaños y vacaciones.' }
    }
  if (a === 'seniors')
    return {
      theme: { name: 'Pasatiempos para mayores · Letra grande', description: 'Pasatiempos fáciles de leer para personas mayores: sopas de letras con letra grande y ejercicios para mantener la mente activa.' },
      gift: { name: 'Regalos para los abuelos', description: 'Ideas de regalo para abuelos y personas mayores: libros de pasatiempos con letra grande.' }
    }
  if (b.contents.length === 1 && b.contents[0].kind === 'sudoku')
    return {
      theme: { name: 'Sudokus y juegos de lógica', description: 'Sudokus, kakuros y laberintos para entrenar la lógica y la concentración. Libros de pasatiempos para adultos.' },
      gift: { name: 'Regalos para amantes de los pasatiempos', description: 'Ideas de regalo para quien disfruta con los pasatiempos: libros de sudokus, crucigramas y juegos de ingenio.' }
    }
  return {
    theme: { name: 'Ejercicios para la mente y la memoria', description: 'Pasatiempos variados para mantener la mente activa: sopas de letras, crucigramas, sudokus y juegos de lógica para adultos.' },
    gift: { name: 'Regalos para amantes de los pasatiempos', description: 'Ideas de regalo para quien disfruta con los pasatiempos: libros de sudokus, crucigramas y juegos de ingenio.' }
  }
}

function seriesBoard(b: SuggestBook): { name: string; description: string } {
  const a = audience(b)
  const kind =
    b.type === 'coloring'
      ? b.coloring === 'mandala'
        ? 'Mandalas para colorear'
        : 'Libros para colorear'
      : b.type === 'handwriting'
        ? 'Cuadernos de caligrafía'
        : b.contents.length === 1
          ? `Libros de ${noun(b)}`
          : a === 'kids'
            ? 'Pasatiempos para niños'
            : 'Pasatiempos para adultos'
  const full = b.series ? `${b.series} · ${kind}` : kind
  const name = full.length <= PIN_LIMITS.boardName ? full : b.series || kind
  return {
    name: clip(name, PIN_LIMITS.boardName),
    description: clip(b.series ? `La serie ${b.series}: ${noun(b)}${a === 'kids' ? ' para niños' : ''}. ${b.subtitle}` : `${kind}: ${b.subtitle}`, PIN_LIMITS.boardDescription)
  }
}

// ------------------------------------------------------------------ suggestions
export function suggestPins(books: SuggestBook[], existing: { boards: PinBoard[]; pins: Pin[] }): Suggestions {
  const boards: BoardSuggestion[] = []
  const boardKey = (name: string, description: string): string => {
    const hit = boards.find((x) => x.name.toLowerCase() === name.toLowerCase())
    if (hit) return hit.key
    const exists = existing.boards.find((x) => x.name.toLowerCase() === name.toLowerCase())
    const key = slugify(name) || `tablero-${boards.length + 1}`
    boards.push({ key, name, description, color: exists?.color ?? COLORS[(existing.boards.length + boards.length) % COLORS.length], exists: !!exists })
    return key
  }
  const image = (b: SuggestBook, angle: Exclude<PinAngle, 'series'>) => IMAGE[angle].find((f) => b.images.includes(f)) ?? null
  const dup = (bookId: string, img: string | null) => !!img && existing.pins.some((p) => p.bookId === bookId && p.image === img)
  const pins: PinSuggestion[] = []
  const add = (b: SuggestBook, board: string, angle: PinAngle, img: string | null, title: string, description: string, altText: string, tags: string[]) =>
    pins.push({
      key: `${b.id}:${angle}`,
      boardKey: board,
      bookId: b.id,
      bookTitle: b.title,
      angle,
      image: img,
      title: clip(title, PIN_LIMITS.title),
      description: clip(description, 400),
      altText: clip(altText, PIN_LIMITS.altText),
      hashtags: tags,
      link: b.link,
      duplicate: dup(b.id, img)
    })

  // one presentation pin per series with two or more of the chosen books
  const bySeries = new Map<string, SuggestBook[]>()
  for (const b of books) if (b.series) bySeries.set(b.series, [...(bySeries.get(b.series) ?? []), b])
  for (const [series, list] of bySeries) {
    if (list.length < 2) continue
    const first = [...list].sort((x, y) => (parseFloat(x.volume) || 0) - (parseFloat(y.volume) || 0))[0]
    const sb = seriesBoard(first)
    const img = image(first, 'mockup')
    const sum = list.reduce((s, b) => s + total(b), 0)
    add(
      first,
      boardKey(sb.name, sb.description),
      'series',
      img,
      `${series}: ${list.length} libros con ${sum} ${noun(first)}`,
      `La serie ${series} tiene ${list.length} volúmenes${level(first) ? ' que suben de nivel poco a poco' : ''}: ${noun(first)}${audience(first) === 'kids' ? ' para niños' : ''} para disfrutar uno detrás de otro. Empieza por el que más te apetezca. ${cta(first)}`,
      `Libro ${first.title}, de la serie ${series}`,
      hashtags(first, [series, noun(first)])
    )
    pins[pins.length - 1].key = `series:${slugify(series)}`
  }

  for (const b of books) {
    const sb = seriesBoard(b)
    const tb = themeBoards(b)
    const lvl = level(b)
    const n = total(b)
    const what = contentsLine(b)
    const kids = audience(b) === 'kids'
    const pocket = /6\s*x\s*9/.test(b.trim)
    const base = [noun(b), kids ? 'niños' : b.type === 'coloring' ? 'colorear' : 'pasatiempos']
    add(
      b,
      boardKey(sb.name, sb.description),
      'cover',
      image(b, 'cover'),
      `${b.title}: ${n} ${noun(b)}${kids && noun(b) === 'pasatiempos' ? ' para niños' : ''}${lvl ? ` ${lvl}` : ''}`,
      `${b.subtitle ? `${b.subtitle}. ` : ''}${what && b.contents.length > 1 ? `Incluye ${what}.` : ''}${b.type === 'puzzles' ? ' Con soluciones al final.' : ''} ${cta(b)}`,
      `Portada del libro ${b.title}`,
      hashtags(b, base)
    )
    add(
      b,
      boardKey(tb.theme.name, tb.theme.description),
      'inside',
      image(b, 'inside'),
      `Así es por dentro ${b.title}`,
      b.type === 'coloring'
        ? `Cada página es un diseño distinto${b.coloring === 'mandala' ? ': flores, estrellas, encajes y formas geométricas' : ''}, impreso a una cara para que los rotuladores no traspasen. Colorear ayuda a desconectar y a concentrarse.`
        : kids
          ? `Páginas con retos a su medida: ${what || noun(b)}. Perfecto para las vacaciones, los viajes en coche o una tarde sin pantallas.`
          : `Cuadrículas amplias y letra clara${what ? `: ${what}` : ''}. Unos minutos al día para entrenar la memoria, la lógica y la concentración.`,
      `Páginas interiores de ${b.title}`,
      hashtags(b, kids ? ['aprenderjugando', 'sinpantallas'] : b.type === 'coloring' ? ['antiestres', 'colorearpararelajarse'] : ['mentesana', 'ejerciciosmentales'])
    )
    add(
      b,
      boardKey(tb.gift.name, tb.gift.description),
      'includes',
      image(b, 'includes'),
      kids ? `Regalo para niños: ${b.title}` : `Idea de regalo: ${b.title}${lvl ? ` (${lvl})` : ''}`,
      `${b.title} trae ${what || `${n} ${noun(b)}`}. Un regalo ${kids ? 'que entretiene sin pantallas' : 'original y práctico'} para Navidad, Reyes o un cumpleaños. ${cta(b)}`,
      `Portada de ${b.title} y lista de lo que incluye`,
      hashtags(b, ['ideasderegalo', kids ? 'regalosparaniños' : 'regalosoriginales'])
    )
    if (b.images.includes('Montaje del libro.png'))
      add(
        b,
        boardKey(pocket ? 'Pasatiempos para viajes y vacaciones' : sb.name, pocket ? 'Libros de pasatiempos para llevar de viaje, a la playa o en vacaciones.' : sb.description),
        'mockup',
        'Montaje del libro.png',
        pocket ? `${b.title}: el libro de bolsillo para tus viajes` : `${b.title}, abierto: mira sus páginas`,
        pocket
          ? `Pequeño y ligero (15 × 23 cm) para el tren, el avión o la playa. ${what ? `${what[0].toUpperCase()}${what.slice(1)}.` : ''} ${cta(b)}`
          : `${b.subtitle || `${n} ${noun(b)}`}. ${b.series ? `Volumen ${b.volume} de la serie ${b.series}. ` : ''}${cta(b)}`,
        `Montaje del libro ${b.title} abierto`,
        hashtags(b, pocket ? ['viajes', 'vacaciones'] : base)
      )
  }
  return { boards, pins }
}

// ------------------------------------------------------------------ to the calendar
export interface SuggestSchedule {
  /** null = no dates (the pins stay as ideas). */
  start: string | null
  /** Days between board publications (1 = a board every day). */
  everyDays: number
  time: string
  /** Days that already hold a publication (skipped). */
  busy?: Set<string>
}

/**
 * The chosen suggestions as a `pinterest/1` plan (books by id), one publication per board: all
 * the pins of a board go out the same day (the user uploads whole boards), boards on
 * consecutive free days in suggestion order.
 */
export function suggestionsToPlan(s: Suggestions, chosen: Set<string>, schedule: SuggestSchedule): Record<string, unknown> {
  const pins = s.pins.filter((p) => chosen.has(p.key))
  const boardOrder = [...new Set(pins.map((p) => p.boardKey))]
  const days = schedule.start ? freeDays(schedule.start, schedule.everyDays, boardOrder.length, schedule.busy ?? new Set()) : []
  const dayOf = new Map(boardOrder.map((k, i) => [k, days[i] ?? null]))
  const order = boardOrder.flatMap((k) => pins.filter((p) => p.boardKey === k))
  return {
    nitebooks: 'pinterest/1',
    name: 'Sugerencias de publicaciones',
    boards: s.boards.filter((b) => dayOf.has(b.key)).map((b) => ({ id: b.key, name: b.name, description: b.description, color: b.color })),
    pins: order.map((p) => ({
      board: p.boardKey,
      book: p.bookId,
      image: p.image ?? '',
      title: p.title,
      description: p.description,
      altText: p.altText,
      hashtags: p.hashtags,
      // no own link: the pin follows the store link saved on the book (also when it changes later)
      link: '',
      ...(schedule.start ? { date: dayOf.get(p.boardKey), time: schedule.time } : { status: 'idea' }),
      notes: p.link ? '' : 'Sin enlace: guárdalo en el libro (menú «⋯» → Subido a Etsy/KDP) o escríbelo en el pin.'
    }))
  }
}
