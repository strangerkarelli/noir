import { motion, AnimatePresence } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { usePlayer } from '../../store/playerStore'
import { formatDuration } from '../../utils/format'
import type { Track } from '../../types'
import { useI18n } from '../../i18n'

/* ─── Icons ─────────────────────────────────────────── */
const PlayIcon  = ({ size = 28 }: { size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"/></svg>
const PauseIcon = ({ size = 28 }: { size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="0.5"/><rect x="14" y="4" width="4" height="16" rx="0.5"/></svg>
const SpinnerIcon = ({ size = 28 }: { size?: number }) => (
  <motion.svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    animate={{ rotate: 360 }}
    transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
  >
    <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" opacity="0.2" />
    <path d="M20 12a8 8 0 0 0-8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </motion.svg>
)
const PrevIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="19 20 9 12 19 4 19 20"/><rect x="5" y="4" width="2" height="16" rx="1"/>
  </svg>
)
const NextIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="5 4 15 12 5 20 5 4"/><rect x="17" y="4" width="2" height="16" rx="1"/>
  </svg>
)
const ShuffleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/>
    <polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>
    <line x1="4" y1="4" x2="9" y2="9"/>
  </svg>
)
const RepeatIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/>
    <polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>
  </svg>
)
const HeartIcon = ({ filled, size = 22 }: { filled: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>
)
const CloseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>
  </svg>
)

