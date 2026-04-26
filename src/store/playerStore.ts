import { useState, useCallback, useEffect, useRef, createContext, useContext } from 'react'
import type { PlayerState, Track, Playlist } from '../types'
// mockData no longer used — all tracks come from import or persistence
import { audioEngine } from '../audio/engine'
import { saveState, loadState } from './persist'

// One-time cleanup of persisted state: remove duplicate tracks (keep first seen,
// propagate liked=true if any copy was liked) and dedup trackIds within each playlist.
// Handles data saved before the dedup guard was added.
function dedupPersisted(tracks: Track[], playlists: Playlist[]): { tracks: Track[]; playlists: Playlist[] } {
  const seen = new Map<string, Track>()
  for (const t of tracks) {
    const existing = seen.get(t.id)
    if (existing) {
      if (t.liked && !existing.liked) existing.liked = true
    } else {
      seen.set(t.id, { ...t })
    }
  }
  const uniqueTracks = Array.from(seen.values())
  const cleanPlaylists = playlists.map(p => ({
    ...p,
    coverMode: p.coverMode || 'auto',
    trackIds: Array.from(new Set(p.trackIds)),
  }))
  return { tracks: uniqueTracks, playlists: cleanPlaylists }
}

function buildInitialState(): PlayerState {
  const persisted = loadState()
  const base: PlayerState = {
    currentTrack: null,
    isPlaying: false,
    playbackStatus: 'idle',
    playbackError: null,
    progress: 0,
    volume: 0.8,
    isMuted: false,
    isShuffled: false,
    repeatMode: 'none',
    queue: [],
    queueIndex: -1,
    playQueueIds: [],
    playQueueIndex: -1,
    playlists: [],
  }
  if (!persisted) return base
  const { tracks, playlists } = dedupPersisted(persisted.tracks, persisted.playlists)
  return {
    ...base,
    queue: tracks,
    playQueueIds: [],
    playQueueIndex: -1,
    playlists,
    volume: persisted.volume,
    isMuted: persisted.isMuted,
  }
}

const initialState: PlayerState = buildInitialState()

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function upsertTrack(tracks: Track[], track: Track): Track[] {
  const idx = tracks.findIndex(t => t.id === track.id)
  if (idx === -1) return [...tracks, track]
  return tracks.map((t, i) => i === idx ? track : t)
}

function upsertTracks(tracks: Track[], incoming: Track[]): Track[] {
  let next = tracks
  for (const track of incoming) next = upsertTrack(next, track)
  return next
}

// Resolve a fresh audioUrl if the track doesn't have one (e.g. after reload).
// SoundCloud stream URLs expire and aren't persisted, so we re-fetch via IPC.
async function ensurePlayable(track: Track, forceRefresh = false): Promise<Track> {
  if (track.audioUrl && !forceRefresh) return track
  if (track.source === 'soundcloud') {
    const scId = track.id.startsWith('sc_') ? track.id.slice(3) : track.id
    const res = await window.electron?.soundcloud?.resolveStream(scId)
    if (res?.ok && res.audioUrl) return { ...track, audioUrl: res.audioUrl }
  }
  return track
}

// Map source type → auto-playlist name
const SOURCE_PLAYLIST_NAME: Record<string, string> = {
  local: 'Import',
  soundcloud: 'Import SC',
  spotify: 'Import SP',
  youtube: 'Import YT',
}

type PlaylistDraft = {
  name: string
  description?: string
  cover?: string
  coverMode?: Playlist['coverMode']
}

