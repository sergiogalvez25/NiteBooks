import { BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { loadRenderer } from './window'
import { library } from './ipc'
import { backend } from './backend'
import { exportFileNames, metadataJson, metadataText } from '../../src/lib/metadataExport'
import { uid, type ExportRecord } from '../../src/lib/model'

export type ExportTarget = 'kdp' | 'a4' | 'letter'

export interface ExportOptions {
  targets: ExportTarget[]
  includeSolutions: boolean
  singleSided: boolean
  metadata: boolean
}

export interface PrintReady {
  pageCount: number
  pages: { widthPt: number; heightPt: number }[]
  fonts: string[]
}

export interface ValidationReport {
  ok: boolean
  pageCount: number
  pages: { index: number; widthPt: number; heightPt: number; ok: boolean }[]
  fonts: { name: string; embedded: boolean }[]
  errors: string[]
  warnings: string[]
}

export interface ExportFileResult {
  target: ExportTarget | 'metadata'
  file: string
  pageCount: number
  validation: ValidationReport | null
}

export interface ExportResult {
  files: ExportFileResult[]
  ok: boolean
}

async function renderPdf(bookId: string, target: ExportTarget, opts: ExportOptions): Promise<{ pdf: Buffer; ready: PrintReady }> {
  const win = new BrowserWindow({
    show: false,
    width: 1200,
    height: 1600,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      offscreen: false
    }
  })
  try {
    const ready = await new Promise<PrintReady>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('La maquetación para imprimir tardó demasiado.')), 180_000)
      const onReady = (e: Electron.IpcMainEvent, payload: PrintReady) => {
        if (e.sender !== win.webContents) return
        cleanup()
        resolve(payload)
      }
      const onError = (e: Electron.IpcMainEvent, message: string) => {
        if (e.sender !== win.webContents) return
        cleanup()
        reject(new Error(message))
      }
      const cleanup = () => {
        clearTimeout(timer)
        ipcMain.removeListener('print:ready', onReady)
        ipcMain.removeListener('print:error', onError)
      }
      ipcMain.on('print:ready', onReady)
      ipcMain.on('print:error', onError)
      const q = new URLSearchParams({
        book: bookId,
        target,
        solutions: opts.includeSolutions ? '1' : '0',
        single: opts.singleSided ? '1' : '0'
      })
      loadRenderer(win, `/print?${q.toString()}`).catch((err) => {
        cleanup()
        reject(err)
      })
    })
    const pdf = await win.webContents.printToPDF({
      preferCSSPageSize: true,
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      generateTaggedPDF: false
    })
    return { pdf, ready }
  } finally {
    win.destroy()
  }
}

async function validate(file: string, ready: PrintReady): Promise<ValidationReport | null> {
  const port = backend.status.port
  if (backend.status.state !== 'ready' || !port) return null
  try {
    const r = await fetch(`http://127.0.0.1:${port}/validate/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file, expectedPages: ready.pageCount, expectedSizes: ready.pages })
    })
    if (!r.ok) return null
    return (await r.json()) as ValidationReport
  } catch {
    return null
  }
}

export async function exportBook(bookId: string, opts: ExportOptions, progress: (msg: string) => void): Promise<ExportResult> {
  const book = library.get(bookId)
  const names = exportFileNames(book)
  const outDir = join(library.bookDir(bookId), 'exports')
  mkdirSync(outDir, { recursive: true })
  const files: ExportFileResult[] = []
  const records: ExportRecord[] = []
  let kdpPages = book.pages.length

  for (const target of opts.targets) {
    progress(target === 'kdp' ? 'Maquetando el interior KDP…' : `Maquetando el imprimible ${target === 'a4' ? 'A4' : 'Carta'}…`)
    const { pdf, ready } = await renderPdf(bookId, target, opts)
    const file = join(outDir, names[target])
    writeFileSync(file, pdf)
    progress('Validando el PDF…')
    const validation = await validate(file, ready)
    if (target === 'kdp') kdpPages = ready.pageCount
    files.push({ target, file, pageCount: ready.pageCount, validation })
    const warnings = validation ? [...validation.errors, ...validation.warnings] : ['No se pudo validar (motor de generación no disponible).']
    records.push({ id: uid(), at: new Date().toISOString(), target, file, pages: ready.pageCount, ok: !!validation?.ok, warnings })
  }

  if (opts.metadata) {
    progress('Escribiendo la ficha…')
    const txt = join(outDir, names.metaTxt)
    const json = join(outDir, names.metaJson)
    writeFileSync(txt, '﻿' + metadataText(book, kdpPages), 'utf-8')
    writeFileSync(json, JSON.stringify(metadataJson(book, kdpPages), null, 2), 'utf-8')
    files.push({ target: 'metadata', file: txt, pageCount: 0, validation: null })
    records.push({ id: uid(), at: new Date().toISOString(), target: 'metadata', file: txt, pages: 0, ok: true, warnings: [] })
  }

  const fresh = library.get(bookId)
  fresh.exports = [...records, ...(fresh.exports ?? [])].slice(0, 50)
  if (files.some((f) => f.target !== 'metadata')) fresh.status = 'exported'
  library.save(fresh)
  progress('')
  return { files, ok: files.every((f) => f.target === 'metadata' || f.validation?.ok !== false) }
}
