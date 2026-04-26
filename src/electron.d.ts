interface SoundCloudProgress {
  current: number
  total: number
  track: string
}

interface SoundCloudPlaylistLite {
  id: string
  title: string
  user: string
  cover: string
  trackCount: number
  permalink: string
}

interface SoundCloudPlaylistFull {
  id: string
  title: string
  user: string
  description: string
  cover: string
  trackCount: number
  tracks: import('./types').Track[]
}

interface SoundCloudResult {
  ok: boolean
  tracks?: import('./types').Track[]
  playlistName?: string | null
  error?: string
}

interface SpotifyProgress {
  current: number
  total: number
  track: string
}

interface SpotifyTrackListItem {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  cover: string
  spotifyUrl: string
}

interface SpotifyExportResult {
  ok: boolean
  playlistName?: string
  tracks?: SpotifyTrackListItem[]
  error?: string
}

type UpdateStatus =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'available'; version?: string }
  | { status: 'not-available'; version?: string }
  | { status: 'downloading'; percent?: number }
  | { status: 'downloaded'; version?: string }
  | { status: 'error'; error?: string }

interface ProxyConfig {
  enabled: boolean
  server: string
}

interface Window {
  electron?: {
    minimize?: () => void
    maximize?: () => void
    close?: () => void
    openExternal?: (url: string) => Promise<{ ok: boolean }>
    updates?: {
      check: () => Promise<{ ok: boolean; version?: string | null; error?: string }>
      install: () => Promise<{ ok: boolean; error?: string }>
      onStatus: (cb: (payload: UpdateStatus) => void) => () => void
    }
    proxy?: {
      get: () => Promise<{ ok: boolean; config?: ProxyConfig; error?: string }>
      save: (config: ProxyConfig) => Promise<{ ok: boolean; config?: ProxyConfig; error?: string }>
    }
    soundcloud?: {
      import: (url: string) => Promise<SoundCloudResult>
      resolveStream: (scId: string) => Promise<{ ok: boolean; audioUrl?: string; error?: string }>
      search: (query: string, limit?: number) => Promise<{ ok: boolean; tracks?: import('./types').Track[]; error?: string }>
      searchPlaylists: (query: string, limit?: number) => Promise<{ ok: boolean; playlists?: SoundCloudPlaylistLite[]; error?: string }>
      fetchPlaylist: (playlistId: string | number) => Promise<{ ok: boolean; playlist?: SoundCloudPlaylistFull; error?: string }>
      onProgress: (cb: (progress: SoundCloudProgress) => void) => () => void
    }
    spotify?: {
      exportPlaylist: (url: string) => Promise<SpotifyExportResult>
      onProgress: (cb: (progress: SpotifyProgress) => void) => () => void
    }
  }
}
