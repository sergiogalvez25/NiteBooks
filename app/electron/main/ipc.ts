import { ipcMain, dialog, shell, BrowserWindow, app } from 'electron'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { readdir, stat, statfs } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import { Library } from './library'
import { Resources, type TextResourceKind, type FileResourceKind, type JsonResource } from './resources'
import { getSettings, updateSettings } from './settings'
import { backend } from './backend'
import { exportBook, saveMarketingPack, type ExportOptions, type PackImage } from './exporter'
import { UsageLedger, lexiconIndex, lexiconPhrases, lexiconTheme } from './lexicon'
import type { Book, BookMarks, BookType } from '../../src/lib/model'
import type { AppSettings } from '../../src/shared/settings'
import type { PinPostExport } from '../../src/shared/api'

export const library = new Library(() => getSettings().libraryDir)
export const resources = new Resources(() => getSettings().libraryDir)
export const usage = new UsageLedger(() => getSettings().libraryDir)

function initLibrary(): void {
  library.ensure()
  resources.seed()
}

export function registerIpc(getWin: () => BrowserWindow | null): void {
  initLibrary()
  const h = <A extends any[], R>(ch: string, fn: (...a: A) => R | Promise<R>) =>
    ipcMain.handle(ch, (_e, ...args) => fn(...(args as A)))

  // App / settings
  h('app:info', () => ({ version: app.getVersion(), e2e: !!process.env.ESTUDIO_E2E, platform: process.platform }))
  h('settings:get', () => getSettings())
  h('settings:set', (patch: Partial<AppSettings>) => {
    const before = getSettings()
    const next = updateSettings(patch)
    if (patch.libraryDir && patch.libraryDir !== before.libraryDir) initLibrary()
    if (patch.pythonPath !== undefined && patch.pythonPath !== before.pythonPath) void backend.restart()
    return next
  })

  // Backend
  h('backend:status', () => backend.status)
  h('backend:restart', () => backend.restart())

  // Library
  h('library:list', () => library.list())
  h('library:listTrash', () => library.listTrash())
  h('library:get', (id: string) => library.get(id))
  h('library:create', (type: BookType, title: string) => library.create(type, title))
  h('library:save', (book: Book) => library.save(book))
  h('library:duplicate', (id: string) => library.duplicate(id))
  h('library:setMarks', (id: string, marks: BookMarks) => library.setMarks(id, marks))
  h('library:trash', (id: string) => library.trash(id))
  h('library:restore', (id: string) => library.restore(id))
  h('library:purge', (id: string) => {
    library.purge(id)
    usage.removeBook(id)
  })

  // Publicaciones (Pinterest planner): a book's sales images and saving exported plans.
  h('pub:bookImages', (id: string) => {
    const out: { name: string; url: string; file: string }[] = []
    // The book's export folder is the one whose marker names it (never created here).
    const root = library.exportsRoot
    if (!existsSync(root)) return out
    let dir = ''
    for (const d of readdirSync(root, { withFileTypes: true })) {
      if (!d.isDirectory()) continue
      try {
        if (JSON.parse(readFileSync(join(root, d.name, '.nitebooks-libro.json'), 'utf-8')).bookId === id) {
          dir = join(root, d.name, 'Imágenes')
          break
        }
      } catch {
        /* not a book folder */
      }
    }
    if (!dir || !existsSync(dir)) return out
    const rel = relative(library.exportsRoot, dir).split(sep).map(encodeURIComponent).join('/')
    for (const name of readdirSync(dir).sort((a, b) => a.localeCompare(b, 'es'))) {
      if (!/\.(png|jpe?g)$/i.test(name)) continue
      out.push({ name, url: `estudio://export/${rel}/${encodeURIComponent(name)}`, file: join(dir, name) })
    }
    return out
  })
  h('pub:saveText', (dest: string, content: string) => writeFileSync(dest, content, 'utf-8'))
  // One folder per pin under Exportados/Pinterest/<board>/<date - title>: its images and a text file.
  // Board publications ready to upload by hand: <library>/Pinterest/<date - board>/
  const pinterestRoot = () => join(library.root, 'Pinterest')
  const okName = (s: string) => !!s && !/[<>:"/\\|?*\x00-\x1f]/.test(s) && s !== '.' && s !== '..'
  h('pub:exportPosts', (posts: PinPostExport[]) => {
    const root = pinterestRoot()
    const dirs: string[] = []
    for (const p of posts) {
      if (!okName(p.folder)) throw new Error('Nombre de carpeta no válido')
      const dir = join(root, p.folder)
      mkdirSync(dir, { recursive: true })
      // a re-export replaces the previous images of this publication
      for (const f of readdirSync(dir)) if (/\.(png|jpe?g)$/i.test(f)) rmSync(join(dir, f), { force: true })
      for (const img of p.images) {
        const src = resolve(img.src)
        if (!src.startsWith(resolve(library.exportsRoot) + sep) || !okName(img.name) || !existsSync(src)) continue
        copyFileSync(src, join(dir, img.name))
      }
      writeFileSync(join(dir, 'Publicaciones.txt'), '\ufeff' + p.text, 'utf-8')
      dirs.push(dir)
    }
    return { root, dirs }
  })
  h('pub:folders', async () => {
    const root = pinterestRoot()
    const names = existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []
    const folders = await Promise.all(names.map(async (name) => ({ name, bytes: await dirSize(join(root, name)) })))
    // exports of the previous version (one folder per pin, under Exportados)
    const legacy = join(library.exportsRoot, 'Pinterest')
    return { root, folders, legacyBytes: existsSync(legacy) ? await dirSize(legacy) : 0 }
  })
  h('pub:removeFolders', (names: string[], legacy = false) => {
    const root = pinterestRoot()
    for (const n of names) {
      if (!okName(n)) throw new Error('Nombre de carpeta no válido')
      rmSync(join(root, n), { recursive: true, force: true })
    }
    if (legacy) rmSync(join(library.exportsRoot, 'Pinterest'), { recursive: true, force: true })
  })
  h('pub:openFolder', (dir: string) => {
    const d = resolve(dir)
    if (d !== resolve(library.root) && !d.startsWith(resolve(library.root) + sep)) throw new Error('Carpeta no válida')
    mkdirSync(d, { recursive: true })
    return shell.openPath(d)
  })
  h('library:diskUsage', async () => {
    const root = library.root
    const top = existsSync(root) ? readdirSync(root, { withFileTypes: true }) : []
    const parts = { books: 0, exports: 0, pinterest: 0, trash: 0, other: 0 }
    const partOf: Record<string, keyof typeof parts> = { books: 'books', Exportados: 'exports', Pinterest: 'pinterest', trash: 'trash' }
    await Promise.all(
      top.map(async (d) => {
        const p = join(root, d.name)
        const bytes = d.isDirectory() ? await dirSize(p) : await stat(p).then((s) => s.size).catch(() => 0)
        parts[partOf[d.name] ?? 'other'] += bytes
      })
    )
    const total = Object.values(parts).reduce((a, b) => a + b, 0)
    const disk = await statfs(root)
      .then((s) => ({ free: s.bavail * s.bsize, size: s.blocks * s.bsize }))
      .catch(() => null)
    return { root, total, parts, disk }
  })

  // Lexicon (bundled) and usage ledger
  h('lexicon:index', () => lexiconIndex())
  h('lexicon:theme', (id: string) => lexiconTheme(id))
  h('lexicon:phrases', () => lexiconPhrases())
  h('usage:set', (bookId: string, pageId: string, words: string[], clues: string[]) => usage.set(bookId, pageId, words, clues))
  h('usage:counts', (excludeBookId?: string) => usage.counts(excludeBookId))
  h('library:saveThumb', (id: string, dataUrl: string) => library.saveThumb(id, dataUrl))
  h('library:importAsset', (id: string, src: string) => library.importAsset(id, src))
  h('library:writeAsset', (id: string, name: string, data: string, encoding: 'utf-8' | 'base64') =>
    library.writeAsset(id, name, encoding === 'base64' ? Buffer.from(data, 'base64') : data)
  )
  h('library:absPath', (id: string, rel: string) => library.absPath(id, rel))
  h('library:openFolder', (id?: string, sub?: string) => {
    // "exports": the readable export folder (of the book, or the whole Exportados folder).
    if (sub === 'exports') {
      const dir = id ? library.exportDirFor(id) : library.exportsRoot
      mkdirSync(dir, { recursive: true })
      return shell.openPath(dir)
    }
    const p = id ? library.absPath(id, sub ?? '.') : library.root
    return shell.openPath(p)
  })
  h('library:rootDir', () => library.root)

  // Resources
  h('res:listText', (k: TextResourceKind) => resources.listText(k))
  h('res:readText', (k: TextResourceKind, id: string) => resources.readText(k, id))
  h('res:writeText', (k: TextResourceKind, id: string, c: string) => resources.writeText(k, id, c))
  h('res:deleteText', (k: TextResourceKind, id: string) => resources.deleteText(k, id))
  h('res:importText', (k: TextResourceKind, src: string) => resources.importText(k, src))
  h('res:exportText', (k: TextResourceKind, id: string, dest: string) => resources.exportText(k, id, dest))
  h('res:readJson', (f: JsonResource) => resources.readJson(f))
  h('res:writeJson', (f: JsonResource, d: unknown) => resources.writeJson(f, d))
  h('res:markRemoved', (f: JsonResource, id: string) => resources.markRemoved(f, id))
  h('res:importFile', (k: FileResourceKind, src: string) => resources.importFile(k, src))
  h('res:deleteFile', (k: FileResourceKind, name: string) => resources.deleteFile(k, name))
  h('res:readFileText', (rel: string) => resources.readFileText(rel))

  // Dialogs (e2e tests can queue the answer of the next "open file" dialog)
  const testOpenQueue: string[] = []
  if (process.env.ESTUDIO_E2E) h('test:setNextOpenFile', (p: string) => void testOpenQueue.push(p))
  h('dialog:openFile', async (opts: { title?: string; filters?: Electron.FileFilter[]; multi?: boolean }) => {
    if (process.env.ESTUDIO_E2E && testOpenQueue.length) return [testOpenQueue.shift()!]
    const r = await dialog.showOpenDialog(getWin()!, {
      title: opts.title,
      filters: opts.filters,
      properties: opts.multi ? ['openFile', 'multiSelections'] : ['openFile']
    })
    return r.canceled ? [] : r.filePaths
  })
  h('dialog:saveFile', async (opts: { title?: string; defaultPath?: string; filters?: Electron.FileFilter[] }) => {
    const r = await dialog.showSaveDialog(getWin()!, opts)
    return r.canceled ? null : r.filePath
  })
  h('dialog:selectFolder', async (title?: string) => {
    const r = await dialog.showOpenDialog(getWin()!, { title, properties: ['openDirectory', 'createDirectory'] })
    return r.canceled ? null : r.filePaths[0]
  })
  h('shell:openPath', (p: string) => shell.openPath(p))
  h('shell:showItem', (p: string) => shell.showItemInFolder(p))

  // Export
  h('export:pack', (bookId: string, kind: 'images' | 'etsy', images: PackImage[]) => saveMarketingPack(bookId, kind, images))
  h('export:run', (bookId: string, opts: ExportOptions) =>
    exportBook(bookId, opts, (msg) => getWin()?.webContents.send('export:progress', msg))
  )
}

/** Bytes of a folder and everything inside it. */
async function dirSize(dir: string): Promise<number> {
  let total = 0
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  await Promise.all(
    entries.map(async (e) => {
      const p = join(dir, e.name)
      if (e.isDirectory()) total += await dirSize(p)
      else if (e.isFile()) total += await stat(p).then((s) => s.size).catch(() => 0)
    })
  )
  return total
}
