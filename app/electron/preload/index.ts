import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../../src/shared/api'

const inv = (ch: string) => (...args: unknown[]) => ipcRenderer.invoke(ch, ...args)

function on<T>(channel: string, cb: (v: T) => void): () => void {
  const fn = (_e: unknown, v: T) => cb(v)
  ipcRenderer.on(channel, fn)
  return () => ipcRenderer.removeListener(channel, fn)
}

const api: Api = {
  app: { info: inv('app:info') as Api['app']['info'] },
  settings: { get: inv('settings:get') as any, set: inv('settings:set') as any },
  backend: {
    status: inv('backend:status') as any,
    restart: inv('backend:restart') as any,
    onStatus: (cb) => on('backend:status', cb)
  },
  library: {
    list: inv('library:list') as any,
    listTrash: inv('library:listTrash') as any,
    get: inv('library:get') as any,
    create: inv('library:create') as any,
    save: inv('library:save') as any,
    duplicate: inv('library:duplicate') as any,
    setMarks: inv('library:setMarks') as any,
    trash: inv('library:trash') as any,
    restore: inv('library:restore') as any,
    purge: inv('library:purge') as any,
    saveThumb: inv('library:saveThumb') as any,
    importAsset: inv('library:importAsset') as any,
    writeAsset: inv('library:writeAsset') as any,
    absPath: inv('library:absPath') as any,
    openFolder: inv('library:openFolder') as any,
    rootDir: inv('library:rootDir') as any,
    diskUsage: inv('library:diskUsage') as any
  },
  resources: {
    listText: inv('res:listText') as any,
    readText: inv('res:readText') as any,
    writeText: inv('res:writeText') as any,
    deleteText: inv('res:deleteText') as any,
    importText: inv('res:importText') as any,
    exportText: inv('res:exportText') as any,
    readJson: inv('res:readJson') as any,
    writeJson: inv('res:writeJson') as any,
    markRemoved: inv('res:markRemoved') as any,
    importFile: inv('res:importFile') as any,
    deleteFile: inv('res:deleteFile') as any,
    readFileText: inv('res:readFileText') as any
  },
  dialog: {
    openFile: inv('dialog:openFile') as any,
    saveFile: inv('dialog:saveFile') as any,
    selectFolder: inv('dialog:selectFolder') as any
  },
  shell: { openPath: inv('shell:openPath') as any, showItem: inv('shell:showItem') as any },
  exporter: {
    run: inv('export:run') as any,
    pack: inv('export:pack') as any,
    onProgress: (cb) => on('export:progress', cb)
  },
  print: {
    ready: (p) => ipcRenderer.send('print:ready', p),
    error: (m) => ipcRenderer.send('print:error', m)
  },
  lexicon: {
    index: inv('lexicon:index') as any,
    theme: inv('lexicon:theme') as any,
    phrases: inv('lexicon:phrases') as any
  },
  publications: {
    bookImages: inv('pub:bookImages') as any,
    exportPosts: inv('pub:exportPosts') as any,
    folders: inv('pub:folders') as any,
    removeFolders: inv('pub:removeFolders') as any,
    openFolder: inv('pub:openFolder') as any,
    saveText: inv('pub:saveText') as any
  },
  usage: {
    set: inv('usage:set') as any,
    counts: inv('usage:counts') as any
  },
  test: {
    setNextOpenFile: inv('test:setNextOpenFile') as any
  }
}

contextBridge.exposeInMainWorld('api', api)
