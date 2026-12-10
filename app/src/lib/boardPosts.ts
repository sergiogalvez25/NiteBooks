/**
 * Board publications: every pin of a board scheduled for the same day is published together
 * (the user uploads whole boards to Pinterest). The calendar, the export and the "free space"
 * action work on these groups instead of on single pins.
 */
import { addDays, hashtagLine, pinProblems, PIN_LIMITS, safeName, type Pin, type PinBoard } from './publications'

export interface BoardPost {
  /** "boardId|date" (date empty when not scheduled). */
  key: string
  boardId: string
  date: string | null
  /** Earliest time of its pins. */
  time: string
  /** In publishing order. */
  pins: Pin[]
  /** Every pin is published. */
  published: boolean
  /** Some (not all) pins are published. */
  partial: boolean
}

export const postKey = (boardId: string, date: string | null) => `${boardId}|${date ?? ''}`

/** Pins grouped by board and day: by date and time, unscheduled ones last. Pin order: time, then plan order. */
export function boardPosts(pins: Pin[]): BoardPost[] {
  const map = new Map<string, Pin[]>()
  for (const p of pins) {
    const k = postKey(p.boardId, p.date)
    map.set(k, [...(map.get(k) ?? []), p])
  }
  const posts = [...map.entries()].map(([key, list]) => {
    const ordered = list.map((p, i) => ({ p, i })).sort((a, b) => a.p.time.localeCompare(b.p.time) || a.i - b.i).map((x) => x.p)
    const done = ordered.filter((p) => p.status === 'published').length
    return {
      key,
      boardId: ordered[0].boardId,
      date: ordered[0].date,
      time: ordered[0].time,
      pins: ordered,
      published: done === ordered.length,
      partial: done > 0 && done < ordered.length
    }
  })
  return posts.sort((a, b) => {
    if (a.date && b.date) return a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.key.localeCompare(b.key)
    if (a.date) return -1
    if (b.date) return 1
    return a.key.localeCompare(b.key)
  })
}

export function postsByDate(posts: BoardPost[]): Map<string, BoardPost[]> {
  const out = new Map<string, BoardPost[]>()
  for (const p of posts) if (p.date) out.set(p.date, [...(out.get(p.date) ?? []), p])
  return out
}

/** Folder of an exported publication: "2026-12-11 - Hora del Sudoku · Libros de sudokus". */
export function postFolderName(post: Pick<BoardPost, 'date'>, boardName: string): string {
  return safeName(`${post.date ?? 'Sin fecha'} - ${boardName}`, 90)
}

/** "01 - Título del pin.png" */
export function postImageName(index: number, pin: Pick<Pin, 'title'>, ext = '.png'): string {
  return `${String(index + 1).padStart(2, '0')} - ${safeName(pin.title, 60)}${ext}`
}

const RULE = '═'.repeat(60)

/**
 * One text file for the whole publication: the board, then every pin in order with what has to be
 * pasted in Pinterest (title, description with hashtags, link, alt text) and its image file.
 */
export function boardPostText(
  post: BoardPost,
  board: Pick<PinBoard, 'name' | 'description'> | undefined,
  bookOf: (id: string | null) => { title: string; link: string } | undefined,
  imageNames: (string | null)[]
): string {
  const n = post.pins.length
  const lines = [
    `PUBLICACIÓN DE PINTEREST: ${board?.name ?? '(sin tablero)'}`,
    '',
    `Fecha: ${post.date ? `${post.date} a las ${post.time}` : 'Sin fecha'}`,
    `Pines: ${n}`,
    ...(board?.description ? ['', 'Descripción del tablero:', board.description] : []),
    ''
  ]
  post.pins.forEach((p, i) => {
    const book = bookOf(p.bookId)
    const link = p.link || book?.link || ''
    const tags = hashtagLine(p.hashtags)
    const pasted = [p.description, tags].filter(Boolean).join('\n\n')
    const problems = pinProblems({ ...p, link })
    if (pasted.length > PIN_LIMITS.description) problems.push(`La descripción con hashtags ocupa ${pasted.length} caracteres (Pinterest admite ${PIN_LIMITS.description}): quita algún hashtag.`)
    lines.push(
      RULE,
      `PIN ${i + 1} DE ${n}${p.status === 'published' ? ' (ya publicado)' : ''}`,
      RULE,
      `Imagen: ${imageNames[i] ?? '(ninguna: elige una imagen en el pin)'}`,
      `Libro: ${book?.title ?? '(ninguno)'}`,
      '',
      '── TÍTULO ──',
      p.title,
      '',
      '── DESCRIPCIÓN CON HASHTAGS (para pegar) ──',
      pasted || '(vacía)',
      '',
      '── ENLACE ──',
      link || '(pendiente: añade el enlace de la tienda)',
      '',
      '── TEXTO ALTERNATIVO ──',
      p.altText || '(vacío)',
      ''
    )
    if (problems.length) lines.push('── AVISOS ──', ...problems.map((x) => `• ${x}`), '')
    if (p.notes) lines.push('── NOTAS INTERNAS (no se publican) ──', p.notes, '')
  })
  // CRLF everywhere (also inside descriptions) for the Windows Notepad
  return lines.join('\n').replace(/\r?\n/g, '\r\n')
}

/** Days that already hold a publication (optionally only published ones). */
export function busyDays(pins: Pin[], onlyPublished = false): Set<string> {
  return new Set(pins.filter((p) => p.date && (!onlyPublished || p.status === 'published')).map((p) => p.date!))
}

/** `count` days from `start`, every `everyDays`, skipping the busy ones. */
export function freeDays(start: string, everyDays: number, count: number, busy: Set<string>): string[] {
  const out: string[] = []
  for (let d = start, guard = 0; out.length < count && guard < 5000; guard++) {
    if (!busy.has(d)) {
      out.push(d)
      d = addDays(d, Math.max(1, everyDays))
    } else d = addDays(d, 1)
  }
  return out
}

/**
 * Re-plans the calendar as one board per day: the pending (scheduled, not published) pins of each
 * board move to a single day, boards in the order of their first pending pin. Published pins and
 * pins without a date stay as they are; days with published pins are skipped.
 */
export function regroupByBoard(pins: Pin[], opts: { start: string; everyDays: number; time: string }): Pin[] {
  const pending = pins.filter((p) => p.date && p.status !== 'published')
  const first = new Map<string, string>()
  for (const p of pending) {
    const k = `${p.date} ${p.time}`
    if (!first.has(p.boardId) || k < first.get(p.boardId)!) first.set(p.boardId, k)
  }
  const order = [...first.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([id]) => id)
  const days = freeDays(opts.start, opts.everyDays, order.length, busyDays(pins, true))
  const dayOf = new Map(order.map((id, i) => [id, days[i]]))
  // keep each board's pins in their previous order
  const rank = new Map([...pending].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)).map((p, i) => [p.id, i]))
  const sorted = [...pins].sort((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1))
  return sorted.map((p) => (p.date && p.status !== 'published' ? { ...p, date: dayOf.get(p.boardId)!, time: opts.time, status: p.status === 'idea' ? 'scheduled' : p.status } : p))
}
