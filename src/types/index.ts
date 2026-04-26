export interface Track {
  id: string
  title: string
  artist: string
  album: string
  duration: number // seconds
  cover: string
  genre: string
  year: number
  liked: boolean
  plays: number
  addedAt: string
  source: 'local' | 'soundcloud' | 'spotify' | 'youtube'
  audioUrl?: string // blob: URL for local files, http for remote
}

export interface Album {
  id: string
  title: string
  artist: string
  cover: string
  year: number
  trackCount: number
  genre: string
}

export interface Playlist {
  id: string
  name: string
  description: string
  cover: string
  coverMode?: 'auto' | 'custom'
  trackIds: string[]
  createdAt: string
  isOwned: boolean
}

export interface PlayerState {
  currentTrack: Track | null
  isPlaying: boolean
  playbackStatus: 'idle' | 'resolving' | 'loading' | 'ready' | 'error'
  playbackError: string | null
  progress: number // 0-1
  volume: number   // 0-1
  isMuted: boolean
  isShuffled: boolean
  repeatMode: 'none' | 'one' | 'all'
  queue: Track[]
  queueIndex: number
  playQueueIds: string[]
  playQueueIndex: number
  playlists: Playlist[]
}

export interface ImportSource {
  id: string
  name: string
  type: 'spotify' | 'youtube' | 'local' | 'soundcloud'
  connected: boolean
  tracksCount?: number
  icon: string
}
