import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import type { Track } from '../types'
import { usePlayer } from '../store/playerStore'
import { formatDuration } from '../utils/format'
import { TrackContextMenu } from '../components/tracks/TrackContextMenu'
import type { TrackContextMenuState } from '../components/tracks/TrackContextMenu'
import { useI18n } from '../i18n'
import { useSnackbar } from '../components/feedback/Snackbar'

type SortKey = 'index' | 'title' | 'addedAt' | 'duration'
type SortDir = 'asc' | 'desc'

export function LikedPage() {
  const { state, actions } = usePlayer()
  const { t } = useI18n()
  const snackbar = useSnackbar()
  const likedTracks = useMemo(() => state.queue.filter(t => t.liked), [state.queue])
  const currentId = state.currentTrack?.id
  const [trackMenu, setTrackMenu] = useState<TrackContextMenuState | null>(null)
  const [sortKey, setSortKey] = useState<SortKey>('index')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const sortedTracks = useMemo(() => sortTracks(likedTracks, sortKey, sortDir), [likedTracks, sortKey, sortDir])

  const totalDuration = likedTracks.reduce((sum, t) => sum + t.duration, 0)
  const firstCover = likedTracks.find(t => t.cover)?.cover || ''

  const playAll = () => {
    if (sortedTracks.length > 0) actions.playTracks(sortedTracks, 0)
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
          background: 'linear-gradient(to bottom, rgba(195,255,62,0.08) 0%, transparent 100%)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        {/* Ambient lime glow */}
        <div
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            top: -120,
            left: -120,
            width: 420,
            height: 420,
            background: 'radial-gradient(circle, rgba(195,255,62,0.35) 0%, transparent 60%)',
            filter: 'blur(80px)',
            opacity: 0.55,
            zIndex: 0,
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative flex items-end gap-6"
          style={{ zIndex: 1 }}
        >
          {/* Cover — iridescent tile with heart if empty, or first liked cover */}
          <div
            className="relative shrink-0 overflow-hidden"
            style={{
              width: 192,
              height: 192,
              borderRadius: 8,
              background: 'var(--grad-iridescent)',
              boxShadow: '0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(195,255,62,0.25)',
            }}
          >
            {firstCover ? (
              <img src={firstCover} alt="" className="w-full h-full object-cover" />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, rgba(195,255,62,0.3), rgba(62,255,224,0.2), rgba(255,62,195,0.25))' }}
              >
                <svg width="72" height="72" viewBox="0 0 24 24" fill="var(--accent-lime)">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </div>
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
              Your collection
            </span>
            <h1
              className="font-display"
              style={{
                fontSize: 56,
                fontWeight: 700,
                letterSpacing: '-0.03em',
                lineHeight: 1,
                color: 'var(--text-primary)',
                marginBottom: 12,
              }}
            >
              Liked Songs
            </h1>
            <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {likedTracks.length} {likedTracks.length === 1 ? 'track' : 'tracks'}
              </span>
              {totalDuration > 0 && (
                <>
                  <span style={{ color: 'var(--text-dim)', margin: '0 8px' }}>·</span>
                  {formatDuration(totalDuration)}
                </>
              )}
            </p>

            {likedTracks.length > 0 && (
              <div className="flex items-center gap-3" style={{ marginTop: 40 }}>
                <motion.button
                  onClick={playAll}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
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
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* ── List ───────────────────────── */}
      <div className="px-6 py-4">
        {likedTracks.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <TrackListHeader sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
            <div className="flex flex-col" style={{ gap: 1 }}>
              {sortedTracks.map((track, idx) => (
                <LikedRow
                  key={track.id}
                  track={track}
                  index={idx}
                  active={currentId === track.id}
                  onPlay={() => actions.playTracks(sortedTracks, idx)}
                  onUnlike={() => {
                    actions.toggleLike(track.id)
                    snackbar.show({ message: t('snackbar.removedFromLiked') })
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
        liked={trackMenu ? !!state.queue.find(t => t.id === trackMenu.track.id)?.liked : false}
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

function LikedRow({
  track,
  index,
  active,
  onPlay,
  onUnlike,
  onContextMenu,
}: {
  track: Track
  index: number
  active: boolean
  onPlay: () => void
  onUnlike: () => void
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
        gridTemplateColumns: '32px minmax(220px, 1fr) 124px 22px 56px',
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
          <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)', marginTop: 1 }}>
            {track.artist}
          </p>
        </div>
      </div>

      <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
        {track.addedAt || '—'}
      </span>

      {/* Filled heart — click to unlike */}
      <div className="flex items-center justify-center">
        <motion.button
          onClick={e => { e.stopPropagation(); onUnlike() }}
          whileHover={{ scale: 1.15 }}
          whileTap={{ scale: 0.88 }}
          title="Remove from Liked Songs"
          className="flex items-center justify-center shrink-0"
          style={{ width: 20, height: 20, color: 'var(--accent-lime)' }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
        </motion.button>
      </div>

      {/* Duration */}
      <span className="text-[11px] tabular-nums text-right" style={{ color: 'var(--text-muted)' }}>
        {formatDuration(track.duration)}
      </span>
    </motion.div>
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
      {active && <span style={{ fontSize: 9, lineHeight: 1 }}>{dir === 'asc' ? '↑' : '↓'}</span>}
    </button>
  )
}

function TrackListHeader({ sortKey, sortDir, onSort }: { sortKey: SortKey; sortDir: SortDir; onSort: (key: SortKey) => void }) {
  return (
    <div
      className="grid items-center px-3"
      style={{
        gridTemplateColumns: '32px minmax(220px, 1fr) 124px 22px 56px',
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
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20">
      <div
        className="rounded-full mb-5 flex items-center justify-center"
        style={{
          width: 56,
          height: 56,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--accent-lime)',
        }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
      </div>
      <p
        className="font-display"
        style={{
          fontSize: 20,
          fontWeight: 600,
          color: 'var(--text-primary)',
          letterSpacing: '-0.01em',
        }}
      >
        No liked songs yet
      </p>
      <p className="mt-2 text-sm max-w-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.55 }}>
        Tap the heart on any track in search or a playlist to save it here.
      </p>
    </div>
  )
}
