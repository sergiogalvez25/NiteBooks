/**
 * Publications (Pinterest planner): boards, pins linked to library books, a publishing calendar
 * and the `pinterest/1` JSON format to load or save whole plans. Pure functions (tested).
 * Dates are local calendar days ("YYYY-MM-DD") and times "HH:mm": no time zones involved.
 */

/** Pinterest limits (help centre, 2026): checked as warnings, never truncated silently. */
export const PIN_LIMITS = { title: 100, description: 500, altText: 500, boardName: 50, boardDescription: 500 } as const

export const PLAN_FORMAT = 'pinterest/1'

export type PinStatus = 'idea' | 'ready' | 'scheduled' | 'published'

export const PIN_STATUSES: PinStatus[] = ['idea', 'ready', 'scheduled', 'published']

export const PIN_STATUS_LABEL: Record<PinStatus, string> = {
  idea: 'Idea',
  ready: 'Lista',
  scheduled: 'Programada',
  published: 'Publicada'
}

/** Board colours offered in the interface (also the default cycle for new boards). */
export const BOARD_COLORS = ['#e60023', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#db2777', '#0891b2', '#52796f', '#b5543a', '#1f2937']

export interface PinBoard {
  id: string
  name: string
  description: string
  color: string
  createdAt: string
}

export interface Pin {
  id: string
  boardId: string
  title: string
  description: string
  /** Destination link (Amazon, Etsy, Gumroad…). */
  link: string
  altText: string
  /** Without "#". */
  hashtags: string[]
  /** Library book this pin promotes. */
  bookId: string | null
  /** Image file in the book's "Imágenes" export folder; null = the book's thumbnail. */
  image: string | null
  /** Publishing day (YYYY-MM-DD) or null when not scheduled yet. */
  date: string | null
  /** Publishing time (HH:mm). */
  time: string
  status: PinStatus
  notes: string
  createdAt: string
  updatedAt: string
}

export interface PublicationsState {
  version: 1
  boards: PinBoard[]
  pins: Pin[]
}

export const EMPTY_PUBLICATIONS: PublicationsState = { version: 1, boards: [], pins: [] }

export const DEFAULT_TIME = '10:00'

// ------------------------------------------------------------------ small helpers
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

export function newId(prefix: string): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${rnd}`
}

export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function isTime(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
}

/** "9:5" or "9:05" → "09:05"; anything else → null. */
function normTime(v: unknown): string | null {
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(str(v).trim())
  if (!m) return null
  const t = `${m[1].padStart(2, '0')}:${m[2].padStart(2, '0')}`
  return isTime(t) ? t : null
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}

/** ISO weekday: 1 Monday … 7 Sunday. */
export function weekday(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return w === 0 ? 7 : w
}

export function todayLocal(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function normalizeHashtags(v: unknown): string[] {
  const raw = Array.isArray(v) ? v.map(str) : str(v).split(/[\s,;]+/)
  const out: string[] = []
  for (const t of raw) {
    const tag = t.trim().replace(/^#+/, '').replace(/\s+/g, '')
    if (tag && !out.some((o) => o.toLowerCase() === tag.toLowerCase())) out.push(tag)
  }
  return out
}

export function slugify(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tablero'
  )
}

/** Pinterest limits a pin breaks (texts for the interface). */
export function pinProblems(p: Pick<Pin, 'title' | 'description' | 'altText' | 'link'>): string[] {
  const out: string[] = []
  if (!p.title.trim()) out.push('Falta el título.')
  if (p.title.length > PIN_LIMITS.title) out.push(`El título supera los ${PIN_LIMITS.title} caracteres.`)
  if (p.description.length > PIN_LIMITS.description) out.push(`La descripción supera los ${PIN_LIMITS.description} caracteres.`)
  if (p.altText.length > PIN_LIMITS.altText) out.push(`El texto alternativo supera los ${PIN_LIMITS.altText} caracteres.`)
  if (p.link && !/^https?:\/\/\S+$/i.test(p.link)) out.push('El enlace debe empezar por http:// o https://.')
  return out
}

// ------------------------------------------------------------------ stored state
function normalizeBoard(b: any, i: number, now: string): PinBoard | null {
  if (!isObj(b) || !str(b.id) || !str(b.name).trim()) return null
  return {
    id: str(b.id),
    name: str(b.name).trim(),
    description: str(b.description),
    color: /^#[0-9a-f]{6}$/i.test(str(b.color)) ? str(b.color) : BOARD_COLORS[i % BOARD_COLORS.length],
    createdAt: str(b.createdAt) || now
  }
}

function normalizePin(p: any, boardIds: Set<string>, now: string): Pin | null {
  if (!isObj(p) || !str(p.id) || !boardIds.has(str(p.boardId))) return null
  const status = PIN_STATUSES.includes(p.status) ? (p.status as PinStatus) : 'idea'
  return {
    id: str(p.id),
    boardId: str(p.boardId),
    title: str(p.title),
    description: str(p.description),
    link: str(p.link),
    altText: str(p.altText),
    hashtags: normalizeHashtags(p.hashtags),
    bookId: str(p.bookId) || null,
    image: str(p.image) || null,
    date: isDate(p.date) ? p.date : null,
    time: normTime(p.time) ?? DEFAULT_TIME,
    status,
    notes: str(p.notes),
    createdAt: str(p.createdAt) || now,
    updatedAt: str(p.updatedAt) || now
  }
}

/** Accepts whatever is on disk (or nothing) and returns a valid state. */
export function normalizePublications(raw: unknown, now = new Date().toISOString()): PublicationsState {
  if (!isObj(raw)) return { ...EMPTY_PUBLICATIONS, boards: [], pins: [] }
  const boards = (Array.isArray(raw.boards) ? raw.boards : []).map((b, i) => normalizeBoard(b, i, now)).filter((b): b is PinBoard => !!b)
  const ids = new Set(boards.map((b) => b.id))
  const pins = (Array.isArray(raw.pins) ? raw.pins : []).map((p) => normalizePin(p, ids, now)).filter((p): p is Pin => !!p)
  return { version: 1, boards, pins }
}

// ------------------------------------------------------------------ calendar
/** Sort key: scheduled pins by date and time, unscheduled ones last. */
export function comparePins(a: Pin, b: Pin): number {
  if (a.date && b.date) return a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.title.localeCompare(b.title)
  if (a.date) return -1
  if (b.date) return 1
  return a.createdAt.localeCompare(b.createdAt)
}

/** Six Monday-first weeks covering the month (month: 1–12). */
export function monthGrid(year: number, month: number): string[][] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  let d = addDays(first, 1 - weekday(first))
  const weeks: string[][] = []
  for (let w = 0; w < 6; w++) {
    const week: string[] = []
    for (let i = 0; i < 7; i++) {
      week.push(d)
      d = addDays(d, 1)
    }
    weeks.push(week)
  }
  return weeks
}

export function pinsByDate(pins: Pin[]): Map<string, Pin[]> {
  const out = new Map<string, Pin[]>()
  for (const p of [...pins].sort(comparePins)) {
    if (!p.date) continue
    out.set(p.date, [...(out.get(p.date) ?? []), p])
  }
  return out
}

export interface ScheduleRule {
  /** First day (YYYY-MM-DD). */
  start: string
  /** Days between publishing days (1 = every day). */
  everyDays: number
  /** Publishing times of each day, in order. */
  times: string[]
  /** Allowed ISO weekdays (1 Monday … 7 Sunday); empty = all. */
  weekdays: number[]
}

/** The next `count` free slots of a rule, skipping the ones already taken ("date time"). */
export function scheduleSlots(rule: ScheduleRule, count: number, taken: Set<string> = new Set()): { date: string; time: string }[] {
  const out: { date: string; time: string }[] = []
  const times = rule.times.length ? rule.times : [DEFAULT_TIME]
  let day = rule.start
  for (let guard = 0; out.length < count && guard < 5000; guard++) {
    if (!rule.weekdays.length || rule.weekdays.includes(weekday(day))) {
      for (const t of times) {
        if (out.length >= count) break
        if (!taken.has(`${day} ${t}`)) out.push({ date: day, time: t })
      }
    }
    day = addDays(day, Math.max(1, rule.everyDays))
  }
  return out
}

// ------------------------------------------------------------------ pinterest/1 import
export interface PlanBookRef {
  id: string
  title: string
}

export interface PlanImportResult {
  ok: boolean
  errors: string[]
  warnings: string[]
  /** Boards to create. */
  boards: PinBoard[]
  /** Pins to add (their boardId points to an existing or a new board). */
  pins: Pin[]
  /** Existing pins left out because they were already in the plan. */
  skipped: number
}

const WEEKDAY_NAMES: Record<string, number> = { lunes: 1, martes: 2, miercoles: 3, miércoles: 3, jueves: 4, viernes: 5, sabado: 6, sábado: 6, domingo: 7 }

function parseWeekdays(v: unknown, warnings: string[]): number[] {
  if (!Array.isArray(v)) return []
  const out: number[] = []
  for (const x of v) {
    const n = typeof x === 'number' ? x : WEEKDAY_NAMES[str(x).toLowerCase().trim()]
    if (Number.isInteger(n) && n >= 1 && n <= 7) {
      if (!out.includes(n)) out.push(n)
    } else warnings.push(`"schedule.weekdays": «${str(x)}» no es un día válido (1–7 o lunes…domingo).`)
  }
  return out
}

/**
 * Reads a `pinterest/1` plan against the current boards and library books. Never mutates the
 * state: returns the boards and pins to add. Boards are matched by name (case-insensitive) and
 * pins already present (same board, title and day) are skipped, so a file can be uploaded twice.
 */
export function parsePinPlan(input: unknown, state: PublicationsState, books: PlanBookRef[], now = new Date().toISOString()): PlanImportResult {
  const errors: string[] = []
  const warnings: string[] = []
  const res = (): PlanImportResult => ({ ok: false, errors, warnings, boards: [], pins: [], skipped: 0 })
  let doc: any = input
  if (typeof input === 'string') {
    try {
      doc = JSON.parse(input.replace(/^﻿/, ''))
    } catch (e: any) {
      errors.push(`El archivo no es JSON válido: ${e?.message ?? e}`)
      return res()
    }
  }
  if (!isObj(doc)) {
    errors.push('El archivo debe ser un objeto JSON con "boards" y "pins".')
    return res()
  }
  if (doc.nitebooks !== PLAN_FORMAT) errors.push(`Falta "nitebooks": "${PLAN_FORMAT}" (o el valor no es ese).`)
  if (doc.boards !== undefined && !Array.isArray(doc.boards)) errors.push('"boards" debe ser una lista.')
  if (doc.pins !== undefined && !Array.isArray(doc.pins)) errors.push('"pins" debe ser una lista.')
  if (!Array.isArray(doc.boards) && !Array.isArray(doc.pins)) errors.push('El archivo no tiene "boards" ni "pins".')
  if (errors.length) return res()

  // Boards: file key (id or name) → board id.
  const newBoards: PinBoard[] = []
  const boardKey = new Map<string, string>()
  const all = () => [...state.boards, ...newBoards]
  const findByName = (name: string) => all().find((b) => b.name.toLowerCase() === name.toLowerCase())
  const addBoard = (name: string, description = '', color = ''): PinBoard => {
    const b: PinBoard = {
      id: newId('board'),
      name,
      description,
      color: /^#[0-9a-f]{6}$/i.test(color) ? color : BOARD_COLORS[(state.boards.length + newBoards.length) % BOARD_COLORS.length],
      createdAt: now
    }
    newBoards.push(b)
    return b
  }
  for (const [i, b] of (doc.boards ?? []).entries()) {
    const where = `Tablero ${i + 1}`
    if (!isObj(b)) {
      errors.push(`${where}: debe ser un objeto.`)
      continue
    }
    const name = str(b.name).trim()
    if (!name) {
      errors.push(`${where}: falta "name".`)
      continue
    }
    if (name.length > PIN_LIMITS.boardName) warnings.push(`${where} («${name}»): el nombre supera los ${PIN_LIMITS.boardName} caracteres de Pinterest.`)
    if (str(b.description).length > PIN_LIMITS.boardDescription) warnings.push(`${where} («${name}»): la descripción supera los ${PIN_LIMITS.boardDescription} caracteres.`)
    const board = findByName(name) ?? addBoard(name, str(b.description), str(b.color))
    boardKey.set(name.toLowerCase(), board.id)
    if (str(b.id)) boardKey.set(str(b.id).toLowerCase(), board.id)
  }

  // Schedule rule for pins without a date.
  let rule: ScheduleRule | null = null
  if (doc.schedule !== undefined) {
    const s = doc.schedule
    if (!isObj(s) || !isDate(s.start)) errors.push('"schedule.start" debe ser una fecha AAAA-MM-DD.')
    else {
      const times = (Array.isArray(s.times) ? s.times : [s.times ?? DEFAULT_TIME]).map((t: unknown) => {
        const n = normTime(t)
        if (!n) warnings.push(`"schedule.times": «${str(t)}» no es una hora HH:mm; se ignora.`)
        return n
      })
      const everyDays = s.everyDays === undefined ? 1 : Number(s.everyDays)
      if (!Number.isInteger(everyDays) || everyDays < 1 || everyDays > 60) errors.push('"schedule.everyDays" debe ser un número entero de 1 a 60.')
      rule = { start: s.start, everyDays: Math.max(1, Math.min(60, everyDays || 1)), times: times.filter((t: string | null): t is string => !!t).sort(), weekdays: parseWeekdays(s.weekdays, warnings) }
    }
  }

  // Pins.
  const pins: Pin[] = []
  let skipped = 0
  const bookByKey = new Map<string, string>()
  for (const b of books) {
    bookByKey.set(b.id.toLowerCase(), b.id)
    if (!bookByKey.has(b.title.toLowerCase().trim())) bookByKey.set(b.title.toLowerCase().trim(), b.id)
  }
  const same = (x: Pin, p: Pin) => x.boardId === p.boardId && x.title.trim().toLowerCase() === p.title.trim().toLowerCase()
  // A pin with a day is repeated if the same board has the same title that day; one without a
  // day (the rule will date it) if the same board already has that title at all.
  const exists = (p: Pin) => [...state.pins, ...pins].some((x) => same(x, p) && (!p.date || x.date === p.date))
  const keepIdea = new Set<Pin>()
  for (const [i, p] of (doc.pins ?? []).entries()) {
    const where = `Pin ${i + 1}`
    if (!isObj(p)) {
      errors.push(`${where}: debe ser un objeto.`)
      continue
    }
    const title = str(p.title).trim()
    if (!title) {
      errors.push(`${where}: falta "title".`)
      continue
    }
    const label = `${where} («${title.slice(0, 40)}»)`
    const ref = str(p.board).trim()
    if (!ref) {
      errors.push(`${label}: falta "board" (id o nombre del tablero).`)
      continue
    }
    let boardId = boardKey.get(ref.toLowerCase()) ?? findByName(ref)?.id
    if (!boardId) {
      boardId = addBoard(ref).id
      boardKey.set(ref.toLowerCase(), boardId)
      warnings.push(`${label}: el tablero «${ref}» no estaba en "boards"; se crea.`)
    }
    let bookId: string | null = null
    if (str(p.book).trim()) {
      bookId = bookByKey.get(str(p.book).trim().toLowerCase()) ?? null
      if (!bookId) warnings.push(`${label}: no hay ningún libro «${str(p.book)}» en la biblioteca; el pin queda sin libro.`)
    }
    let date: string | null = null
    if (p.date !== undefined && p.date !== null && p.date !== '') {
      if (isDate(p.date)) date = p.date
      else warnings.push(`${label}: la fecha «${str(p.date)}» no es AAAA-MM-DD; queda sin programar.`)
    }
    let time = DEFAULT_TIME
    if (p.time !== undefined && p.time !== '') {
      const t = normTime(p.time)
      if (t) time = t
      else warnings.push(`${label}: la hora «${str(p.time)}» no es HH:mm; se usa ${DEFAULT_TIME}.`)
    }
    let status: PinStatus = date ? 'scheduled' : 'idea'
    if (p.status !== undefined) {
      if (PIN_STATUSES.includes(p.status)) status = p.status
      else warnings.push(`${label}: estado «${str(p.status)}» desconocido (idea, ready, scheduled o published).`)
    }
    const pin: Pin = {
      id: newId('pin'),
      boardId,
      title,
      description: str(p.description),
      link: str(p.link).trim(),
      altText: str(p.altText),
      hashtags: normalizeHashtags(p.hashtags),
      bookId,
      image: str(p.image).trim() || null,
      date,
      time,
      status,
      notes: str(p.notes),
      createdAt: now,
      updatedAt: now
    }
    for (const w of pinProblems(pin)) warnings.push(`${label}: ${w}`)
    if (exists(pin)) {
      skipped++
      continue
    }
    if (p.status === 'idea') keepIdea.add(pin)
    pins.push(pin)
  }

  // Calendar: pins without a day take the free slots of the rule, in file order (except the
  // ones marked "idea" on purpose and the published ones).
  if (rule) {
    const taken = new Set([...state.pins, ...pins].filter((p) => p.date).map((p) => `${p.date} ${p.time}`))
    const targets = pins.filter((p) => !p.date && !keepIdea.has(p) && p.status !== 'published')
    const slots = scheduleSlots(rule, targets.length, taken)
    targets.forEach((p, i) => {
      p.date = slots[i].date
      p.time = slots[i].time
      if (p.status === 'idea') p.status = 'scheduled'
    })
  }
  if (skipped) warnings.push(`${skipped} pin(es) ya estaban en la planificación y no se repiten.`)
  const ok = errors.length === 0
  return { ok, errors, warnings, boards: ok ? newBoards : [], pins: ok ? pins : [], skipped }
}

export function applyImport(state: PublicationsState, r: PlanImportResult): PublicationsState {
  if (!r.ok) return state
  return { version: 1, boards: [...state.boards, ...r.boards], pins: [...state.pins, ...r.pins] }
}

// ------------------------------------------------------------------ export
/** The plan as a `pinterest/1` document (books by title; images by file name). */
export function toPlanJson(state: PublicationsState, books: PlanBookRef[]): Record<string, unknown> {
  const used = new Set<string>()
  const key = new Map<string, string>()
  for (const b of state.boards) {
    let k = slugify(b.name)
    for (let n = 2; used.has(k); n++) k = `${slugify(b.name)}-${n}`
    used.add(k)
    key.set(b.id, k)
  }
  const title = (id: string | null) => (id ? books.find((b) => b.id === id)?.title ?? '' : '')
  return {
    nitebooks: PLAN_FORMAT,
    boards: state.boards.map((b) => ({ id: key.get(b.id), name: b.name, description: b.description, color: b.color })),
    pins: [...state.pins].sort(comparePins).map((p) => ({
      board: key.get(p.boardId),
      title: p.title,
      description: p.description,
      link: p.link,
      altText: p.altText,
      hashtags: p.hashtags,
      book: title(p.bookId),
      image: p.image ?? '',
      date: p.date ?? '',
      time: p.time,
      status: p.status,
      notes: p.notes
    }))
  }
}

function csvCell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/**
 * CSV with the columns of Pinterest's bulk upload. Pinterest needs a public image URL in "Media
 * URL": the file name goes there as a reminder of which image to host.
 */
export function toPinterestCsv(state: PublicationsState, linkOf: (p: Pin) => string = (p) => p.link): string {
  const head = ['Title', 'Media URL', 'Pinterest board', 'Thumbnail', 'Description', 'Link', 'Publish date', 'Keywords']
  const board = (id: string) => state.boards.find((b) => b.id === id)?.name ?? ''
  const rows = [...state.pins]
    .filter((p) => p.status !== 'published')
    .sort(comparePins)
    .map((p) => [
      p.title,
      p.image ?? '',
      board(p.boardId),
      '',
      [p.description, p.hashtags.map((h) => `#${h}`).join(' ')].filter(Boolean).join(' '),
      linkOf(p),
      p.date ? `${p.date}T${p.time}:00` : '',
      p.hashtags.join(', ')
    ])
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

