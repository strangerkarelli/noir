import { useState, useRef, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { usePlayer } from '../store/playerStore'
import { useI18n } from '../i18n'
import { importYouTubePlaylistToSoundCloud, parseYouTubePlaylistId, type YouTubeImportProgress, type YouTubeVideoItem } from '../youtube/importPlaylist'
import { importSpotifyTracksToSoundCloud, type SpotifyImportProgress, type SpotifyListTrack } from '../spotify/importPlaylist'
import { useSnackbar } from '../components/feedback/Snackbar'

const YOUTUBE_API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY || ''

export function ImportPage() {
  const { actions } = usePlayer()
  const { t, trackCount } = useI18n()
  const snackbar = useSnackbar()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [importing, setImporting] = useState(false)
  const [imported, setImported] = useState<{ name: string; count: number }[]>([])

  // SoundCloud state
  const [scUrl, setScUrl] = useState('')
  const [scLoading, setScLoading] = useState(false)
  const [scError, setScError] = useState('')
  const [scProgress, setScProgress] = useState<{ current: number; total: number; track: string } | null>(null)
  const [ytUrl, setYtUrl] = useState('')
  const [ytLoading, setYtLoading] = useState(false)
  const [ytError, setYtError] = useState('')
  const [ytProgress, setYtProgress] = useState<YouTubeImportProgress | null>(null)
  const [ytNotFound, setYtNotFound] = useState<YouTubeVideoItem[]>([])
  const [spUrl, setSpUrl] = useState('')
  const [spLoading, setSpLoading] = useState(false)
  const [spError, setSpError] = useState('')
  const [spProgress, setSpProgress] = useState<SpotifyImportProgress | null>(null)
  const [spExportProgress, setSpExportProgress] = useState<SpotifyProgress | null>(null)
  const [spNotFound, setSpNotFound] = useState<SpotifyListTrack[]>([])

  // Listen for SoundCloud progress updates
  useEffect(() => {
    const cleanup = window.electron?.soundcloud?.onProgress((progress) => {
      setScProgress(progress)
    })
    return () => cleanup?.()
  }, [])

  useEffect(() => {
    const cleanup = window.electron?.spotify?.onProgress((progress) => {
      setSpExportProgress(progress)
    })
    return () => cleanup?.()
  }, [])

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    if (importing) return
    setImporting(true)
    try {
      const { importAudioFiles } = await import('../audio/importFiles')
      const tracks = await importAudioFiles(files)
      if (tracks.length > 0) {
        actions.addTracks(tracks, 'local')
        setImported(prev => [...prev, { name: trackCount(tracks.length), count: tracks.length }])
        snackbar.show({ message: t('snackbar.importedTracks').replace('{count}', trackCount(tracks.length)) })
      }
    } finally {
      setImporting(false)
    }
  }, [actions, importing, snackbar, t, trackCount])

  const handleSoundCloudImport = useCallback(async () => {
    if (!scUrl.trim() || scLoading) return
    if (!scUrl.includes('soundcloud.com/')) {
      setScError(t('page.invalidSoundCloud'))
      return
    }

    setScLoading(true)
    setScError('')
    setScProgress(null)

    try {
      const result = await window.electron?.soundcloud?.import(scUrl.trim())
      if (!result) {
        setScError(t('page.desktopOnly'))
        return
      }
      if (!result.ok) {
        setScError(result.error || t('page.importFailed'))
        return
      }
      if (result.tracks && result.tracks.length > 0) {
        actions.addTracks(result.tracks, 'soundcloud')
        const label = result.playlistName || trackCount(result.tracks.length)
        setImported(prev => [...prev, { name: label, count: result.tracks!.length }])
        snackbar.show({ message: t('snackbar.importedTracks').replace('{count}', trackCount(result.tracks.length)) })
        setScUrl('')
      }
    } catch (err: unknown) {
      setScError(err instanceof Error ? err.message : t('page.importFailed'))
    } finally {
      setScLoading(false)
      setScProgress(null)
    }
  }, [actions, scLoading, scUrl, snackbar, t, trackCount])

  const handleYouTubeImport = useCallback(async () => {
    if (!ytUrl.trim() || ytLoading) return
    const apiKey = YOUTUBE_API_KEY
    if (!apiKey) {
      setYtError(t('page.youtubeKeyMissing'))
      return
    }
    if (!parseYouTubePlaylistId(ytUrl)) {
      setYtError(t('page.youtubeInvalid'))
      return
    }
    if (!window.electron?.soundcloud?.search) {
      setYtError('SoundCloud search unavailable')
      return
    }

    setYtLoading(true)
    setYtError('')
    setYtNotFound([])
    setYtProgress(null)

    try {
      const result = await importYouTubePlaylistToSoundCloud({
        apiKey,
        playlistUrl: ytUrl,
        searchSoundCloud: window.electron.soundcloud.search,
        onProgress: setYtProgress,
      })

      if (result.found.length > 0) {
        actions.addTracks(result.found, 'youtube')
        setImported(prev => [...prev, { name: t('page.youtubeImported'), count: result.found.length }])
        snackbar.show({ message: t('snackbar.importedTracks').replace('{count}', trackCount(result.found.length)) })
      }
      setYtNotFound(result.notFound)
      setYtUrl('')
    } catch (err) {
      setYtError(err instanceof Error ? err.message : t('page.importFailed'))
    } finally {
      setYtLoading(false)
      setYtProgress(null)
    }
  }, [actions, snackbar, t, trackCount, ytLoading, ytUrl])

  const handleSpotifyImport = useCallback(async () => {
    if (!spUrl.trim() || spLoading) return
    if (!spUrl.includes('spotify') && !/^[a-zA-Z0-9]{22}$/.test(spUrl.trim())) {
      setSpError(t('page.spotifyInvalid'))
      return
    }
    if (!window.electron?.spotify?.exportPlaylist) {
      setSpError(t('page.desktopOnly'))
      return
    }
    if (!window.electron?.soundcloud?.search) {
      setSpError('SoundCloud search unavailable')
      return
    }

    setSpLoading(true)
    setSpError('')
    setSpNotFound([])
    setSpProgress(null)
    setSpExportProgress(null)

    try {
      setSpProgress({ current: 0, total: 0, title: t('page.spotifyFetching'), phase: 'spotify' })
      const exported = await window.electron.spotify.exportPlaylist(spUrl.trim())
      if (!exported.ok || !exported.tracks) {
        setSpError(exported.error || t('page.importFailed'))
        return
      }
      if (exported.tracks.length === 0) {
        setSpError(t('page.spotifyNoTracks'))
        return
      }

      const result = await importSpotifyTracksToSoundCloud({
        tracks: exported.tracks,
        searchSoundCloud: window.electron.soundcloud.search,
        onProgress: setSpProgress,
      })

      if (result.found.length > 0) {
        actions.addTracks(result.found, 'spotify')
        const label = exported.playlistName || t('page.spotifyImported')
        setImported(prev => [...prev, { name: label, count: result.found.length }])
        snackbar.show({ message: t('snackbar.importedTracks').replace('{count}', trackCount(result.found.length)) })
      }
      setSpNotFound(result.notFound)
      setSpUrl('')
    } catch (err) {
      setSpError(err instanceof Error ? err.message : t('page.importFailed'))
    } finally {
      setSpLoading(false)
      setSpProgress(null)
      setSpExportProgress(null)
    }
  }, [actions, snackbar, spLoading, spUrl, t, trackCount])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files)
    }
  }, [handleFiles])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
  }, [])

  const totalImported = imported.reduce((s, i) => s + i.count, 0)

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        style={{ padding: '32px 32px 48px', maxWidth: 1180 }}
      >
        <h1
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: 6,
          }}
        >
          {t('page.importMusic')}
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 32 }}>
          {t('page.importMusicDesc')}
        </p>

        <div className="grid gap-6" style={{ gridTemplateColumns: 'minmax(520px, 640px) minmax(300px, 1fr)', alignItems: 'start' }}>
          <div>

        {/* ── SoundCloud import ────────────────── */}
        <div
          className="rounded-xl"
          style={{
            padding: '24px',
            background: 'var(--bg-elevated)',
            marginBottom: 20,
          }}
        >
          <div className="flex items-center gap-3 mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#f50" style={{ flexShrink: 0 }}>
              <path d="M11.56 8.87V17h8.76c1.85 0 3.35-1.72 3.35-3.84 0-2.12-1.5-3.84-3.35-3.84-.34 0-.67.05-.98.15C18.96 6.47 16.5 4 13.45 4c-1.48 0-2.82.62-3.8 1.63-.26.27-.25.47.02.47h.13c.74 0 1.43.2 2.03.55.15.09.22.22.22.39v1.83zM1.14 13.5c0 .98.41 1.5 1.24 1.5.82 0 1.24-.52 1.24-1.5V11c0-.98-.41-1.5-1.24-1.5-.83 0-1.24.52-1.24 1.5v2.5zm3.35.87c0 .98.41 1.5 1.24 1.5.82 0 1.24-.52 1.24-1.5V10.5c0-.98-.41-1.5-1.24-1.5-.83 0-1.24.52-1.24 1.5v3.87zm3.35.13c0 .98.41 1.5 1.24 1.5.82 0 1.24-.52 1.24-1.5v-5c0-.98-.41-1.5-1.24-1.5-.83 0-1.24.52-1.24 1.5v5z"/>
            </svg>
            <div>
              <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>SoundCloud</p>
              <p style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>{t('page.soundCloudHelp')}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="https://soundcloud.com/..."
              value={scUrl}
              onChange={e => { setScUrl(e.target.value); setScError('') }}
              onKeyDown={e => { if (e.key === 'Enter') handleSoundCloudImport() }}
              className="flex-1 rounded-lg outline-none"
              style={{
                height: 40,
                padding: '0 14px',
                fontSize: 13,
                color: 'var(--text-primary)',
                background: 'var(--bg-overlay)',
                border: scError ? '1px solid #e53e3e' : '1px solid transparent',
              }}
            />
            <button
              onClick={handleSoundCloudImport}
              disabled={scLoading || !scUrl.trim()}
              className="rounded-lg shrink-0 transition-all duration-150"
              style={{
                height: 40,
                padding: '0 20px',
                fontSize: 13,
                fontWeight: 600,
                background: scLoading || !scUrl.trim() ? 'rgba(255,255,255,0.05)' : '#f50',
                color: scLoading || !scUrl.trim() ? 'var(--text-dim)' : '#fff',
                border: 'none',
                cursor: scLoading || !scUrl.trim() ? 'default' : 'pointer',
              }}
            >
              {scLoading ? t('page.importing') : t('page.import')}
            </button>
          </div>

          {/* Progress */}
          {scLoading && scProgress && (
            <div style={{ marginTop: 12 }}>
              <div className="flex justify-between" style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
                <span className="truncate" style={{ maxWidth: '70%' }}>{scProgress.track}</span>
                <span>{scProgress.current}/{scProgress.total}</span>
              </div>
              <div className="rounded-full overflow-hidden" style={{ height: 3, background: 'rgba(255,255,255,0.08)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${(scProgress.current / scProgress.total) * 100}%`,
                    background: '#f50',
                  }}
                />
              </div>
            </div>
          )}

          {/* Error */}
          {scError && (
            <p style={{ marginTop: 8, fontSize: 12, color: '#e53e3e' }}>{scError}</p>
          )}
        </div>

        {/* ── Spotify playlist import ─────────── */}
        <div
          className="rounded-xl"
          style={{
            padding: '24px',
            background: 'var(--bg-elevated)',
            marginBottom: 20,
          }}
        >
          <div className="flex items-center gap-3 mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#1DB954" style={{ flexShrink: 0 }}>
              <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0Zm5.5 17.34c-.22.36-.7.48-1.06.26-2.9-1.77-6.56-2.17-10.86-1.19-.41.1-.82-.16-.92-.57-.09-.41.16-.82.57-.92 4.71-1.08 8.75-.62 12.01 1.37.36.22.48.69.26 1.05Zm1.47-3.27c-.28.45-.87.59-1.32.31-3.32-2.04-8.38-2.63-12.31-1.44-.51.15-1.04-.13-1.19-.64-.15-.5.13-1.04.64-1.19 4.49-1.36 10.06-.7 13.87 1.64.45.28.59.87.31 1.32Zm.13-3.4C15.12 8.31 8.55 8.09 4.75 9.28c-.61.19-1.26-.15-1.45-.76-.19-.61.15-1.26.76-1.45 4.36-1.36 11.61-1.1 16.22 1.63.55.33.73 1.04.41 1.59-.32.55-1.03.73-1.59.38Z" />
            </svg>
            <div>
              <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{t('page.spotifyToSoundCloud')}</p>
              <p style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>{t('page.spotifyToSoundCloudHelp')}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder={t('page.spotifyPlaylistPlaceholder')}
              value={spUrl}
              onChange={e => { setSpUrl(e.target.value); setSpError('') }}
              onKeyDown={e => { if (e.key === 'Enter') handleSpotifyImport() }}
              className="flex-1 rounded-lg outline-none"
              style={{
                height: 40,
                padding: '0 14px',
                fontSize: 13,
                color: 'var(--text-primary)',
                background: 'var(--bg-overlay)',
                border: spError ? '1px solid #e53e3e' : '1px solid transparent',
              }}
            />
            <button
              onClick={handleSpotifyImport}
              disabled={spLoading || !spUrl.trim()}
              className="rounded-lg shrink-0 transition-all duration-150"
              style={{
                height: 40,
                padding: '0 20px',
                fontSize: 13,
                fontWeight: 600,
                background: spLoading || !spUrl.trim() ? 'rgba(255,255,255,0.05)' : '#1DB954',
                color: spLoading || !spUrl.trim() ? 'var(--text-dim)' : '#000',
                border: 'none',
                cursor: spLoading || !spUrl.trim() ? 'default' : 'pointer',
              }}
            >
              {spLoading ? t('page.importing') : t('page.import')}
            </button>
          </div>

          {spLoading && (spProgress || spExportProgress) && (
            <div style={{ marginTop: 12 }}>
              <div className="flex justify-between" style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
                <span className="truncate" style={{ maxWidth: '70%' }}>
                  {spProgress?.phase === 'soundcloud'
                    ? `${t('page.spotifySearching')} ${spProgress.title}`
                    : spExportProgress?.track || t('page.spotifyFetching')}
                </span>
                {(spProgress?.total || spExportProgress?.total || 0) > 0 && (
                  <span>{spProgress?.current ?? spExportProgress?.current}/{spProgress?.total ?? spExportProgress?.total}</span>
                )}
              </div>
              <div className="rounded-full overflow-hidden" style={{ height: 3, background: 'rgba(255,255,255,0.08)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: (spProgress?.total || spExportProgress?.total)
                      ? `${((spProgress?.current ?? spExportProgress?.current ?? 0) / (spProgress?.total ?? spExportProgress?.total ?? 1)) * 100}%`
                      : '18%',
                    background: '#1DB954',
                  }}
                />
              </div>
            </div>
          )}

          {spError && (
            <p style={{ marginTop: 8, fontSize: 12, color: '#e53e3e' }}>{spError}</p>
          )}

          {spNotFound.length > 0 && (
            <div style={{ marginTop: 14, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>
                {t('page.spotifyNotFound')} — {spNotFound.length}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-dim)', marginBottom: 8 }}>{t('page.spotifyNotFoundHint')}</p>
              <div className="flex flex-col" style={{ gap: 6, maxHeight: 128, overflowY: 'auto' }}>
                {spNotFound.map(track => (
                  <div key={`${track.id}-${track.title}`} className="flex items-center gap-2 min-w-0">
                    {track.cover && (
                      <img src={track.cover} alt="" className="shrink-0 object-cover rounded" style={{ width: 28, height: 28 }} />
                    )}
                    <span className="truncate text-[12px]" style={{ color: 'var(--text-muted)' }}>{track.artist} — {track.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Local files drop zone ────────────── */}
        <div
          className="rounded-xl"
          style={{
            padding: '24px',
            background: 'var(--bg-elevated)',
            marginBottom: 20,
          }}
        >
          <div className="flex items-center gap-3 mb-4">
            <svg width="26" height="18" viewBox="0 0 28 20" fill="none" style={{ flexShrink: 0 }}>
              <path d="M27.4 3.1A3.5 3.5 0 0 0 24.9.6C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5C28 14.7 28 10 28 10s0-4.7-.6-6.9Z" fill="#FF0033"/>
              <path d="M11.2 14.3V5.7L18.5 10l-7.3 4.3Z" fill="white"/>
            </svg>
            <div>
              <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{t('page.youtubeToSoundCloud')}</p>
              <p style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>{t('page.youtubeToSoundCloudHelp')}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder={t('page.youtubePlaylistPlaceholder')}
              value={ytUrl}
              onChange={e => { setYtUrl(e.target.value); setYtError('') }}
              onKeyDown={e => { if (e.key === 'Enter') handleYouTubeImport() }}
              className="flex-1 rounded-lg outline-none"
              style={{
                height: 40,
                padding: '0 14px',
                fontSize: 13,
                color: 'var(--text-primary)',
                background: 'var(--bg-overlay)',
                border: ytError ? '1px solid #e53e3e' : '1px solid transparent',
              }}
            />
            <button
              onClick={handleYouTubeImport}
              disabled={ytLoading || !ytUrl.trim()}
              className="rounded-lg shrink-0 transition-all duration-150"
              style={{
                height: 40,
                padding: '0 20px',
                fontSize: 13,
                fontWeight: 600,
                background: ytLoading || !ytUrl.trim() ? 'rgba(255,255,255,0.05)' : '#FF0033',
                color: ytLoading || !ytUrl.trim() ? 'var(--text-dim)' : '#fff',
                border: 'none',
                cursor: ytLoading || !ytUrl.trim() ? 'default' : 'pointer',
              }}
            >
              {ytLoading ? t('page.importing') : t('page.import')}
            </button>
          </div>

          {ytLoading && ytProgress && (
            <div style={{ marginTop: 12 }}>
              <div className="flex justify-between" style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
                <span className="truncate" style={{ maxWidth: '70%' }}>
                  {ytProgress.phase === 'youtube' ? t('page.youtubeFetching') : `${t('page.youtubeSearching')} ${ytProgress.title}`}
                </span>
                {ytProgress.total > 0 && <span>{ytProgress.current}/{ytProgress.total}</span>}
              </div>
              <div className="rounded-full overflow-hidden" style={{ height: 3, background: 'rgba(255,255,255,0.08)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: ytProgress.total > 0 ? `${(ytProgress.current / ytProgress.total) * 100}%` : '18%',
                    background: '#FF0033',
                  }}
                />
              </div>
            </div>
          )}

          {ytError && (
            <p style={{ marginTop: 8, fontSize: 12, color: '#e53e3e' }}>{ytError}</p>
          )}

          {ytNotFound.length > 0 && (
            <div style={{ marginTop: 14, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>
                {t('page.youtubeNotFound')} — {ytNotFound.length}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-dim)', marginBottom: 8 }}>{t('page.youtubeNotFoundHint')}</p>
              <div className="flex flex-col" style={{ gap: 6, maxHeight: 128, overflowY: 'auto' }}>
                {ytNotFound.map(video => (
                  <div key={video.videoId} className="flex items-center gap-2 min-w-0">
                    {video.thumbnail && (
                      <img src={video.thumbnail} alt="" className="shrink-0 object-cover rounded" style={{ width: 34, height: 24 }} />
                    )}
                    <span className="truncate text-[12px]" style={{ color: 'var(--text-muted)' }}>{video.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

          </div>

          <aside className="flex flex-col gap-5">
            <div
              className="rounded-xl"
              style={{
                padding: 20,
                background: 'linear-gradient(180deg, rgba(195,255,62,0.055), rgba(255,255,255,0.018))',
                border: '1px solid rgba(195,255,62,0.12)',
              }}
            >
              <p className="text-[10px] font-semibold uppercase mb-3" style={{ color: 'var(--accent-lime)', letterSpacing: '0.18em' }}>
                Центр импорта
              </p>
              <div className="flex flex-col gap-3">
                {[
                  ['SoundCloud', 'Треки и плейлисты напрямую'],
                  ['Spotify', 'Публичный плейлист через exporter'],
                  ['YouTube', 'Названия треков ищутся в SoundCloud'],
                  ['Локально', 'Аудиофайлы с метаданными'],
                ].map(([name, desc]) => (
                  <div key={name} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{name}</p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-dim)' }}>{desc}</p>
                    </div>
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--accent-lime)', boxShadow: '0 0 12px rgba(195,255,62,0.55)' }} />
                  </div>
                ))}
              </div>
            </div>

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all duration-200"
          style={{
            padding: '48px 24px',
            border: dragging ? '2px solid #1DB954' : '1px dashed rgba(255,255,255,0.15)',
            background: dragging ? 'rgba(29,185,84,0.06)' : 'transparent',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.flac,.aac,.wav,.ogg,.m4a,.wma,.opus"
            className="hidden"
            onChange={e => {
              if (e.target.files && e.target.files.length > 0) {
                handleFiles(e.target.files)
                e.target.value = ''
              }
            }}
          />

          {importing ? (
            <>
              <div
                className="w-8 h-8 rounded-full border-2 animate-spin"
                style={{
                  borderColor: 'rgba(255,255,255,0.1)',
                  borderTopColor: '#1DB954',
                  marginBottom: 16,
                }}
              />
              <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)' }}>
                {t('page.importing')}
              </p>
            </>
          ) : (
            <>
              <svg
                width="36" height="36" viewBox="0 0 24 24" fill="none"
                stroke={dragging ? '#1DB954' : 'var(--text-dim)'}
                strokeWidth="1.5" strokeLinecap="round"
                style={{ marginBottom: 14 }}
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <p style={{ fontSize: 14, fontWeight: 600, color: dragging ? '#1DB954' : 'var(--text-primary)', marginBottom: 4 }}>
                {dragging ? t('page.dropToImport') : t('page.localFiles')}
              </p>
              <p style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 14 }}>
                MP3, FLAC, AAC, WAV, OGG, M4A
              </p>
              <button
                className="rounded-full transition-all duration-150"
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  padding: '8px 24px',
                  background: '#1DB954',
                  color: '#000',
                  border: 'none',
                  cursor: 'pointer',
                }}
                onClick={e => {
                  e.stopPropagation()
                  fileInputRef.current?.click()
                }}
              >
                {t('page.browseFiles')}
              </button>
            </>
          )}
        </div>

        {/* ── Import history ────────────────────── */}
        {imported.length > 0 && (
          <div style={{ marginTop: 28 }}>
            <p style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-dim)', marginBottom: 12 }}>
              {t('page.imported')} — {trackCount(totalImported)}
            </p>
            <div className="flex flex-col" style={{ gap: 6 }}>
              {imported.map((entry, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 rounded-lg"
                  style={{ padding: '10px 14px', background: 'var(--bg-elevated)' }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1DB954" strokeWidth="2" strokeLinecap="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {entry.name} — {trackCount(entry.count)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
          </aside>
        </div>
      </motion.div>
    </div>
  )
}