export function usePlayerStore() {
  const [state, setState] = useState<PlayerState>(initialState)
  const stateRef = useRef(state)
  const playRequestRef = useRef(0)
  const streamRetryRef = useRef<{ trackId: string; count: number; pending: boolean } | null>(null)
  const streamFailureRef = useRef<Set<string>>(new Set())
  stateRef.current = state

  // ── Persist state to localStorage ─────────────────────
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    // Debounce saves to avoid thrashing localStorage
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      saveState(state.queue, state.playlists, state.volume, state.isMuted)
    }, 500)
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current) }
  }, [state.queue, state.playlists, state.volume, state.isMuted])

  // ── Sync audio engine volume ──────────────────────────
  useEffect(() => {
    audioEngine.setVolume(state.volume)
  }, [state.volume])

  useEffect(() => {
    audioEngine.setMuted(state.isMuted)
  }, [state.isMuted])

  // Play a track already in the playback queue at the given index.
  // Resolves missing audioUrl (e.g. expired/persisted SC stream) before loading.
  const playAt = useCallback(async (playIdx: number, clearFailedTracks = true) => {
    const s = stateRef.current
    const trackId = s.playQueueIds[playIdx]
    const track = s.queue.find(t => t.id === trackId)
    if (!track) return

    const requestId = ++playRequestRef.current
    streamRetryRef.current = null
    if (clearFailedTracks) streamFailureRef.current.clear()
    setState(prev => ({
      ...prev,
      currentTrack: track,
      queueIndex: playIdx,
      playQueueIndex: playIdx,
      progress: 0,
      playbackStatus: 'resolving',
      playbackError: null,
    }))

    const resolved = await ensurePlayable(track).catch(() => track)
    if (requestId !== playRequestRef.current) return

    if (!resolved.audioUrl) {
      audioEngine.unload()
      setState(prev => ({
        ...prev,
        currentTrack: resolved,
        queue: upsertTrack(prev.queue, resolved),
        queueIndex: playIdx,
        playQueueIndex: playIdx,
        progress: 0,
        isPlaying: false,
        playbackStatus: 'error',
        playbackError: 'Could not get a playable stream for this track.',
      }))
      return
    }

    await audioEngine.load(resolved.audioUrl)
    setState(prev => ({
      ...prev,
      currentTrack: resolved,
      queue: upsertTrack(prev.queue, resolved),
      queueIndex: playIdx,
      playQueueIndex: playIdx,
      progress: 0,
      isPlaying: true,
      playbackStatus: 'loading',
      playbackError: null,
    }))

    const result = await audioEngine.play()
    if (requestId !== playRequestRef.current) return
    if (!result.ok) {
      setState(prev => ({
        ...prev,
        isPlaying: false,
        playbackStatus: 'error',
        playbackError: result.error || 'Could not start playback.',
      }))
    }
  }, [])

  // ── Wire up audio engine callbacks ────────────────────
  const advanceTrack = useCallback(() => {
    const s = stateRef.current
    if (s.repeatMode === 'one') {
      audioEngine.seek(0)
      audioEngine.play()
      return
    }
    const nextIdx = s.playQueueIndex + 1
    if (nextIdx >= s.playQueueIds.length) {
      if (s.repeatMode === 'all') {
        playAt(0)
      } else {
        setState(prev => ({ ...prev, isPlaying: false, progress: 0, playbackStatus: prev.currentTrack ? 'ready' : 'idle' }))
      }
    } else {
      playAt(nextIdx)
    }
  }, [playAt])

  const skipBrokenTrack = useCallback((trackId: string, error: string) => {
    streamFailureRef.current.add(trackId)
    streamRetryRef.current = null

    const s = stateRef.current
    const ids = s.playQueueIds
    const startIdx = s.playQueueIndex >= 0 ? s.playQueueIndex : ids.indexOf(trackId)

    if (ids.length > 1 && startIdx >= 0) {
      for (let offset = 1; offset < ids.length; offset++) {
        const rawIdx = startIdx + offset
        if (rawIdx >= ids.length && s.repeatMode !== 'all') break

        const nextIdx = rawIdx % ids.length
        const nextId = ids[nextIdx]
        if (nextId !== trackId && !streamFailureRef.current.has(nextId)) {
          void playAt(nextIdx, false)
          return
        }
      }
    }

    audioEngine.unload()
    setState(prev => ({
      ...prev,
      isPlaying: false,
      playbackStatus: 'error',
      playbackError: error,
    }))
  }, [playAt])

  const handlePlaybackError = useCallback(async (error: string) => {
    const s = stateRef.current
    const track = s.currentTrack
    const recoverable = /HLS playback error|manifestLoadError|levelLoadError|fragLoadError|Format not supported/i.test(error)

    if (!track || track.source !== 'soundcloud' || !recoverable) {
      setState(prev => ({
        ...prev,
        isPlaying: false,
        playbackStatus: 'error',
        playbackError: error,
      }))
      return
    }

    const retry = streamRetryRef.current
    if (retry?.trackId === track.id) {
      if (retry.pending) return
      if (retry.count >= 1) {
        skipBrokenTrack(track.id, error)
        return
      }
    }

    const requestId = ++playRequestRef.current
    streamRetryRef.current = {
      trackId: track.id,
      count: retry?.trackId === track.id ? retry.count + 1 : 1,
      pending: true,
    }

    setState(prev => ({
      ...prev,
      isPlaying: false,
      playbackStatus: 'resolving',
      playbackError: null,
    }))

    const refreshed = await ensurePlayable({ ...track, audioUrl: undefined }, true).catch(() => track)
    if (requestId !== playRequestRef.current) return

    if (!refreshed.audioUrl) {
      streamRetryRef.current = { trackId: track.id, count: 1, pending: false }
      setState(prev => ({
        ...prev,
        currentTrack: refreshed,
        queue: upsertTrack(prev.queue, refreshed),
      }))
      skipBrokenTrack(track.id, 'Could not refresh this SoundCloud stream.')
      return
    }

    await audioEngine.load(refreshed.audioUrl)
    setState(prev => ({
      ...prev,
      currentTrack: refreshed,
      queue: upsertTrack(prev.queue, refreshed),
      isPlaying: true,
      playbackStatus: 'loading',
      playbackError: null,
    }))

    const result = await audioEngine.play()
    if (requestId !== playRequestRef.current) return
    streamRetryRef.current = { trackId: track.id, count: 1, pending: false }

    if (!result.ok) {
      skipBrokenTrack(track.id, result.error || error)
    }
  }, [skipBrokenTrack])

  useEffect(() => {
    audioEngine.setCallbacks({
      onTimeUpdate: (currentTime, duration) => {
        if (duration > 0) {
          setState(prev => ({ ...prev, progress: currentTime / duration }))
        }
      },
      onEnded: () => {
        advanceTrack()
      },
      onPlay: () => {
        streamRetryRef.current = null
        streamFailureRef.current.clear()
        setState(prev => ({
          ...prev,
          isPlaying: true,
          playbackStatus: 'ready',
          playbackError: null,
        }))
      },
      onPause: () => {
        setState(prev => ({
          ...prev,
          isPlaying: false,
          playbackStatus: prev.playbackStatus === 'error' ? 'error' : prev.currentTrack ? 'ready' : 'idle',
        }))
      },
      onWaiting: () => {
        setState(prev => ({
          ...prev,
          playbackStatus: prev.currentTrack ? 'loading' : 'idle',
        }))
      },
      onCanPlay: () => {
        setState(prev => ({
          ...prev,
          playbackStatus: prev.currentTrack && prev.playbackStatus !== 'error' ? 'ready' : prev.playbackStatus,
        }))
      },
      onError: (error) => {
        void handlePlaybackError(error)
      },
    })
    audioEngine.setVolume(initialState.volume)
  }, [advanceTrack, handlePlaybackError])

  // ── Actions ───────────────────────────────────────────

  const togglePlay = useCallback(async () => {
    const s = stateRef.current
    if (!s.currentTrack) return
    if (s.isPlaying) {
      audioEngine.pause()
      setState(prev => ({ ...prev, isPlaying: false, playbackStatus: 'ready' }))
    } else {
      const requestId = ++playRequestRef.current
      streamRetryRef.current = null
      streamFailureRef.current.clear()
      let resolved = s.currentTrack

      if (!resolved.audioUrl) {
        setState(prev => ({ ...prev, playbackStatus: 'resolving', playbackError: null }))
        resolved = await ensurePlayable(resolved).catch(() => resolved)
        if (requestId !== playRequestRef.current) return

        if (!resolved.audioUrl) {
          audioEngine.unload()
          setState(prev => ({
            ...prev,
            currentTrack: resolved,
            queue: upsertTrack(prev.queue, resolved),
            isPlaying: false,
            playbackStatus: 'error',
            playbackError: 'Could not get a playable stream for this track.',
          }))
          return
        }

        await audioEngine.load(resolved.audioUrl)
      }

      setState(prev => ({
        ...prev,
        currentTrack: resolved,
        queue: upsertTrack(prev.queue, resolved),
        isPlaying: true,
        playbackStatus: 'loading',
        playbackError: null,
      }))

      const result = await audioEngine.play()
      if (requestId !== playRequestRef.current) return
      if (!result.ok) {
        setState(prev => ({
          ...prev,
          isPlaying: false,
          playbackStatus: 'error',
          playbackError: result.error || 'Could not start playback.',
        }))
      }
    }
  }, [])

  const setTrack = useCallback(async (track: Track) => {
    const s = stateRef.current
    const existingIdx = s.queue.findIndex(t => t.id === track.id)
    const existingPlayIdx = s.playQueueIds.indexOf(track.id)
    const targetPlayIdx = existingPlayIdx === -1 ? 0 : existingPlayIdx
    const requestId = ++playRequestRef.current
    streamRetryRef.current = null
    streamFailureRef.current.clear()

    setState(prev => ({
      ...prev,
      currentTrack: track,
      playQueueIds: existingPlayIdx === -1 ? [track.id] : prev.playQueueIds,
      playQueueIndex: targetPlayIdx,
      queueIndex: targetPlayIdx,
      progress: 0,
      playbackStatus: 'resolving',
      playbackError: null,
    }))

    const resolved = await ensurePlayable(track).catch(() => track)
    if (requestId !== playRequestRef.current) return

    if (!resolved.audioUrl) {
      audioEngine.unload()
      setState(prev => {
        let queue: Track[]
        if (existingIdx === -1) {
          queue = [...prev.queue, resolved]
        } else {
          queue = prev.queue.map((t, i) => i === existingIdx ? resolved : t)
        }
        const playQueueIds = prev.playQueueIds.includes(resolved.id) ? prev.playQueueIds : [resolved.id]
        const playQueueIndex = playQueueIds.indexOf(resolved.id)
        return {
          ...prev,
          currentTrack: resolved,
          isPlaying: false,
          progress: 0,
          queue,
          playQueueIds,
          playQueueIndex,
          queueIndex: playQueueIndex,
          playbackStatus: 'error',
          playbackError: 'Could not get a playable stream for this track.',
        }
      })
      return
    }

    await audioEngine.load(resolved.audioUrl)
    setState(prev => {
      let queue: Track[]
      if (existingIdx === -1) {
        queue = [...prev.queue, resolved]
      } else {
        queue = prev.queue.map((t, i) => i === existingIdx ? resolved : t)
      }
      const playQueueIds = prev.playQueueIds.includes(resolved.id) ? prev.playQueueIds : [resolved.id]
      const playQueueIndex = playQueueIds.indexOf(resolved.id)
      return {
        ...prev,
        currentTrack: resolved,
        isPlaying: true,
        progress: 0,
        queue,
        playQueueIds,
        playQueueIndex,
        queueIndex: playQueueIndex,
        playbackStatus: 'loading',
        playbackError: null,
      }
    })

    const result = await audioEngine.play()
    if (requestId !== playRequestRef.current) return
    if (!result.ok) {
      setState(prev => ({
        ...prev,
        isPlaying: false,
        playbackStatus: 'error',
        playbackError: result.error || 'Could not start playback.',
      }))
    }
  }, [])

  const playTracks = useCallback(async (tracks: Track[], startIndex = 0) => {
    const seen = new Set<string>()
    const playTracks = tracks.filter(track => {
      if (seen.has(track.id)) return false
      seen.add(track.id)
      return true
    })
    if (playTracks.length === 0) return

    const targetIdx = Math.max(0, Math.min(startIndex, playTracks.length - 1))
    const track = playTracks[targetIdx]
    const requestId = ++playRequestRef.current
    streamRetryRef.current = null
    streamFailureRef.current.clear()

    setState(prev => ({
      ...prev,
      currentTrack: track,
      queue: upsertTracks(prev.queue, playTracks),
      playQueueIds: playTracks.map(t => t.id),
      playQueueIndex: targetIdx,
      queueIndex: targetIdx,
      progress: 0,
      playbackStatus: 'resolving',
      playbackError: null,
    }))

    const resolved = await ensurePlayable(track).catch(() => track)
    if (requestId !== playRequestRef.current) return

    if (!resolved.audioUrl) {
      audioEngine.unload()
      setState(prev => ({
        ...prev,
        currentTrack: resolved,
        queue: upsertTrack(prev.queue, resolved),
        playQueueIndex: targetIdx,
        queueIndex: targetIdx,
        progress: 0,
        isPlaying: false,
        playbackStatus: 'error',
        playbackError: 'Could not get a playable stream for this track.',
      }))
      return
    }

    await audioEngine.load(resolved.audioUrl)
    setState(prev => ({
      ...prev,
      currentTrack: resolved,
      queue: upsertTrack(prev.queue, resolved),
      playQueueIndex: targetIdx,
      queueIndex: targetIdx,
      progress: 0,
      isPlaying: true,
      playbackStatus: 'loading',
      playbackError: null,
    }))

    const result = await audioEngine.play()
    if (requestId !== playRequestRef.current) return
    if (!result.ok) {
      setState(prev => ({
        ...prev,
        isPlaying: false,
        playbackStatus: 'error',
        playbackError: result.error || 'Could not start playback.',
      }))
    }
  }, [])

  const nextTrack = useCallback(() => {
    const s = stateRef.current
    if (s.playQueueIds.length === 0) return
    const nextIdx = (s.playQueueIndex + 1) % s.playQueueIds.length
    playAt(nextIdx)
  }, [playAt])

  const prevTrack = useCallback(() => {
    const s = stateRef.current
    if (s.playQueueIds.length === 0) return

    if (s.progress > 0.05 && s.currentTrack?.audioUrl) {
      audioEngine.seek(0)
      setState(prev => ({ ...prev, progress: 0 }))
      return
    }

    const prevIdx = (s.playQueueIndex - 1 + s.playQueueIds.length) % s.playQueueIds.length
    playAt(prevIdx)
  }, [playAt])

  const setProgress = useCallback((progress: number) => {
    audioEngine.seekFraction(progress)
    setState(prev => ({ ...prev, progress }))
  }, [])

  const setVolume = useCallback((volume: number) => {
    setState(prev => ({ ...prev, volume, isMuted: false }))
  }, [])

  const toggleMute = useCallback(() => {
    setState(prev => ({ ...prev, isMuted: !prev.isMuted }))
  }, [])

  // Keep a ref to the un-shuffled queue so we can restore it
  const originalQueueRef = useRef<string[]>(initialState.playQueueIds)

  const toggleShuffle = useCallback(() => {
    const s = stateRef.current
    if (!s.isShuffled) {
      originalQueueRef.current = s.playQueueIds // save before shuffling
      const current = s.currentTrack
      const others = s.playQueueIds.filter(id => id !== current?.id)
      const shuffled = shuffleArray(others)
      const newQueue = current ? [current.id, ...shuffled] : shuffled
      setState(prev => ({ ...prev, isShuffled: true, playQueueIds: newQueue, playQueueIndex: current ? 0 : prev.playQueueIndex, queueIndex: current ? 0 : prev.queueIndex }))
    } else {
      const restored = originalQueueRef.current
      const currentTrack = s.currentTrack
      const newIdx = currentTrack ? restored.findIndex(id => id === currentTrack.id) : 0
      setState(prev => ({ ...prev, isShuffled: false, playQueueIds: restored, playQueueIndex: Math.max(0, newIdx), queueIndex: Math.max(0, newIdx) }))
    }
  }, [])

  const cycleRepeat = useCallback(() => {
    setState(prev => {
      const modes: PlayerState['repeatMode'][] = ['none', 'all', 'one']
      const idx = modes.indexOf(prev.repeatMode)
      return { ...prev, repeatMode: modes[(idx + 1) % modes.length] }
    })
  }, [])

  const toggleLike = useCallback((trackId: string) => {
    setState(prev => ({
      ...prev,
      queue: prev.queue.map(t => t.id === trackId ? { ...t, liked: !t.liked } : t),
      currentTrack: prev.currentTrack?.id === trackId
        ? { ...prev.currentTrack, liked: !prev.currentTrack.liked }
        : prev.currentTrack,
    }))
  }, [])

  // Like/unlike a track. If it isn't in the queue yet, insert it as liked.
  // Otherwise flip the `liked` flag. Never duplicates.
  const toggleLikeTrack = useCallback((track: Track) => {
    setState(prev => {
      const existingIdx = prev.queue.findIndex(t => t.id === track.id)
      if (existingIdx === -1) {
        const inserted: Track = { ...track, liked: true }
        return {
          ...prev,
          queue: [...prev.queue, inserted],
          currentTrack: prev.currentTrack?.id === track.id ? inserted : prev.currentTrack,
        }
      }
      const flipped = { ...prev.queue[existingIdx], liked: !prev.queue[existingIdx].liked }
      const queue = prev.queue.map((t, i) => i === existingIdx ? flipped : t)
      return {
        ...prev,
        queue,
        currentTrack: prev.currentTrack?.id === track.id ? flipped : prev.currentTrack,
      }
    })
  }, [])

  // Remove a track from a specific playlist's trackIds. Doesn't touch the queue —
  // the track stays accessible from search, liked, or other playlists it belongs to.
  const removeFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setState(prev => ({
      ...prev,
      playlists: prev.playlists.map(p =>
        p.id === playlistId ? { ...p, trackIds: p.trackIds.filter(id => id !== trackId) } : p
      ),
    }))
  }, [])

  // Delete a playlist entirely. Queue is untouched, so tracks remain playable.
  const deletePlaylist = useCallback((playlistId: string) => {
    setState(prev => ({
      ...prev,
      playlists: prev.playlists.filter(p => p.id !== playlistId),
    }))
  }, [])

  const createPlaylist = useCallback((draft: PlaylistDraft) => {
    const id = `pl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const cover = draft.cover || ''
    const newPlaylist: Playlist = {
      id,
      name: draft.name.trim() || 'Untitled playlist',
      description: draft.description?.trim() || '',
      cover,
      coverMode: draft.coverMode || (cover ? 'custom' : 'auto'),
      trackIds: [],
      createdAt: new Date().toISOString().split('T')[0],
      isOwned: true,
    }

    setState(prev => ({
      ...prev,
      playlists: [newPlaylist, ...prev.playlists],
    }))

    return id
  }, [])

  const updatePlaylist = useCallback((playlistId: string, draft: PlaylistDraft) => {
    setState(prev => ({
      ...prev,
      playlists: prev.playlists.map(p => {
        if (p.id !== playlistId) return p
        const nextCoverMode = draft.coverMode ?? p.coverMode ?? 'auto'
        return {
          ...p,
          name: draft.name.trim() || p.name,
          description: draft.description?.trim() || '',
          cover: draft.cover !== undefined ? draft.cover : p.cover,
          coverMode: nextCoverMode,
        }
      }),
    }))
  }, [])

  const addTrackToPlaylist = useCallback((playlistId: string, track: Track) => {
    setState(prev => {
      const inQueue = prev.queue.some(t => t.id === track.id)
      return {
        ...prev,
        queue: inQueue ? prev.queue : [...prev.queue, track],
        playlists: prev.playlists.map(p => {
          if (p.id !== playlistId) return p
          const trackIds = p.trackIds.includes(track.id) ? p.trackIds : [...p.trackIds, track.id]
          return {
            ...p,
            trackIds,
            cover: p.coverMode === 'custom' ? p.cover : p.cover || track.cover || '',
            coverMode: p.coverMode || 'auto',
          }
        }),
      }
    })
  }, [])

  const addToQueue = useCallback((track: Track) => {
    setState(prev => {
      const queue = prev.queue.some(t => t.id === track.id) ? prev.queue : [...prev.queue, track]
      if (prev.playQueueIds.includes(track.id)) return { ...prev, queue }
      return {
        ...prev,
        queue,
        playQueueIds: [...prev.playQueueIds, track.id],
      }
    })
  }, [])

  const playNext = useCallback((track: Track) => {
    setState(prev => {
      const queue = prev.queue.some(t => t.id === track.id) ? prev.queue : [...prev.queue, track]
      const playQueueIds = [...prev.playQueueIds]
      const currentIdx = prev.playQueueIndex >= 0 ? prev.playQueueIndex : playQueueIds.length - 1
      const targetIdx = playQueueIds.indexOf(track.id)
      let insertIdx = currentIdx >= 0 ? currentIdx + 1 : playQueueIds.length

      if (targetIdx !== -1) {
        playQueueIds.splice(targetIdx, 1)
        if (targetIdx < insertIdx) insertIdx -= 1
      }

      playQueueIds.splice(Math.max(0, Math.min(insertIdx, playQueueIds.length)), 0, track.id)
      const playQueueIndex = prev.currentTrack ? playQueueIds.indexOf(prev.currentTrack.id) : prev.playQueueIndex

      return {
        ...prev,
        queue,
        playQueueIds,
        playQueueIndex,
        queueIndex: playQueueIndex,
      }
    })
  }, [])

  const removeFromQueue = useCallback((playIdx: number) => {
    if (playIdx === stateRef.current.playQueueIndex) audioEngine.unload()
    setState(prev => {
      if (playIdx < 0 || playIdx >= prev.playQueueIds.length) return prev
      const playQueueIds = prev.playQueueIds.filter((_, i) => i !== playIdx)

      if (playIdx === prev.playQueueIndex) {
        return {
          ...prev,
          playQueueIds,
          playQueueIndex: -1,
          queueIndex: -1,
          currentTrack: null,
          isPlaying: false,
          progress: 0,
          playbackStatus: 'idle',
          playbackError: null,
        }
      }

      const playQueueIndex = playIdx < prev.playQueueIndex ? prev.playQueueIndex - 1 : prev.playQueueIndex
      return {
        ...prev,
        playQueueIds,
        playQueueIndex,
        queueIndex: playQueueIndex,
      }
    })
  }, [])

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setState(prev => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.playQueueIds.length ||
        toIndex >= prev.playQueueIds.length ||
        fromIndex === toIndex
      ) {
        return prev
      }

      const playQueueIds = [...prev.playQueueIds]
      const [moved] = playQueueIds.splice(fromIndex, 1)
      playQueueIds.splice(toIndex, 0, moved)

      const playQueueIndex = prev.currentTrack ? playQueueIds.indexOf(prev.currentTrack.id) : prev.playQueueIndex
      originalQueueRef.current = playQueueIds

      return {
        ...prev,
        isShuffled: false,
        playQueueIds,
        playQueueIndex,
        queueIndex: playQueueIndex,
      }
    })
  }, [])

  const clearQueue = useCallback(() => {
    originalQueueRef.current = stateRef.current.currentTrack ? [stateRef.current.currentTrack.id] : []
    setState(prev => ({
      ...prev,
      isShuffled: false,
      playQueueIds: prev.currentTrack ? [prev.currentTrack.id] : [],
      playQueueIndex: prev.currentTrack ? 0 : -1,
      queueIndex: prev.currentTrack ? 0 : -1,
    }))
  }, [])

  const addTracks = useCallback((tracks: Track[], source: 'local' | 'soundcloud' | 'spotify' | 'youtube' = 'local') => {
    setState(prev => {
      // Dedup incoming batch by id
      const seen = new Set<string>()
      const batch = tracks.filter(t => {
        if (seen.has(t.id)) return false
        seen.add(t.id)
        return true
      })

      // Tracks not yet in queue get appended; existing ones are left untouched
      const inQueue = new Set(prev.queue.map(t => t.id))
      const toAppend = batch.filter(t => !inQueue.has(t.id))

      const playlistName = SOURCE_PLAYLIST_NAME[source] || 'Import'
      const existingPl = prev.playlists.find(p => p.name === playlistName)
      const batchIds = batch.map(t => t.id)

      let newPlaylists: Playlist[]
      if (existingPl) {
        // Merge track ids into the auto-playlist without creating duplicates
        const merged = Array.from(new Set([...existingPl.trackIds, ...batchIds]))
        newPlaylists = prev.playlists.map(p =>
          p.id === existingPl.id
            ? {
                ...p,
                trackIds: merged,
                cover: p.coverMode === 'custom' ? p.cover : p.cover || tracks[0]?.cover || '',
                coverMode: p.coverMode || 'auto',
              }
            : p
        )
      } else {
        const newPl: Playlist = {
          id: `auto_${source}_${Date.now()}`,
          name: playlistName,
          description: source === 'local' ? 'Imported from local files' : `Imported from ${source === 'soundcloud' ? 'SoundCloud' : source}`,
          cover: tracks[0]?.cover || '',
          coverMode: 'auto',
          trackIds: batchIds,
          createdAt: new Date().toISOString().split('T')[0],
          isOwned: true,
        }
        newPlaylists = [...prev.playlists, newPl]
      }

      return {
        ...prev,
        queue: [...prev.queue, ...toAppend],
        playlists: newPlaylists,
      }
    })
  }, [])

  return {
    state,
    actions: { togglePlay, setTrack, playTracks, nextTrack, prevTrack, setProgress, setVolume, toggleMute, toggleShuffle, cycleRepeat, toggleLike, toggleLikeTrack, addTracks, removeFromPlaylist, deletePlaylist, createPlaylist, updatePlaylist, addTrackToPlaylist, addToQueue, playNext, removeFromQueue, moveQueueItem, clearQueue, playQueueIndex: playAt },
  }
}

export type PlayerStore = ReturnType<typeof usePlayerStore>
export const PlayerContext = createContext<PlayerStore | null>(null)

export function usePlayer() {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider')
  return ctx
}