// ------------------------------------------------------------------ export a pin (images + text)
/** File/folder name safe on Windows: no reserved characters, no trailing dots or spaces. */
export function safeName(s: string, max = 80): string {
  const clean = s
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .replace(/[. ]+$/, '')
  return clean || 'Sin título'
}

/** Folder of one exported pin: "2026-12-11 10.00 - Título" (sorted by date in the explorer). */
export function pinExportFolder(p: Pick<Pin, 'date' | 'time' | 'title'>): string {
  const when = p.date ? `${p.date} ${p.time.replace(':', '.')}` : 'Sin fecha'
  return safeName(`${when} - ${p.title}`, 90)
}

export function hashtagLine(tags: string[]): string {
  return tags.map((t) => `#${t}`).join(' ')
}

/** Everything needed to publish the pin by hand, ready to copy and paste. */
export function pinExportText(p: Pin, board: Pick<PinBoard, 'name'> | undefined, bookTitle: string | null, images: string[], bookLink = ''): string {
  const tags = hashtagLine(p.hashtags)
  const when = p.date ? `${p.date} a las ${p.time}` : 'Sin fecha'
  // the pin's own link wins; else the store link saved on the book
  p = { ...p, link: p.link || bookLink }
  const lines = [
    `PIN DE PINTEREST: ${p.title}`,
    '',
    `Tablero: ${board?.name ?? '(sin tablero)'}`,
    `Fecha de publicación: ${when}`,
    `Estado: ${PIN_STATUS_LABEL[p.status]}`,
    `Libro: ${bookTitle ?? '(ninguno)'}`,
    `Enlace: ${p.link || '(pendiente: añade el enlace de la tienda)'}`,
    `Imágenes: ${images.length ? images.join(', ') : '(ninguna)'}`,
    '',
    '── TÍTULO ──',
    p.title,
    '',
    '── DESCRIPCIÓN ──',
    p.description,
    '',
    '── HASHTAGS ──',
    tags || '(sin hashtags)',
    '',
    '── DESCRIPCIÓN CON HASHTAGS (para pegar) ──',
    [p.description, tags].filter(Boolean).join('\n\n'),
    '',
    '── TEXTO ALTERNATIVO ──',
    p.altText || '(vacío)',
    ''
  ]
  const problems = pinProblems(p)
  const pasted = [p.description, tags].filter(Boolean).join('\n\n')
  if (pasted.length > PIN_LIMITS.description) problems.push(`La descripción con hashtags ocupa ${pasted.length} caracteres (Pinterest admite ${PIN_LIMITS.description}): quita algún hashtag.`)
  if (problems.length) lines.push('── AVISOS ──', ...problems.map((x) => `• ${x}`), '')
  if (p.notes) lines.push('── NOTAS INTERNAS (no se publican) ──', p.notes, '')
  return lines.join('\r\n')
}
