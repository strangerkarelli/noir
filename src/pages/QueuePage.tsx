import { useMemo, useState } from 'react'
import type { MouseEvent } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { usePlayer } from '../store/playerStore'
import { useI18n } from '../i18n'
import { formatDuration } from '../utils/format'
import type { Track } from '../types'
import { TrackContextMenu } from '../components/tracks/TrackContextMenu'
import type { TrackContextMenuState } from '../components/tracks/TrackContextMenu'
import { useSnackbar } from '../components/feedback/Snackbar'

const PlayMark = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <polygon points="6 4 20 12 6 20 6 4" />
  </svg>
)

const GripIcon = () => (
  <svg width="10" height="15" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true">
    <circle cx="3" cy="3" r="1.1" /><circle cx="9" cy="3" r="1.1" />
    <circle cx="3" cy="8" r="1.1" /><circle cx="9" cy="8" r="1.1" />
    <circle cx="3" cy="13" r="1.1" /><circle cx="9" cy="13" r="1.1" />
  </svg>
)

const EmptyQueueIcon = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <line x1="4" y1="7" x2="16" y2="7" />
    <line x1="4" y1="12" x2="13" y2="12" />
    <line x1="4" y1="17" x2="10" y2="17" />
    <polygon points="17 11 22 14 17 17 17 11" fill="currentColor" stroke="none" />
  </svg>
)

const SaveIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <polyline points="17 21 17 13 7 13 7 21" />
    <polyline points="7 3 7 8 15 8" />
  </svg>
)

function QueueRow({
  track,
  index,
  active,
  past,
  dragIndex,
  dragOverIndex,
  onPlay,
  onRemove,
  onMove,
  onContextMenu,
  onDragState,
}: {
  track: Track
  index: number
  active: boolean
  past: boolean
  dragIndex: number | null
  dragOverIndex: number | null
  onPlay: () => void
  onRemove: () => void
  onMove: (from: number, to: number) => void
  onContextMenu: (e: MouseEvent) => void
  onDragState: (dragIndex: number | null, dragOverIndex: number | null) => void
}) {
  const dragging = dragIndex === index
  const dragTarget = dragOverIndex === index && dragIndex !== null && dragIndex !== index

  return (
    <div
      draggable
      onDragStart={e => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', String(index))
        onDragState(index, null)
      }}
      onDragOver={e => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        onDragState(dragIndex, index)
      }}
      onDragLeave={() => onDragState(dragIndex, null)}
      onDrop={e => {
        e.preventDefault()
        const from = Number(e.dataTransfer.getData('text/plain'))
        if (Number.isFinite(from)) onMove(from, index)
        onDragState(null, null)
      }}
      onDragEnd={() => onDragState(null, null)}
      onDoubleClick={onPlay}
      onContextMenu={onContextMenu}
      className="group grid items-center rounded-md select-none transition-colors duration-150"
      style={{
        gridTemplateColumns: '34px 42px minmax(0, 1fr) 62px 30px',
        gap: 11,
        height: 56,
        padding: '0 12px',
        background: active
          ? 'rgba(195,255,62,0.058)'
          : dragTarget
            ? 'rgba(195,255,62,0.06)'
            : 'transparent',
        borderLeft: active ? '2px solid var(--accent-lime)' : '2px solid transparent',
        color: active ? 'var(--accent-lime)' : past ? 'var(--text-dim)' : 'var(--text-primary)',
        opacity: dragging ? 0.45 : past ? 0.58 : 1,
        outline: dragTarget ? '1px solid rgba(195,255,62,0.26)' : '1px solid transparent',
        cursor: dragging ? 'grabbing' : 'default',
      }}
      onMouseEnter={e => {
        if (!active && !dragTarget) e.currentTarget.style.background = 'rgba(255,255,255,0.035)'
      }}
      onMouseLeave={e => {
        if (!active && !dragTarget) e.currentTarget.style.background = 'transparent'
      }}
    >
      <button
        onClick={onPlay}
        className="relative flex items-center justify-center text-[11px] tabular-nums"
        style={{ color: active ? 'var(--accent-lime)' : 'var(--text-dim)' }}
      >
        <span className={active ? '' : 'group-hover:opacity-0'}>{active ? <PlayMark /> : index + 1}</span>
        {!active && (
          <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100">
            <PlayMark />
          </span>
        )}
        <span className="absolute -left-3 hidden items-center opacity-0 group-hover:flex group-hover:opacity-60">
          <GripIcon />
        </span>
      </button>

      <button
        onClick={onPlay}
        className="block w-[42px] h-[42px] rounded-md overflow-hidden shrink-0 text-left"
        style={{
          background: 'var(--bg-elevated)',
          boxShadow: active ? '0 0 14px rgba(195,255,62,0.10)' : '0 1px 7px rgba(0,0,0,0.32)',
        }}
      >
        {track.cover && <img src={track.cover} alt="" className="w-full h-full object-cover" loading="lazy" />}
      </button>

      <button onClick={onPlay} className="min-w-0 text-left" style={{ color: 'inherit' }}>
        <span className="block truncate text-[13.5px] font-semibold" style={{ color: active ? 'var(--accent-lime)' : 'var(--text-primary)' }}>
          {track.title}
        </span>
        <span
          className="block truncate text-[11px] mt-0.5"
          style={{ color: active ? 'rgba(195,255,62,0.64)' : 'var(--text-dim)' }}
        >
          {track.artist}
        </span>
      </button>

      <span
        className="text-[11.5px] tabular-nums text-right"
        style={{ color: active ? 'var(--accent-lime)' : 'var(--text-muted)' }}
      >
        {formatDuration(track.duration)}
      </span>

      <button
        onClick={onRemove}
        disabled={active}
        className="w-7 h-7 flex items-center justify-center rounded-md opacity-0 transition-all duration-150 group-hover:opacity-100"
        style={{
          color: active ? 'transparent' : 'var(--text-dim)',
          cursor: active ? 'default' : 'pointer',
        }}
        title="Remove from queue"
        onMouseEnter={e => { if (!active) e.currentTarget.style.color = 'var(--text-secondary)' }}
        onMouseLeave={e => { if (!active) e.currentTarget.style.color = 'var(--text-dim)' }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  )
}