function QueuePanel({
  queue,
  queueIndex,
  currentId,
  onPlayIndex,
  onRemoveIndex,
  onMoveIndex,
  onClearQueue,
}: {
  queue: Track[]
  queueIndex: number
  currentId: string
  onPlayIndex: (index: number) => void
  onRemoveIndex: (index: number) => void
  onMoveIndex: (fromIndex: number, toIndex: number) => void
  onClearQueue: () => void
}) {
  const { t, trackCount } = useI18n()
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)
  const upcomingCount = queueIndex >= 0 ? Math.max(0, queue.length - queueIndex - 1) : queue.length

  const resetDrag = () => {
    setDragIndex(null)
    setDragOverIndex(null)
  }

  return (
    <motion.div
      key="queue-panel"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16 }}
      transition={{ duration: 0.2 }}
      className="flex-1 max-w-[560px] flex flex-col min-h-0"
      style={{ height: 'min(620px, 82vh)' }}
    >
      <div className="mb-5">
        <p className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-2" style={{ color: 'var(--accent-lime)' }}>
          {t('player.queue')}
        </p>
        <h1 className="font-display" style={{ fontSize: 42, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>
          {t('player.upNext')}
        </h1>
        <div className="mt-2 flex items-center gap-3">
          <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
            {trackCount(queue.length)} · {upcomingCount} {t('player.upcoming')}
          </p>
          {queue.length > 1 && (
            <button
              onClick={onClearQueue}
              className="text-[11px] font-semibold"
              style={{ color: 'var(--text-dim)' }}
            >
              {t('player.clearUpcoming')}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pr-2">
        {queue.length === 0 ? (
          <div className="flex items-center justify-center h-full text-sm" style={{ color: 'var(--text-muted)' }}>
            {t('player.queueEmpty')}
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {queue.map((track, index) => {
              const active = track.id === currentId
              const past = queueIndex >= 0 && index < queueIndex
              const dragging = dragIndex === index
              const dragTarget = dragOverIndex === index && dragIndex !== null && dragIndex !== index
              return (
                <button
                  key={`${track.id}-${index}`}
                  draggable
                  onDragStart={e => {
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', String(index))
                    setDragIndex(index)
                  }}
                  onDragOver={e => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    setDragOverIndex(index)
                  }}
                  onDragLeave={() => setDragOverIndex(prev => prev === index ? null : prev)}
                  onDrop={e => {
                    e.preventDefault()
                    const from = Number(e.dataTransfer.getData('text/plain'))
                    if (Number.isFinite(from)) onMoveIndex(from, index)
                    resetDrag()
                  }}
                  onDragEnd={resetDrag}
                  onClick={() => onPlayIndex(index)}
                  className="grid items-center w-full text-left rounded-md"
                  style={{
                    gridTemplateColumns: '18px 28px 42px 1fr 48px 24px',
                    gap: 10,
                    padding: '7px 9px',
                    background: active ? 'rgba(195,255,62,0.075)' : dragTarget ? 'rgba(255,255,255,0.055)' : 'transparent',
                    color: active ? 'var(--accent-lime)' : past ? 'var(--text-dim)' : 'var(--text-primary)',
                    opacity: dragging ? 0.45 : 1,
                    outline: dragTarget ? '1px solid rgba(195,255,62,0.24)' : '1px solid transparent',
                    cursor: dragging ? 'grabbing' : 'grab',
                  }}
                >
                  <span className="flex items-center justify-center" style={{ color: active ? 'var(--accent-lime)' : 'var(--text-dim)' }}>
                    <svg width="11" height="14" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true">
                      <circle cx="3" cy="3" r="1.1" /><circle cx="9" cy="3" r="1.1" />
                      <circle cx="3" cy="8" r="1.1" /><circle cx="9" cy="8" r="1.1" />
                      <circle cx="3" cy="13" r="1.1" /><circle cx="9" cy="13" r="1.1" />
                    </svg>
                  </span>
                  <span className="text-[11px] tabular-nums text-center" style={{ color: active ? 'var(--accent-lime)' : 'var(--text-dim)' }}>
                    {active ? (
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style={{ display: 'inline' }}>
                        <polygon points="6 4 20 12 6 20 6 4" />
                      </svg>
                    ) : index + 1}
                  </span>
                  <span className="block w-[42px] h-[42px] rounded overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
                    {track.cover && <img src={track.cover} alt="" className="w-full h-full object-cover" loading="lazy" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">{track.title}</span>
                    <span className="block truncate text-[11px] mt-0.5" style={{ color: active ? 'rgba(195,255,62,0.72)' : 'var(--text-muted)' }}>
                      {track.artist}
                    </span>
                  </span>
                  <span className="text-[11px] tabular-nums text-right" style={{ color: active ? 'var(--accent-lime)' : 'var(--text-muted)' }}>
                    {formatDuration(track.duration)}
                  </span>
                  <span
                    onClick={e => {
                      e.stopPropagation()
                      onRemoveIndex(index)
                    }}
                    className="flex items-center justify-center"
                    style={{ color: 'var(--text-dim)', visibility: active ? 'hidden' : 'visible' }}
                    title={t('player.removeFromQueue')}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </motion.div>
  )
}

/* ─── Component ─────────────────────────────────────── */
export function NowPlayingView({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, actions } = usePlayer()
  const { t } = useI18n()
  const { currentTrack, isPlaying, playbackStatus, playbackError, progress, isShuffled, repeatMode, queue, playQueueIds, playQueueIndex } = state
  const [queueOpen, setQueueOpen] = useState(false)
  const playQueue = useMemo(
    () => playQueueIds.map(id => queue.find(track => track.id === id)).filter(Boolean) as Track[],
    [playQueueIds, queue]
  )
  const isResolving = playbackStatus === 'resolving'
  const isLoading = playbackStatus === 'loading'
  const hasPlaybackError = playbackStatus === 'error'
  const statusText = hasPlaybackError
    ? playbackError || t('player.playbackUnavailable')
    : isResolving
      ? t('player.resolving')
      : isLoading
        ? t('player.buffering')
        : currentTrack?.artist

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && currentTrack && (
        <motion.div
          key="npv"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 280, damping: 34 }}
          className="fixed inset-0 z-50 overflow-hidden"
          style={{ background: 'var(--bg-base)' }}
        >
          {/* ─── Iridescent ambient background ─── */}
          <motion.div
            className="absolute inset-0 pointer-events-none bg-iridescent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.18, rotate: 360 }}
            transition={{
              opacity: { duration: 1.2 },
              rotate: { duration: 60, repeat: Infinity, ease: 'linear' },
            }}
            style={{
              filter: 'blur(140px) saturate(1.4)',
              transform: 'scale(1.4)',
              transformOrigin: 'center',
            }}
          />
          {/* vignette to darken edges */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: 'radial-gradient(ellipse at center, transparent 0%, rgba(8,8,10,0.5) 60%, rgba(8,8,10,0.95) 100%)',
            }}
          />

          {/* ─── Top bar ─── */}
          <div className="relative z-10 flex items-center justify-between px-8 pt-6">
            <button
              onClick={onClose}
              className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.15em] uppercase transition-colors duration-150"
              style={{ color: 'var(--text-muted)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
            >
              <CloseIcon /> Close
            </button>

            <div className="flex items-center gap-6">
              <span className="text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--text-dim)' }}>
                {t('player.nowPlaying')}
              </span>
            </div>

            <div className="flex items-center gap-5">
              <button
                className="text-[11px] font-semibold tracking-[0.15em] uppercase transition-colors duration-150"
                style={{ color: 'var(--text-muted)' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
              >
                {t('player.lyrics')}
              </button>
              <button
                onClick={() => setQueueOpen(v => !v)}
                className="text-[11px] font-semibold tracking-[0.15em] uppercase transition-colors duration-150"
                style={{ color: queueOpen ? 'var(--accent-lime)' : 'var(--text-muted)' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
                onMouseLeave={e => (e.currentTarget.style.color = queueOpen ? 'var(--accent-lime)' : 'var(--text-muted)')}
              >
                {t('player.queue')}
              </button>
            </div>
          </div>

          {/* ─── Main content ─── */}
          <div className="relative z-10 flex-1 flex items-center justify-center gap-16 px-16" style={{ height: 'calc(100% - 64px)' }}>
            {/* Cover */}
            <motion.div
              key={currentTrack.id + '-cover'}
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative shrink-0"
              style={{ width: 420, height: 420 }}
            >
              {/* Glow under cover */}
              <div
                className="absolute -inset-4 rounded-3xl blur-2xl opacity-60"
                style={{
                  background: 'var(--grad-iridescent)',
                  filter: 'blur(40px) saturate(1.2)',
                  zIndex: -1,
                }}
              />
              <img
                src={currentTrack.cover}
                alt={currentTrack.album}
                className="w-full h-full rounded-2xl object-cover relative"
                style={{
                  boxShadow: '0 30px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.05)',
                }}
              />
            </motion.div>

            {/* Info + controls / Queue */}
            {queueOpen ? (
              <QueuePanel
                queue={playQueue}
                queueIndex={playQueueIndex}
                currentId={currentTrack.id}
                onPlayIndex={actions.playQueueIndex}
                onRemoveIndex={actions.removeFromQueue}
                onMoveIndex={actions.moveQueueItem}
                onClearQueue={actions.clearQueue}
              />
            ) : (
            <div className="flex-1 max-w-[520px] flex flex-col">
              <motion.div
                key={currentTrack.id + '-meta'}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
              >
                <p
                  className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-3"
                  style={{ color: 'var(--accent-lime)' }}
                >
                  {currentTrack.album || 'Single'}
                </p>
                <h1
                  className="font-display font-bold leading-[0.95] mb-4"
                  style={{
                    fontSize: 56,
                    color: 'var(--text-primary)',
                    letterSpacing: '-0.03em',
                  }}
                >
                  {currentTrack.title}
                </h1>
                <p
                  className="font-display text-[20px] mb-12"
                  title={hasPlaybackError ? statusText || undefined : currentTrack.artist}
                  style={{ color: hasPlaybackError ? 'var(--accent-magenta)' : isResolving || isLoading ? 'var(--accent-lime)' : 'var(--text-secondary)' }}
                >
                  {statusText}
                </p>
              </motion.div>

              {/* Progress */}
              <div className="mb-8">
                <input
                  type="range"
                  min={0} max={1} step={0.001}
                  value={progress}
                  disabled={isResolving || hasPlaybackError}
                  onChange={e => actions.setProgress(parseFloat(e.target.value))}
                  className="w-full"
                  style={{
                    background: `linear-gradient(to right,
                      var(--accent-lime) 0%,
                      var(--accent-lime) ${progress * 100}%,
                      rgba(255,255,255,0.08) ${progress * 100}%,
                      rgba(255,255,255,0.08) 100%)`,
                  }}
                />
                <div className="flex justify-between mt-2 tabular-nums" style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                  <span>{formatDuration(Math.floor(progress * currentTrack.duration))}</span>
                  <span>{formatDuration(currentTrack.duration)}</span>
                </div>
              </div>

              {/* Transport */}
              <div className="flex items-center justify-between">
                {/* Left: shuffle */}
                <button
                  onClick={actions.toggleShuffle}
                  className="transition-colors duration-150"
                  style={{ color: isShuffled ? 'var(--accent-lime)' : 'var(--text-muted)' }}
                >
                  <ShuffleIcon />
                </button>

                {/* Center: prev / play / next */}
                <div className="flex items-center gap-6">
                  <button
                    onClick={actions.prevTrack}
                    className="transition-colors duration-150"
                    style={{ color: 'var(--text-primary)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-primary)')}
                  >
                    <PrevIcon />
                  </button>

                  {/* Chrome play button */}
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    onClick={actions.togglePlay}
                    disabled={isResolving}
                    className="relative w-[68px] h-[68px] rounded-full flex items-center justify-center bg-chrome"
                    style={{
                      color: '#0a0a0c',
                      boxShadow: 'var(--shadow-chrome)',
                      opacity: isResolving ? 0.72 : 1,
                      cursor: isResolving ? 'wait' : 'pointer',
                    }}
                    aria-label={isPlaying ? t('player.pause') : t('player.play')}
                  >
                    {/* chrome highlight */}
                    <span
                      className="absolute inset-0 rounded-full pointer-events-none"
                      style={{
                        background: 'radial-gradient(circle at 35% 25%, rgba(255,255,255,0.7), transparent 50%)',
                      }}
                    />
                    <span className="relative" style={{ marginLeft: isPlaying || isResolving || isLoading ? 0 : 3 }}>
                      {isResolving || isLoading ? <SpinnerIcon /> : isPlaying ? <PauseIcon /> : <PlayIcon />}
                    </span>
                  </motion.button>

                  <button
                    onClick={actions.nextTrack}
                    className="transition-colors duration-150"
                    style={{ color: 'var(--text-primary)' }}
                    onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
                    onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-primary)')}
                  >
                    <NextIcon />
                  </button>
                </div>

                {/* Right: repeat */}
                <button
                  onClick={actions.cycleRepeat}
                  className="relative transition-colors duration-150"
                  style={{ color: repeatMode !== 'none' ? 'var(--accent-lime)' : 'var(--text-muted)' }}
                >
                  <RepeatIcon />
                  {repeatMode === 'one' && (
                    <span
                      className="absolute -top-1 -right-2 text-[9px] font-black leading-none"
                      style={{ color: 'var(--accent-lime)' }}
                    >1</span>
                  )}
                </button>
              </div>

              {/* Like */}
              <div className="mt-10 flex items-center gap-4">
                <motion.button
                  whileTap={{ scale: 1.2 }}
                  onClick={() => actions.toggleLike(currentTrack.id)}
                  className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-150"
                  style={{
                    color: currentTrack.liked ? 'var(--accent-magenta)' : 'var(--text-muted)',
                    background: currentTrack.liked ? 'rgba(255, 62, 195, 0.12)' : 'transparent',
                    border: currentTrack.liked ? '1px solid rgba(255, 62, 195, 0.3)' : '1px solid var(--border-subtle)',
                  }}
                >
                  <HeartIcon filled={currentTrack.liked} size={18} />
                </motion.button>

                <div className="flex-1 h-[1px]" style={{ background: 'var(--border-subtle)' }} />

                <span className="text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--text-dim)' }}>
                  {(currentTrack.source || 'local')} · {currentTrack.year || '—'}
                </span>
              </div>
            </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
