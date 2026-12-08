import { join, basename, extname } from 'node:path'
import { existsSync, mkdirSync, readFileSync, readdirSync, copyFileSync, rmSync, writeFileSync } from 'node:fs'
import { bundledResourcesDir } from './paths'
import { safeJoin, writeAtomic } from './library'

function readUtf8(p: string): string {
  return readFileSync(p, 'utf-8').replace(/^\uFEFF/, '')
}

export type TextResourceKind = 'wordlists' | 'clues'
export type FileResourceKind = 'fonts' | 'svg-assets'
// fastbooks.json: the user's own Fast Books catalogue and archived entries (not bundled).
// publications.json: Pinterest boards, pins and calendar (Publicaciones; not bundled).
const JSON_FILES = ['fonts/fonts.json', 'svg-assets/assets.json', 'palettes.json', 'templates.json', 'fastbooks.json', 'publications.json'] as const
export type JsonResource = (typeof JSON_FILES)[number]

export interface TextResourceInfo {
  id: string
  name: string
  count: number
}

/** User-editable copy of the bundled resources, living in <library>/resources. */
export class Resources {
  constructor(private readonly libRootFn: () => string) {}

  get root(): string {
    return join(this.libRootFn(), 'resources')
  }

  /** Copy bundled resources that were never seeded before (deleted ones are not restored). */
  seed(): void {
    const src = bundledResourcesDir()
    mkdirSync(this.root, { recursive: true })
    const markerFile = join(this.root, '.seeded.json')
    let seeded: string[] = []
    try {
      seeded = JSON.parse(readUtf8(markerFile))
    } catch {
      seeded = []
    }
    const seededSet = new Set(seeded)
    const walk = (rel: string) => {
      const dir = join(src, rel)
      if (!existsSync(dir)) return
      for (const name of readdirSync(dir, { withFileTypes: true })) {
        const r = rel ? `${rel}/${name.name}` : name.name
        if (name.isDirectory()) {
          mkdirSync(join(this.root, r), { recursive: true })
          walk(r)
        } else {
          const dst = join(this.root, r)
          if (seededSet.has(r) && !JSON_FILES.includes(r as JsonResource)) continue
          if (JSON_FILES.includes(r as JsonResource) && existsSync(dst)) {
            this.mergeJsonList(join(src, r), dst)
          } else if (!existsSync(dst)) {
            copyFileSync(join(src, r), dst)
          }
          seededSet.add(r)
        }
      }
    }
    walk('')
    writeFileSync(markerFile, JSON.stringify([...seededSet], null, 2))
  }

  /** Add bundled entries (by id) missing from the user's json list. */
  private mergeJsonList(srcFile: string, dstFile: string): void {
    try {
      const src = JSON.parse(readUtf8(srcFile))
      const dst = JSON.parse(readUtf8(dstFile))
      if (!Array.isArray(src) || !Array.isArray(dst)) return
      const removed: string[] = []
      const ids = new Set(dst.map((x: any) => x.id))
      const markers = join(this.root, '.removed.json')
      try {
        removed.push(...JSON.parse(readUtf8(markers)))
      } catch {
        /* none */
      }
      let changed = false
      for (const item of src) {
        if (!ids.has(item.id) && !removed.includes(`${basename(dstFile)}:${item.id}`)) {
          dst.push(item)
          changed = true
        } else if (item.builtin) {
          // Bundled entries are refreshed from the app (files, metrics, licence).
          const i = dst.findIndex((x: any) => x.id === item.id)
          if (i >= 0 && JSON.stringify(dst[i]) !== JSON.stringify({ ...dst[i], ...item })) {
            dst[i] = { ...dst[i], ...item }
            changed = true
          }
        }
      }
      if (changed) writeAtomic(dstFile, JSON.stringify(dst, null, 2))
    } catch {
      /* keep user file */
    }
  }

