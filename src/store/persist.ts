import type { Track, Playlist } from '../types'

const STORAGE_KEY = 'noir_player_state'

interface PersistedState {
  tracks: Track[]     // all imported tracks (without audioUrl — can't persist blobs)
  playlists: Playlist[]
  volume: number
  isMuted: boolean
}

const stripBlob = (url: string) => (url.startsWith('blob:') ? '' : url)

export function saveState(tracks: Track[], playlists: Playlist[], volume: number, isMuted: boolean) {
  try {
    // audioUrl and blob: covers can't survive a restart; everything else is kept
    const cleanTracks = tracks.map(t => ({
      ...t,
      audioUrl: undefined,
      cover: stripBlob(t.cover),
    }))
    const cleanPlaylists = playlists.map(p => ({
      ...p,
      cover: stripBlob(p.cover),
    }))

    const data: PersistedState = {
      tracks: cleanTracks,
      playlists: cleanPlaylists,
      volume,
      isMuted,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Storage full or unavailable
  }
}

export function loadState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as PersistedState
  } catch {
    return null
  }
}

export function clearState() {
  localStorage.removeItem(STORAGE_KEY)
}
