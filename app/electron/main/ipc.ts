import { ipcMain, dialog, shell, BrowserWindow, app } from 'electron'
import { mkdirSync } from 'node:fs'
import { Library } from './library'
import { Resources, type TextResourceKind, type FileResourceKind, type JsonResource } from './resources'
import { getSettings, updateSettings } from './settings'
import { backend } from './backend'
import { exportBook, saveMarketingPack, type ExportOptions, type PackImage } from './exporter'
import { UsageLedger, lexiconIndex, lexiconPhrases, lexiconTheme } from './lexicon'
import type { Book, BookType } from '../../src/lib/model'
import type { AppSettings } from '../../src/shared/settings'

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
  h('library:trash', (id: string) => library.trash(id))
  h('library:restore', (id: string) => library.restore(id))
  h('library:purge', (id: string) => {
    library.purge(id)
    usage.removeBook(id)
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
