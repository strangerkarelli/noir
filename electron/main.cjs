const { app, BrowserWindow, ipcMain, shell, session } = require('electron')
const path = require('path')
const fs = require('fs')
const { autoUpdater } = require('electron-updater')
const { importUrl, resolveStreamById, searchTracks, searchPlaylists, fetchPlaylist } = require('./soundcloud.cjs')
const { exportPlaylist: exportSpotifyPlaylist } = require('./spotify-exporter.cjs')

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged
const appIcon = path.join(__dirname, '../build/icon.ico')
autoUpdater.autoDownload = true
autoUpdater.autoInstallOnAppQuit = true

function proxyConfigPath() {
  return path.join(app.getPath('userData'), 'proxy.json')
}

function normalizeProxyConfig(config) {
  return {
    enabled: Boolean(config?.enabled),
    server: typeof config?.server === 'string' ? config.server.trim() : '',
  }
}

function loadProxyConfig() {
  try {
    return normalizeProxyConfig(JSON.parse(fs.readFileSync(proxyConfigPath(), 'utf8')))
  } catch {
    return { enabled: false, server: '' }
  }
}

function saveProxyConfig(config) {
  const next = normalizeProxyConfig(config)
  fs.mkdirSync(path.dirname(proxyConfigPath()), { recursive: true })
  fs.writeFileSync(proxyConfigPath(), JSON.stringify(next, null, 2), 'utf8')
  return next
}

async function applyProxyConfig(config) {
  const next = normalizeProxyConfig(config)
  if (!next.enabled || !next.server) {
    delete process.env.HTTP_PROXY
    delete process.env.HTTPS_PROXY
    delete process.env.ALL_PROXY
    await session.defaultSession.setProxy({ mode: 'direct' })
    return { ok: true, config: next }
  }

  process.env.HTTP_PROXY = next.server
  process.env.HTTPS_PROXY = next.server
  process.env.ALL_PROXY = next.server
  await session.defaultSession.setProxy({
    proxyRules: next.server,
    proxyBypassRules: '<local>',
  })
  return { ok: true, config: next }
}

function sendUpdateStatus(payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('update-status', payload)
  }
}

function setupAutoUpdater() {
  if (isDev) return

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ status: 'checking' })
  })
  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({ status: 'available', version: info.version })
  })
  autoUpdater.on('update-not-available', (info) => {
    sendUpdateStatus({ status: 'not-available', version: info.version })
  })
  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({ status: 'downloading', percent: Math.round(progress.percent || 0) })
  })
  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({ status: 'downloaded', version: info.version })
  })
  autoUpdater.on('error', (error) => {
    sendUpdateStatus({ status: 'error', error: error?.message || String(error) })
  })

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((error) => {
      sendUpdateStatus({ status: 'error', error: error?.message || String(error) })
    })
  }, 3500)
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#121212',
    icon: appIcon,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })

  if (isDev) {
    win.loadURL('http://127.0.0.1:5173')
    // win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })
}

app.whenReady().then(async () => {
  const initialProxyConfig = loadProxyConfig()
  await applyProxyConfig(initialProxyConfig).catch((error) => {
    sendUpdateStatus({ status: 'error', error: `Proxy error: ${error?.message || String(error)}` })
  })
  createWindow()
  setupAutoUpdater()

  ipcMain.on('window-minimize', () => {
    BrowserWindow.getFocusedWindow()?.minimize()
  })
  ipcMain.on('window-maximize', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.isMaximized() ? win.unmaximize() : win.maximize()
  })
  ipcMain.on('window-close', () => {
    BrowserWindow.getFocusedWindow()?.close()
  })

  ipcMain.handle('open-external', async (_event, url) => {
    if (typeof url !== 'string') return { ok: false }
    if (!url.startsWith('http://') && !url.startsWith('https://')) return { ok: false }
    await shell.openExternal(url)
    return { ok: true }
  })

  ipcMain.handle('updates-check', async () => {
    if (isDev) return { ok: false, error: 'Updates are available only in the packaged app.' }
    try {
      const result = await autoUpdater.checkForUpdates()
      return { ok: true, version: result?.updateInfo?.version || null }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  ipcMain.handle('updates-install', async () => {
    if (isDev) return { ok: false, error: 'Updates are available only in the packaged app.' }
    autoUpdater.quitAndInstall(false, true)
    return { ok: true }
  })

  ipcMain.handle('proxy-get', async () => {
    return { ok: true, config: loadProxyConfig() }
  })

  ipcMain.handle('proxy-save', async (_event, config) => {
    try {
      const saved = saveProxyConfig(config)
      await applyProxyConfig(saved)
      return { ok: true, config: saved }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  ipcMain.handle('soundcloud-import', async (event, url) => {
    const win = BrowserWindow.getFocusedWindow()
    try {
      const result = await importUrl(url, (progress) => {
        win?.webContents.send('soundcloud-progress', progress)
      })
      return { ok: true, ...result }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  ipcMain.handle('soundcloud-search', async (_event, query, limit) => {
    try {
      const tracks = await searchTracks(query, typeof limit === 'number' ? limit : undefined)
      return { ok: true, tracks }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  ipcMain.handle('soundcloud-search-playlists', async (_event, query, limit) => {
    try {
      const playlists = await searchPlaylists(query, typeof limit === 'number' ? limit : undefined)
      return { ok: true, playlists }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  ipcMain.handle('soundcloud-fetch-playlist', async (_event, playlistId) => {
    try {
      const playlist = await fetchPlaylist(playlistId)
      return { ok: true, playlist }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  ipcMain.handle('soundcloud-resolve-stream', async (_event, scId) => {
    try {
      const audioUrl = await resolveStreamById(scId)
      return { ok: true, audioUrl }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  ipcMain.handle('spotify-export-playlist', async (event, url) => {
    const win = BrowserWindow.getFocusedWindow()
    try {
      const result = await exportSpotifyPlaylist(url, (progress) => {
        win?.webContents.send('spotify-progress', progress)
      })
      return { ok: true, ...result }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
