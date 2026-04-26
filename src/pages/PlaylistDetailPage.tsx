import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { usePlayer } from '../store/playerStore'
import { formatDuration } from '../utils/format'
import type { Track } from '../types'
import { PlaylistEditorModal } from '../components/playlists/PlaylistEditorModal'
import { TrackContextMenu } from '../components/tracks/TrackContextMenu'
import type { TrackContextMenuState } from '../components/tracks/TrackContextMenu'
import { useI18n } from '../i18n'
import { useSnackbar } from '../components/feedback/Snackbar'

type SortKey = 'index' | 'title' | 'addedAt' | 'duration'
type SortDir = 'asc' | 'desc'

export function PlaylistDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { actions, state } = usePlayer()
  const { t } = useI18n()
  const snackbar = useSnackbar()
  const playlist = state.playlists.find(p => p.id === id)

  const [menuOpen, setMenuOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [trackMenu, setTrackMenu] = useState<TrackContextMenuState | null>(null)
  const [sortKey, setSortKey] = useState<SortKey>('index')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const likedIds = useMemo(() => {
    const s = new Set<string>()
    for (const t of state.queue) if (t.liked) s.add(t.id)
    return s
  }, [state.queue])

  if (!playlist) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: 'var(--bg-base)' }}>
        <p style={{ color: 'var(--text-muted)' }}>Playlist not found.</p>
      </div>
    )
  }

  const tracks = playlist.trackIds
    .map(tid => state.queue.find(t => t.id === tid))
    .filter(Boolean) as Track[]
  const sortedTracks = sortTracks(tracks, sortKey, sortDir)

  const totalDuration = tracks.reduce((sum, t) => sum + t.duration, 0)

  const playAll = () => {
    if (sortedTracks[0]) actions.playTracks(sortedTracks, 0)
  }

  const handleDelete = () => {
    actions.deletePlaylist(playlist.id)
    navigate('/playlists')
  }

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir(key === 'addedAt' ? 'desc' : 'asc')
    }
  }

  return (
    <div className="flex-1 overflow-y-auto" style={{ background: 'var(--bg-base)' }}>
      {/* ── Hero ───────────────────────── */}
      <div
        className="relative"
        style={{
          padding: '40px 40px 24px',
          background: 'linear-gradient(to bottom, rgba(195,255,62,0.06) 0%, transparent 100%)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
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
              <div className="w-full h-full" style={{ background: 'var(--grad-iridescent)', opacity: 0.3, filter: 'blur(14px)' }} />
            )}
          </div>

          <div className="flex flex-col min-w-0 pb-2 flex-1">
            <span
              className="text-[10px] font-semibold mb-3"
              style={{
                color: 'var(--accent-lime)',
                textTransform: 'uppercase',
                letterSpacing: '0.28em',
              }}
            >
              Playlist
            </span>
            <h1
              className="font-display truncate"
              style={{
                fontSize: 48,
                fontWeight: 700,
                letterSpacing: '-0.025em',
                lineHeight: 1.05,
                color: 'var(--text-primary)',
                marginBottom: 18,
              }}
            >
              {playlist.name}
            </h1>
            {playlist.description && (
              <p className="max-w-xl truncate" style={{ fontSize: 13.5, color: 'var(--text-muted)', marginBottom: 6 }}>
                {playlist.description}
              </p>
            )}
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
              </span>
              {totalDuration > 0 && (
                <>
                  <span style={{ color: 'var(--text-dim)', margin: '0 8px' }}>·</span>
                  {formatDuration(totalDuration)}
                </>
              )}
            </p>

            {/* Action row */}
            <div className="flex items-center gap-3" style={{ marginTop: 40 }}>
              <motion.button
                onClick={playAll}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.94 }}
                disabled={tracks.length === 0}
                className="flex items-center justify-center rounded-full"
                style={{
                  width: 48,
                  height: 48,
                  background: 'var(--accent-lime)',
                  color: '#08080A',
                  boxShadow: '0 8px 24px rgba(195, 255, 62, 0.4)',
                  opacity: tracks.length === 0 ? 0.4 : 1,
                  cursor: tracks.length === 0 ? 'not-allowed' : 'pointer',
                }}
                aria-label="Play all"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
              </motion.button>

              {/* More menu */}
              <div className="relative">
                <button
                  onClick={() => setMenuOpen(v => !v)}
                  onBlur={() => setTimeout(() => setMenuOpen(false), 120)}
                  className="flex items-center justify-center rounded-full"
                  style={{
                    width: 34,
                    height: 34,
                    background: 'transparent',
                    border: '1px solid var(--border-dim)',
                    color: 'var(--text-secondary)',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.borderColor = 'var(--border-accent)' }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.borderColor = 'var(--border-dim)' }}
                  aria-label="More"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>
                  </svg>
                </button>
                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.12 }}
                      className="absolute left-0 overflow-hidden"
                      style={{
                        top: 40,
                        minWidth: 180,
                        background: 'var(--bg-overlay)',
                        border: '1px solid var(--border-dim)',
                        borderRadius: 8,
                        boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
                        zIndex: 10,
                      }}
                    >
                      <button
                        onMouseDown={e => {
                          e.preventDefault()
                          setMenuOpen(false)
                          setEditorOpen(true)
                        }}
                        className="w-full text-left px-3 py-2.5 text-[12.5px] flex items-center gap-2"
                        style={{ color: 'var(--text-secondary)' }}
                        onMouseEnter={e => {
                          e.currentTarget.style.background = 'rgba(255,255,255,0.045)'
                          e.currentTarget.style.color = 'var(--text-primary)'
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.background = 'transparent'
                          e.currentTarget.style.color = 'var(--text-secondary)'
                        }}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                        Edit details
                      </button>
                      <button
                        onMouseDown={e => { e.preventDefault(); handleDelete() }}
                        className="w-full text-left px-3 py-2.5 text-[12.5px] flex items-center gap-2"
                        style={{ color: '#FF6B8A' }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255, 62, 195, 0.08)')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <polyline points="3 6 5 6 21 6"/>
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                          <path d="M10 11v6M14 11v6"/>
                        </svg>
                        Delete playlist
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* ── Track list ───────────────────── */}
      <div className="px-6 py-4">
        {tracks.length === 0 ? (
          <p className="text-sm py-12 text-center" style={{ color: 'var(--text-muted)' }}>
            This playlist is empty.
          </p>
        ) : (
          <>
            <TrackListHeader sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
            <div className="flex flex-col" style={{ gap: 1 }}>
              {sortedTracks.map((track, idx) => (
                <PlaylistRow
                  key={track.id}
                  track={track}
                  index={idx}
                  active={state.currentTrack?.id === track.id}
                  liked={likedIds.has(track.id)}
                  onPlay={() => actions.playTracks(sortedTracks, idx)}
                  onToggleLike={() => {
                    const wasLiked = likedIds.has(track.id)
                    actions.toggleLikeTrack(track)
                    snackbar.show({ message: wasLiked ? t('snackbar.removedFromLiked') : t('snackbar.addedToLiked') })
                  }}
                  onRemove={() => actions.removeFromPlaylist(playlist.id, track.id)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setTrackMenu({ x: e.clientX, y: e.clientY, track, currentPlaylistId: playlist.id })
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <PlaylistEditorModal
        open={editorOpen}
        mode="edit"
        playlist={playlist}
        autoCover={tracks.find(t => t.cover)?.cover || ''}
        onClose={() => setEditorOpen(false)}
        onSubmit={value => actions.updatePlaylist(playlist.id, value)}
      />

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
        onRemoveFromPlaylist={actions.removeFromPlaylist}
      />
    </div>
  )
}

function ListTopDivider() {
  return null
}

function sortTracks(tracks: Track[], key: SortKey, dir: SortDir) {
  const indexed = tracks.map((track, index) => ({ track, index }))
  if (key === 'index') return tracks

  indexed.sort((a, b) => {
    let result = 0
    if (key === 'title') result = a.track.title.localeCompare(b.track.title)
    if (key === 'addedAt') result = (a.track.addedAt || '').localeCompare(b.track.addedAt || '')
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
      {active && (
        <span style={{ fontSize: 9, lineHeight: 1 }}>
          {dir === 'asc' ? '↑' : '↓'}
        </span>
      )}
    </button>
  )
}

function TrackListHeader({ sortKey, sortDir, onSort }: { sortKey: SortKey; sortDir: SortDir; onSort: (key: SortKey) => void }) {
  return (
    <div
      className="grid items-center px-3"
      style={{
        gridTemplateColumns: '32px minmax(220px, 1fr) 124px 22px 56px 26px',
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
      <span />
    </div>
  )
}

function PlaylistRow({
  track,
  index,
  active,
  liked,
  onPlay,
  onToggleLike,
  onRemove,
  onContextMenu,
}: {
  track: Track
  index: number
  active: boolean
  liked: boolean
  onPlay: () => void
  onToggleLike: () => void
  onRemove: () => void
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
        gridTemplateColumns: '32px minmax(220px, 1fr) 124px 22px 56px 26px',
        gap: 12,
        padding: '6px 12px',
        background: active ? 'rgba(195,255,62,0.06)' : hover ? 'rgba(255,255,255,0.035)' : 'transparent',
        transition: 'background 120ms ease',
      }}
    >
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
          <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)', marginTop: 1 }}>
            {track.artist}
          </p>
        </div>
      </div>

      <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
        {track.addedAt || '—'}
      </span>

      {/* Like */}
      <div className="flex items-center justify-center">
        {(hover || liked) && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={e => { e.stopPropagation(); onToggleLike() }}
            whileHover={{ scale: 1.15, color: 'var(--accent-lime)' }}
            whileTap={{ scale: 0.88 }}
            title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            className="flex items-center justify-center shrink-0"
            style={{
              width: 20,
              height: 20,
              color: liked ? 'var(--accent-lime)' : 'var(--text-secondary)',
              background: 'transparent',
            }}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill={liked ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth={liked ? 1 : 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </motion.button>
        )}
      </div>

      {/* Duration */}
      <span className="text-[11px] tabular-nums text-right" style={{ color: 'var(--text-muted)' }}>
        {formatDuration(track.duration)}
      </span>

      {/* Remove button — hover only */}
      <div className="flex items-center justify-center">
        {hover && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={e => { e.stopPropagation(); onRemove() }}
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.88 }}
            title="Remove from playlist"
            className="flex items-center justify-center shrink-0"
            style={{
              width: 20,
              height: 20,
              color: 'var(--text-dim)',
              background: 'transparent',
            }}
            onMouseEnter={e => (e.currentTarget.style.color = '#FF6B8A')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-dim)')}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </motion.button>
        )}
      </div>
    </motion.div>
  )
}
