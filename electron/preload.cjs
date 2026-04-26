const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  updates: {
    check: () => ipcRenderer.invoke('updates-check'),
    install: () => ipcRenderer.invoke('updates-install'),
    onStatus: (cb) => {
      const handler = (_event, payload) => cb(payload)
      ipcRenderer.on('update-status', handler)
      return () => ipcRenderer.removeListener('update-status', handler)
    },
  },
  proxy: {
    get: () => ipcRenderer.invoke('proxy-get'),
    save: (config) => ipcRenderer.invoke('proxy-save', config),
  },
  soundcloud: {
    import: (url) => ipcRenderer.invoke('soundcloud-import', url),
    resolveStream: (scId) => ipcRenderer.invoke('soundcloud-resolve-stream', scId),
    search: (query, limit) => ipcRenderer.invoke('soundcloud-search', query, limit),
    searchPlaylists: (query, limit) => ipcRenderer.invoke('soundcloud-search-playlists', query, limit),
    fetchPlaylist: (playlistId) => ipcRenderer.invoke('soundcloud-fetch-playlist', playlistId),
    onProgress: (cb) => {
      const handler = (_event, progress) => cb(progress)
      ipcRenderer.on('soundcloud-progress', handler)
      return () => ipcRenderer.removeListener('soundcloud-progress', handler)
    },
  },
  spotify: {
    exportPlaylist: (url) => ipcRenderer.invoke('spotify-export-playlist', url),
    onProgress: (cb) => {
      const handler = (_event, progress) => cb(progress)
      ipcRenderer.on('spotify-progress', handler)
      return () => ipcRenderer.removeListener('spotify-progress', handler)
    },
  },
})