  markRemoved(file: JsonResource, id: string): void {
    const markers = join(this.root, '.removed.json')
    let removed: string[] = []
    try {
      removed = JSON.parse(readUtf8(markers))
    } catch {
      removed = []
    }
    removed.push(`${basename(file)}:${id}`)
    writeFileSync(markers, JSON.stringify(removed, null, 2))
  }

  private textDir(kind: TextResourceKind): string {
    const d = join(this.root, kind)
    mkdirSync(d, { recursive: true })
    return d
  }

  listText(kind: TextResourceKind): TextResourceInfo[] {
    const dir = this.textDir(kind)
    return readdirSync(dir)
      .filter((f) => f.endsWith('.txt'))
      .map((f) => {
        const content = readUtf8(join(dir, f))
        const lines = content.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'))
        const header = content.match(/^#\s*nombre:\s*(.+)$/im)
        return { id: basename(f, '.txt'), name: header ? header[1].trim() : prettify(basename(f, '.txt')), count: lines.length }
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }

  readText(kind: TextResourceKind, id: string): string {
    return readUtf8(safeJoin(this.textDir(kind), `${id}.txt`))
  }

  writeText(kind: TextResourceKind, id: string, content: string): string {
    const clean = slug(id)
    writeAtomic(safeJoin(this.textDir(kind), `${clean}.txt`), content)
    return clean
  }

  deleteText(kind: TextResourceKind, id: string): void {
    rmSync(safeJoin(this.textDir(kind), `${id}.txt`), { force: true })
  }

  /** Import a txt/csv file. CSV: first column (wordlists) or "word;clue" pairs (clues). */
  importText(kind: TextResourceKind, srcPath: string): string {
    const raw = readUtf8(srcPath)
    const ext = extname(srcPath).toLowerCase()
    let lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (ext === '.csv') {
      lines = lines.map((l) => {
        const cols = l.split(/[;,\t]/).map((c) => c.trim().replace(/^"|"$/g, ''))
        return kind === 'clues' ? `${cols[0]};${cols.slice(1).join(', ')}` : cols[0]
      })
    }
    const name = basename(srcPath, extname(srcPath))
    let id = slug(name)
    let i = 2
    while (existsSync(join(this.textDir(kind), `${id}.txt`))) id = `${slug(name)}-${i++}`
    return this.writeText(kind, id, `# nombre: ${name}\n${lines.join('\n')}\n`)
  }

  exportText(kind: TextResourceKind, id: string, destPath: string): void {
    copyFileSync(safeJoin(this.textDir(kind), `${id}.txt`), destPath)
  }

  readJson(file: JsonResource): any {
    const f = safeJoin(this.root, file)
    if (!existsSync(f)) return []
    return JSON.parse(readUtf8(f))
  }

  writeJson(file: JsonResource, data: unknown): void {
    if (!JSON_FILES.includes(file)) throw new Error('Recurso no permitido')
    const f = safeJoin(this.root, file)
    mkdirSync(join(f, '..'), { recursive: true })
    writeAtomic(f, JSON.stringify(data, null, 2))
  }

  importFile(kind: FileResourceKind, srcPath: string): string {
    const dir = join(this.root, kind)
    mkdirSync(dir, { recursive: true })
    const ext = extname(srcPath).toLowerCase()
    const base = basename(srcPath, extname(srcPath)).replace(/[^\w-]+/g, '_')
    let name = `${base}${ext}`
    let i = 2
    while (existsSync(join(dir, name))) name = `${base}_${i++}${ext}`
    copyFileSync(srcPath, join(dir, name))
    return name
  }

  deleteFile(kind: FileResourceKind, name: string): void {
    rmSync(safeJoin(join(this.root, kind), name), { force: true })
  }

  readFileText(rel: string): string {
    return readUtf8(safeJoin(this.root, rel))
  }
}

export function slug(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'lista'
  )
}

function prettify(id: string): string {
  const s = id.replace(/[-_]+/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}
