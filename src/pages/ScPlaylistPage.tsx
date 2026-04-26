import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import type { Track } from '../types'
import { usePlayer } from '../store/playerStore'
import { formatDuration } from '../utils/format'
import { TrackContextMenu } from '../components/tracks/TrackContextMenu'
import type { TrackContextMenuState } from '../components/tracks/TrackContextMenu'
import { useI18n } from '../i18n'
import { useSnackbar } from '../components/feedback/Snackbar'

type SortKey = 'index' | 'title' | 'addedAt' | 'plays' | 'duration'
type SortDir = 'asc' | 'desc'

function HeartIcon({ filled, size = 14 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={filled ? 1 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  )
}

function formatPlays(n: number): string {
  if (!n) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(n)
}

export function ScPlaylistPage() {
  const { id } = useParams<{ id: string }>()
  const { actions, state } = usePlayer()
  const { t } = useI18n()
  const snackbar = useSnackbar()

  const numericId = useMemo(() => {
    if (!id) return ''
    return id.startsWith('scp_') ? id.slice(4) : id
  }, [id])

  const [playlist, setPlaylist] = useState<SoundCloudPlaylistFull | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [trackMenu, setTrackMenu] = useState<TrackContextMenuState | null>(null)
  const [sortKey, setSortKey] = useState<SortKey>('index')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  useEffect(() => {
    if (!numericId) return
    const sc = window.electron?.soundcloud
    if (!sc?.fetchPlaylist) {
      setError('SoundCloud playlist fetch unavailable')
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    setPlaylist(null)

    sc.fetchPlaylist(numericId)
      .then(res => {
        if (cancelled) return
        if (res.ok && res.playlist) setPlaylist(res.playlist)
        else setError(res.error || 'Failed to load playlist')
      })
      .catch(err => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load playlist')
      })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [numericId])

  const totalDuration = useMemo(
    () => (playlist?.tracks || []).reduce((sum, t) => sum + t.duration, 0),
    [playlist]
  )

  const currentId = state.currentTrack?.id
  const likedIds = useMemo(() => {
    const s = new Set<string>()
    for (const t of state.queue) if (t.liked) s.add(t.id)
    return s
  }, [state.queue])

  const playAll = () => {
    if (!playlist || playlist.tracks.length === 0) return
    actions.playTracks(sortedTracks, 0)
  }

  const addAll = () => {
    if (!playlist || playlist.tracks.length === 0) return
    actions.addTracks(playlist.tracks, 'soundcloud')
  }

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir(key === 'addedAt' || key === 'plays' ? 'desc' : 'asc')
    }
  }

  const sortedTracks = useMemo(
    () => playlist ? sortTracks(playlist.tracks, sortKey, sortDir) : [],
    [playlist, sortKey, sortDir]
  )

  return (
    <div className="flex-1 overflow-y-auto" style={{ background: 'var(--bg-base)' }}>
      {/* ── Hero ───────────────────────── */}
      <div
        className="relative"
        style={{
          padding: '36px 40px 24px',
          background: 'linear-gradient(to bottom, rgba(195,255,62,0.06) 0%, transparent 100%)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <Link
          to="/search"
          className="inline-flex items-center gap-1.5 text-[11px] mb-5 no-underline"
          style={{
            color: 'var(--text-muted)',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            fontWeight: 600,
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back to search
        </Link>

        {loading && <HeroSkeleton />}

        {error && !loading && (
          <div className="text-sm py-6" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </div>
        )}

        {!loading && playlist && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-end gap-6"
          >
            <div
              className="shrink-0 overflow-hidden"
              style={{
                width: 192,
                height: 192,
                borderRadius: 8,
                background: 'var(--bg-elevated)',
                boxShadow: '0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px var(--border-subtle)',
              }}
            >
              {playlist.cover ? (
                <img src={playlist.cover} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full" style={{ background: 'var(--grad-iridescent)', opacity: 0.25, filter: 'blur(14px)' }} />
              )}
            </div>

            <div className="flex flex-col min-w-0 pb-2 flex-1">
              <span
                className="text-[10px] font-semibold"
                style={{
                  color: 'var(--accent-lime)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.28em',
                  marginBottom: 10,
                }}
              >
                SoundCloud · Playlist
              </span>
              <h1
                className="font-display truncate"
                style={{
                  fontSize: 44,
                  fontWeight: 700,
                  letterSpacing: '-0.025em',
                  color: 'var(--text-primary)',
                  lineHeight: 1.05,
                  marginBottom: 18,
                }}
              >
                {playlist.title}
              </h1>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{playlist.user}</span>
                <span style={{ color: 'var(--text-dim)', margin: '0 6px' }}>·</span>
                {playlist.tracks.length} tracks
                {totalDuration > 0 && (
                  <>
                    <span style={{ color: 'var(--text-dim)', margin: '0 6px' }}>·</span>
                    {formatDuration(totalDuration)}
                  </>
                )}
              </p>

              {playlist.tracks.length > 0 && (
                <div className="flex items-center gap-3" style={{ marginTop: 40 }}>
                  <motion.button
                    onClick={playAll}
                    whileTap={{ scale: 0.94 }}
                    whileHover={{ scale: 1.04 }}
                    className="flex items-center justify-center rounded-full"
                    style={{
                      width: 48,
                      height: 48,
                      background: 'var(--accent-lime)',
                      color: '#08080A',
                      boxShadow: '0 8px 24px rgba(195, 255, 62, 0.4)',
                    }}
                    aria-label="Play all"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                  </motion.button>

                  <button
                    onClick={addAll}
                    className="text-[11px] font-semibold px-4 py-2 rounded-full"
                    style={{
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: 'var(--text-primary)',
                      background: 'transparent',
                      border: '1px solid var(--border-dim)',
                      transition: 'border-color 150ms ease, color 150ms ease',
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = 'var(--accent-lime)'
                      e.currentTarget.style.color = 'var(--accent-lime)'
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = 'var(--border-dim)'
                      e.currentTarget.style.color = 'var(--text-primary)'
                    }}
                  >
                    Add to library
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* ── Track list ───────────────────── */}
      <div className="px-6 py-4">
        {loading && !playlist && <TrackListSkeleton />}

        {playlist && playlist.tracks.length === 0 && !loading && (
          <p className="text-sm py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            This playlist is empty.
          </p>
        )}

        {playlist && playlist.tracks.length > 0 && (
          <>
            <TrackListHeader sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
            <div className="flex flex-col" style={{ gap: 1 }}>
              {sortedTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  active={currentId === track.id}
                  liked={likedIds.has(track.id)}
                  onPlay={() => actions.playTracks(sortedTracks, idx)}
                  onToggleLike={() => {
                    const wasLiked = likedIds.has(track.id)
                    actions.toggleLikeTrack(track)
                    snackbar.show({ message: wasLiked ? t('snackbar.removedFromLiked') : t('snackbar.addedToLiked') })
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setTrackMenu({ x: e.clientX, y: e.clientY, track })
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <TrackContextMenu
        menu={trackMenu}
        playlists={state.playlists}
        liked={trackMenu ? likedIds.has(trackMenu.track.id) : false}
        queueIndex={trackMenu ? state.playQueueIds.indexOf(trackMenu.track.id) : -1}
        currentTrackId={state.currentTrack?.id}
        onClose={() => setTrackMenu(null)}
        onPlay={track => {
          const idx = sortedTracks.findIndex(item => item.id === track.id)
          actions.playTracks(sortedTracks, idx === -1 ? 0 : idx)
        }}
        onPlayNext={actions.playNext}
        onAddToQueue={actions.addToQueue}
        onRemoveFromQueue={actions.removeFromQueue}
        onToggleLike={actions.toggleLikeTrack}
        onAddToPlaylist={actions.addTrackToPlaylist}
        onCreatePlaylist={actions.createPlaylist}
      />
    </div>
  )
}

function ListTopDivider() {
  return (
    <div
      aria-hidden
      style={{
        height: 1,
        margin: '0 12px 8px',
        background: 'linear-gradient(to right, transparent, var(--border-subtle) 8%, var(--border-subtle) 92%, transparent)',
      }}
    />
  )
}

function TrackRow({
  track,
  index,
  active,
  liked,
  onPlay,
  onToggleLike,
  onContextMenu,
}: {
  track: Track
  index: number
  active: boolean
  liked: boolean
  onPlay: () => void
  onToggleLike: () => void
  onContextMenu: (e: React.MouseEvent) => void
}) {
  const [hover, setHover] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: Math.min(index * 0.01, 0.15) }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onDoubleClick={onPlay}
      onContextMenu={onContextMenu}
      className="grid items-center cursor-pointer rounded-md"
      style={{
        gridTemplateColumns: '32px minmax(220px, 1fr) 124px 22px 72px 56px',
        gap: 12,
        padding: '6px 12px',
        background: active ? 'rgba(195,255,62,0.06)' : hover ? 'rgba(255,255,255,0.035)' : 'transparent',
        transition: 'background 120ms ease',
      }}
    >
      {/* Index / play */}
      <div className="flex items-center justify-center">
        {hover || active ? (
          <button
            onClick={e => { e.stopPropagation(); onPlay() }}
            className="w-5 h-5 flex items-center justify-center"
            style={{ color: 'var(--accent-lime)' }}
            aria-label={`Play ${track.title}`}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </button>
        ) : (
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
            {index + 1}
          </span>
        )}
      </div>

      {/* Cover + title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative w-10 h-10 shrink-0 overflow-hidden" style={{ borderRadius: 4, background: 'var(--bg-elevated)' }}>
          {track.cover && <img src={track.cover} alt="" className="w-full h-full object-cover" loading="lazy" />}
        </div>
        <div className="min-w-0">
          <p
            className="truncate"
            style={{
              fontSize: 13,
              fontWeight: 500,
              color: active ? 'var(--accent-lime)' : 'var(--text-primary)',
            }}
          >
            {track.title}
          </p>
          <p className="truncate" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
            {track.artist}
          </p>
        </div>
      </div>

      <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
        {track.addedAt || '—'}
      </span>

      {/* Like toggle */}
      <div className="flex items-center justify-center">
        {(hover || liked) && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={e => { e.stopPropagation(); onToggleLike() }}
            title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            className="flex items-center justify-center shrink-0"
            style={{
              width: 20,
              height: 20,
              color: liked ? 'var(--accent-lime)' : 'var(--text-secondary)',
              background: 'transparent',
            }}
            whileHover={{ scale: 1.15, color: 'var(--accent-lime)' }}
            whileTap={{ scale: 0.88 }}
          >
            <HeartIcon filled={liked} size={14} />
          </motion.button>
        )}
      </div>

      {/* Plays */}
      <div className="flex items-center justify-end gap-1 text-[10.5px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
        {track.plays > 0 && (
          <>
            <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
            <span>{formatPlays(track.plays)}</span>
          </>
        )}
      </div>

      {/* Duration */}
      <span className="text-[11px] tabular-nums text-right" style={{ color: 'var(--text-muted)' }}>
        {formatDuration(track.duration)}
      </span>
    </motion.div>
  )
}

function sortTracks(tracks: Track[], key: SortKey, dir: SortDir) {
  const indexed = tracks.map((track, index) => ({ track, index }))
  if (key === 'index') return tracks

  indexed.sort((a, b) => {
    let result = 0
    if (key === 'title') result = a.track.title.localeCompare(b.track.title)
    if (key === 'addedAt') result = (a.track.addedAt || '').localeCompare(b.track.addedAt || '')
    if (key === 'plays') result = a.track.plays - b.track.plays
    if (key === 'duration') result = a.track.duration - b.track.duration
    if (result === 0) result = a.index - b.index
    return dir === 'asc' ? result : -result
  })

  return indexed.map(item => item.track)
}

function SortButton({
  label,
  active,
  dir,
  align = 'left',
  onClick,
}: {
  label: React.ReactNode
  active: boolean
  dir: SortDir
  align?: 'left' | 'right' | 'center'
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 text-[10px] font-semibold"
      style={{
        justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start',
        color: active ? 'var(--accent-lime)' : 'var(--text-dim)',
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
      }}
    >
      {label}
      {active && <span style={{ fontSize: 9, lineHeight: 1 }}>{dir === 'asc' ? '↑' : '↓'}</span>}
    </button>
  )
}

function TrackListHeader({ sortKey, sortDir, onSort }: { sortKey: SortKey; sortDir: SortDir; onSort: (key: SortKey) => void }) {
  return (
    <div
      className="grid items-center px-3"
      style={{
        gridTemplateColumns: '32px minmax(220px, 1fr) 124px 22px 72px 56px',
        gap: 12,
        height: 34,
        marginBottom: 6,
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      <SortButton label="#" active={sortKey === 'index'} dir={sortDir} align="center" onClick={() => onSort('index')} />
      <SortButton label="Title" active={sortKey === 'title'} dir={sortDir} onClick={() => onSort('title')} />
      <SortButton label="Date added" active={sortKey === 'addedAt'} dir={sortDir} onClick={() => onSort('addedAt')} />
      <span />
      <SortButton label="Plays" active={sortKey === 'plays'} dir={sortDir} align="right" onClick={() => onSort('plays')} />
      <SortButton
        label={
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
          </svg>
        }
        active={sortKey === 'duration'}
        dir={sortDir}
        align="right"
        onClick={() => onSort('duration')}
      />
    </div>
  )
}

function HeroSkeleton() {
  return (
    <div className="flex items-end gap-6">
      <motion.div
        style={{ width: 192, height: 192, borderRadius: 8, background: 'var(--bg-elevated)' }}
        animate={{ opacity: [0.4, 0.7, 0.4] }}
        transition={{ repeat: Infinity, duration: 1.2 }}
      />
      <div className="flex flex-col gap-3 pb-2 flex-1">
        <motion.div className="h-3 rounded w-24" style={{ background: 'var(--bg-elevated)' }} animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ repeat: Infinity, duration: 1.2 }} />
        <motion.div className="h-9 rounded w-2/3" style={{ background: 'var(--bg-elevated)' }} animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ repeat: Infinity, duration: 1.2, delay: 0.1 }} />
        <motion.div className="h-3 rounded w-1/3" style={{ background: 'var(--bg-elevated)' }} animate={{ opacity: [0.4, 0.7, 0.4] }} transition={{ repeat: Infinity, duration: 1.2, delay: 0.2 }} />
      </div>
    </div>
  )
}

function TrackListSkeleton() {
  return (
    <div className="flex flex-col gap-1 mt-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <motion.div
          key={i}
          className="rounded-md"
          style={{ height: 52, background: 'var(--bg-elevated)' }}
          animate={{ opacity: [0.35, 0.6, 0.35] }}
          transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.06 }}
        />
      ))}
    </div>
  )
}
