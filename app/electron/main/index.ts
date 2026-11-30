import { app, BrowserWindow, shell, protocol } from 'electron'
import { join } from 'node:path'
import { backend } from './backend'
import { registerIpc } from './ipc'
import { registerAssetProtocol } from './protocol'
import { loadRenderer } from './window'

export const APP_NAME = 'NiteBooks'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'estudio',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: true, stream: true }
  }
])

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1280,
    minHeight: 800,
    show: false,
    title: APP_NAME,
    // In development the exe is electron.exe; give the window the NiteBooks icon.
    icon: app.isPackaged ? undefined : join(app.getAppPath(), 'build', 'icon.png'),
    backgroundColor: '#0b0d12',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  mainWindow.on('ready-to-show', () => {
    if (!process.env.ESTUDIO_E2E) mainWindow?.show()
    else mainWindow?.showInactive()
  })
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })
  void loadRenderer(mainWindow, '/')
}

app.setName(APP_NAME)

app.whenReady().then(() => {
  registerAssetProtocol()
  registerIpc(() => mainWindow)
  backend.onStatus((s) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('backend:status', s)
  })
  void backend.start()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  backend.stop()
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => backend.stop())
