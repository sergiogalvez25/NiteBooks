import { app, type BrowserWindow } from 'electron'
import { join } from 'node:path'

export function loadRenderer(win: BrowserWindow, hash = ''): Promise<void> {
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    return win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#${hash}`)
  }
  return win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
}