export function QueuePage() {
  const navigate = useNavigate()
  const { state, actions } = usePlayer()
  const { t, trackCount } = useI18n()
  const snackbar = useSnackbar()
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const [trackMenu, setTrackMenu] = useState<TrackContextMenuState | null>(null)
  const [actionsOpen, setActionsOpen] = useState(false)

  const playQueue = useMemo(
    () => state.playQueueIds.map(id => state.queue.find(track => track.id === id)).filter(Boolean) as Track[],
    [state.playQueueIds, state.queue]
  )

  const currentTrack = state.currentTrack
  const currentIndex = state.playQueueIndex
  const upcomingCount = currentIndex >= 0 ? Math.max(0, playQueue.length - currentIndex - 1) : playQueue.length
  const currentQueueTrack = currentIndex >= 0 ? playQueue[currentIndex] : null
  const upcomingQueue = currentIndex >= 0
    ? playQueue.map((track, index) => ({ track, index })).slice(currentIndex + 1)
    : playQueue.map((track, index) => ({ track, index }))

  const saveQueueAsPlaylist = () => {
    if (playQueue.length === 0) return
    const createdAt = new Date()
    const name = `Queue ${createdAt.toLocaleDateString(undefined, { month: 'short', day: '2-digit' })}`
    const playlistId = actions.createPlaylist({
      name,
      description: 'Saved from queue',
      cover: currentTrack?.cover || playQueue[0]?.cover || '',
      coverMode: currentTrack?.cover || playQueue[0]?.cover ? 'custom' : 'auto',
    })
    for (const track of playQueue) actions.addTrackToPlaylist(playlistId, track)
    snackbar.show({ message: t('snackbar.playlistCreated') })
    navigate(`/playlist/${playlistId}`)
  }

  const bindQueueRow = (track: Track, index: number) => ({
    track,
    index,
    dragIndex,
    dragOverIndex,
    onPlay: () => actions.playQueueIndex(index),
    onRemove: () => actions.removeFromQueue(index),
    onMove: actions.moveQueueItem,
    onDragState: (nextDragIndex: number | null, nextDragOverIndex: number | null) => {
      setDragIndex(nextDragIndex)
      setDragOverIndex(nextDragOverIndex)
    },
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault()
      setTrackMenu({ x: e.clientX, y: e.clientY, track })
    },
  })

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28 }}
      className="flex-1 min-h-0 overflow-y-auto no-scrollbar"
      style={{ background: 'var(--bg-base)' }}
    >
      <div className="w-full px-8 py-6">
        <div className="mb-6 flex items-end justify-between gap-5">
          <div className="min-w-0">
            <h1 className="font-display" style={{ fontSize: 42, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 0.98 }}>
              {t('player.queue')}
            </h1>
            <p className="mt-2 text-[13px]" style={{ color: 'var(--text-muted)' }}>
              {trackCount(playQueue.length)} / {upcomingCount} {t('player.upcoming')}
            </p>
          </div>

          <div className="relative shrink-0">
            <button
              onClick={() => setActionsOpen(v => !v)}
              className="flex items-center justify-center rounded-md transition-colors duration-150"
              style={{
                width: 34,
                height: 34,
                background: 'rgba(255,255,255,0.025)',
                color: 'var(--text-muted)',
                border: '1px solid var(--border-subtle)',
              }}
              title="Queue actions"
            >
              <span style={{ fontSize: 18, lineHeight: 1 }}>...</span>
            </button>
            {actionsOpen && (
              <div
                className="absolute right-0 top-10 z-20 overflow-hidden rounded-md"
                style={{
                  width: 190,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  boxShadow: '0 18px 44px rgba(0,0,0,0.45)',
                }}
              >
                <button
                  onClick={() => {
                    setActionsOpen(false)
                    saveQueueAsPlaylist()
                  }}
                  disabled={playQueue.length === 0}
                  className="flex w-full items-center gap-2 px-3 text-left text-[12px] font-semibold"
                  style={{ height: 36, color: playQueue.length === 0 ? 'var(--text-dim)' : 'var(--text-secondary)' }}
                >
                  <SaveIcon />
                  {t('playlist.save')}
                </button>
                <button
                  onClick={() => {
                    setActionsOpen(false)
                    actions.clearQueue()
                  }}
                  disabled={upcomingCount === 0}
                  className="flex w-full items-center px-3 text-left text-[12px] font-semibold"
                  style={{ height: 36, color: upcomingCount === 0 ? 'var(--text-dim)' : 'var(--text-secondary)' }}
                >
                  {t('player.clearUpcoming')}
                </button>
              </div>
            )}
          </div>
        </div>

        {!currentTrack && playQueue.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center"
            style={{
              minHeight: 380,
              color: 'var(--text-muted)',
              borderTop: '1px solid var(--border-subtle)',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-center rounded-full mb-4" style={{ width: 58, height: 58, background: 'var(--bg-elevated)', color: 'var(--accent-lime)' }}>
              <EmptyQueueIcon />
            </div>
            <p className="font-display" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>{t('player.queueEmpty')}</p>
          </div>
        ) : (
          <section className="pb-20">
            {currentQueueTrack && (
              <div className="mb-8">
                <QueueRow
                  {...bindQueueRow(currentQueueTrack, currentIndex)}
                  active
                  past={false}
                />
              </div>
            )}

            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text-secondary)', letterSpacing: '0.16em' }}>
                {t('player.upNext')}
              </p>
              <p className="text-[11px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
                {upcomingCount} {t('player.upcoming')}
              </p>
            </div>

            <div className="pt-2">
              {upcomingQueue.map(({ track, index }) => {
                return (
                  <QueueRow
                    key={`${track.id}-${index}`}
                    {...bindQueueRow(track, index)}
                    active={false}
                    past={false}
                  />
                )
              })}
            </div>
          </section>
        )}
      </div>

      <TrackContextMenu
        menu={trackMenu}
        playlists={state.playlists}
        liked={trackMenu ? !!state.queue.find(t => t.id === trackMenu.track.id)?.liked : false}
        queueIndex={trackMenu ? state.playQueueIds.indexOf(trackMenu.track.id) : -1}
        currentTrackId={state.currentTrack?.id}
        onClose={() => setTrackMenu(null)}
        onPlay={actions.setTrack}
        onPlayNext={actions.playNext}
        onAddToQueue={actions.addToQueue}
        onRemoveFromQueue={actions.removeFromQueue}
        onToggleLike={actions.toggleLikeTrack}
        onAddToPlaylist={actions.addTrackToPlaylist}
        onCreatePlaylist={actions.createPlaylist}
      />
    </motion.div>
  )
}
