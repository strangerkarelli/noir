import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import { usePlayer } from '../../store/playerStore'
import { formatDuration } from '../../utils/format'
import { useI18n } from '../../i18n'

/* ─── SVG Icons ─────────────────────────────────────────────────── */
const PlayIcon  = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
const PauseIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>

const SpinnerIcon = () => (
  <motion.svg
    width="18"
    height="18"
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
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="19 20 9 12 19 4 19 20"/>
    <rect x="5" y="4" width="2" height="16" rx="1"/>
  </svg>
)
const NextIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="5 4 15 12 5 20 5 4"/>
    <rect x="17" y="4" width="2" height="16" rx="1"/>
  </svg>
)

const ShuffleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 3 21 3 21 8"/>
    <line x1="4" y1="20" x2="21" y2="3"/>
    <polyline points="21 16 21 21 16 21"/>
    <line x1="15" y1="15" x2="21" y2="21"/>
    <line x1="4" y1="4" x2="9" y2="9"/>
  </svg>
)

const RepeatIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="17 1 21 5 17 9"/>
    <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
    <polyline points="7 23 3 19 7 15"/>
    <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
  </svg>
)

const HeartIcon = ({ filled }: { filled: boolean }) => (
  <svg width="13" height="13" viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
  >
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>
)

const VolumeIcon = ({ muted, level }: { muted: boolean; level: number }) => {
  if (muted || level === 0) return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
      <line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>
    </svg>
  )
  if (level < 0.45) return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
    </svg>
  )
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
    </svg>
  )
}

const QueueIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <line x1="4" y1="7" x2="16" y2="7" />
    <line x1="4" y1="12" x2="13" y2="12" />
    <line x1="4" y1="17" x2="10" y2="17" />
    <polygon points="17 10 22 13 17 16 17 10" fill="currentColor" stroke="none" />
  </svg>
)

/* ─── Component ─────────────────────────────────────────────────── */
export function BottomPlayer({ onExpand }: { onExpand?: () => void }) {
  const { state, actions } = usePlayer()
  const { t } = useI18n()
  const { currentTrack, isPlaying, playbackStatus, playbackError, progress, volume, isMuted, isShuffled, repeatMode } = state

  if (!currentTrack) return null

  const elapsed  = Math.floor(progress * currentTrack.duration)
  const volLevel = isMuted ? 0 : volume
  const isResolving = playbackStatus === 'resolving'
  const isLoading = playbackStatus === 'loading'
  const hasPlaybackError = playbackStatus === 'error'
  const statusText = hasPlaybackError
    ? playbackError || t('player.playbackUnavailable')
    : isResolving
      ? t('player.resolving')
      : isLoading
        ? t('player.buffering')
        : currentTrack.artist

  return (
    <motion.footer
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94], delay: 0.1 }}
      className="relative shrink-0 flex items-center"
      style={{
        height: 'var(--player-height)',
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--border-subtle)',
      }}
    >
      {/* ══ LEFT — Track info ══════════════════════════════════════ */}
      <div className="flex items-center gap-3 pl-5 w-[260px] shrink-0">
        {/* Artwork — click to expand Now Playing */}
        <motion.img
          key={currentTrack.id}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          whileHover={{ scale: 1.05 }}
          transition={{ duration: 0.22 }}
          src={currentTrack.cover}
          alt={currentTrack.album}
          onClick={onExpand}
          className="w-[46px] h-[46px] rounded-lg object-cover shrink-0 cursor-pointer"
          style={{ boxShadow: '0 4px 16px rgba(0,0,0,0.5)' }}
        />

        {/* Title + Artist — click to expand */}
        <div className="min-w-0 flex-1 cursor-pointer" onClick={onExpand}>
          <AnimatePresence mode="wait">
            <motion.p
              key={currentTrack.id + 'title'}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.16 }}
              className="text-[12.5px] font-semibold truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              {currentTrack.title}
            </motion.p>
          </AnimatePresence>
          <p
            className="text-[11px] truncate mt-px"
            title={hasPlaybackError ? statusText : currentTrack.artist}
            style={{ color: hasPlaybackError ? 'var(--accent-magenta)' : isResolving || isLoading ? 'var(--accent-lime)' : 'var(--text-muted)' }}
          >
            {statusText}
          </p>
        </div>

        {/* Like */}
        <motion.button
          whileTap={{ scale: 1.2 }}
          onClick={() => actions.toggleLike(currentTrack.id)}
          className="shrink-0 transition-colors duration-150"
          style={{ color: currentTrack.liked ? 'var(--accent-rose)' : 'var(--text-dim)' }}
        >
          <HeartIcon filled={currentTrack.liked} />
        </motion.button>
      </div>

      {/* ══ CENTER — Controls + Scrubber ══════════════════════════ */}
      <div className="flex-1 flex flex-col items-center justify-center gap-2.5 px-4">

        {/* Transport controls */}
        <div className="flex items-center gap-4">
          {/* Shuffle */}
          <button
            onClick={actions.toggleShuffle}
            className="relative w-8 h-8 flex items-center justify-center rounded-full transition-colors duration-150"
            style={{ color: isShuffled ? 'var(--accent-purple)' : 'var(--text-dim)' }}
            onMouseEnter={e => { if (!isShuffled) e.currentTarget.style.color = 'var(--text-primary)' }}
            onMouseLeave={e => { if (!isShuffled) e.currentTarget.style.color = 'var(--text-dim)' }}
          >
            <ShuffleIcon />
            {isShuffled && (
              <span
                className="absolute -bottom-[3px] left-1/2 -translate-x-1/2 w-[4px] h-[4px] rounded-full"
                style={{ background: 'var(--accent-purple)' }}
              />
            )}
          </button>

          {/* Prev */}
          <button
            onClick={actions.prevTrack}
            className="w-9 h-9 flex items-center justify-center rounded-full transition-all duration-150"
            style={{ color: 'var(--text-secondary)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-secondary)')}
          >
            <PrevIcon />
          </button>

          {/* Play / Pause */}
          <motion.button
            whileTap={{ scale: 0.93 }}
            onClick={actions.togglePlay}
            disabled={isResolving}
            className="w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-200"
            style={{
              background: 'var(--accent-purple)',
              color: '#000',
              boxShadow: '0 4px 18px rgba(0,0,0,0.45)',
              opacity: isResolving ? 0.72 : 1,
              cursor: isResolving ? 'wait' : 'pointer',
            }}
            aria-label={isPlaying ? t('player.pause') : t('player.play')}
          >
            {isResolving || isLoading ? <SpinnerIcon /> : isPlaying ? <PauseIcon /> : <PlayIcon />}
          </motion.button>

          {/* Next */}
          <button
            onClick={actions.nextTrack}
            className="w-9 h-9 flex items-center justify-center rounded-full transition-all duration-150"
            style={{ color: 'var(--text-secondary)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-secondary)')}
          >
            <NextIcon />
          </button>

          {/* Repeat */}
          <button
            onClick={actions.cycleRepeat}
            className="relative w-8 h-8 flex items-center justify-center rounded-full transition-colors duration-150"
            style={{ color: repeatMode !== 'none' ? 'var(--accent-purple)' : 'var(--text-dim)' }}
            onMouseEnter={e => { if (repeatMode === 'none') e.currentTarget.style.color = 'var(--text-primary)' }}
            onMouseLeave={e => { if (repeatMode === 'none') e.currentTarget.style.color = 'var(--text-dim)' }}
          >
            <RepeatIcon />
            {repeatMode === 'one' && (
              <span
                className="absolute -top-0.5 -right-1 text-[8px] font-black leading-none"
                style={{ color: 'var(--accent-purple)' }}
              >1</span>
            )}
            {repeatMode !== 'none' && (
              <span
                className="absolute -bottom-[3px] left-1/2 -translate-x-1/2 w-[4px] h-[4px] rounded-full"
                style={{ background: 'var(--accent-purple)' }}
              />
            )}
          </button>
        </div>

        {/* Scrubber */}
        <div className="flex items-center gap-2.5 w-full max-w-[380px]">
          <span className="text-[10px] tabular-nums w-8 text-right shrink-0" style={{ color: 'var(--text-dim)' }}>
            {formatDuration(elapsed)}
          </span>

          <div className="flex-1 flex items-center h-4">
            <input
              type="range"
              min={0} max={1} step={0.001}
              value={progress}
              disabled={isResolving || hasPlaybackError}
              onChange={e => actions.setProgress(parseFloat(e.target.value))}
              className="w-full"
              style={{
                background: `linear-gradient(to right,
                  var(--accent-purple) 0%,
                  var(--accent-purple) ${progress * 100}%,
                  var(--bg-overlay) ${progress * 100}%,
                  var(--bg-overlay) 100%)`,
              }}
            />
          </div>

          <span className="text-[10px] tabular-nums w-8 shrink-0" style={{ color: 'var(--text-dim)' }}>
            {formatDuration(currentTrack.duration)}
          </span>
        </div>
      </div>

      {/* ══ RIGHT — Volume ═════════════════════════════════════════ */}
      <div className="flex items-center gap-2.5 pr-5 w-[230px] justify-end shrink-0">
        <Link
          to="/queue"
          className="shrink-0 w-8 h-8 flex items-center justify-center rounded-md transition-colors duration-150"
          style={{ color: 'var(--text-dim)', textDecoration: 'none' }}
          title={t('player.queue')}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-dim)')}
        >
          <QueueIcon />
        </Link>

        <button
          onClick={actions.toggleMute}
          className="shrink-0 transition-colors duration-150"
          style={{ color: 'var(--text-dim)' }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-muted)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-dim)')}
        >
          <VolumeIcon muted={isMuted} level={volume} />
        </button>

        <input
          type="range"
          min={0} max={1} step={0.01}
          value={volLevel}
          onChange={e => actions.setVolume(parseFloat(e.target.value))}
          className="w-20"
          style={{
            background: `linear-gradient(to right,
              var(--accent-purple) 0%,
              var(--accent-purple) ${volLevel * 100}%,
              var(--bg-overlay) ${volLevel * 100}%,
              var(--bg-overlay) 100%)`,
          }}
        />

        <span className="text-[10px] tabular-nums w-6" style={{ color: 'var(--text-dim)' }}>
          {Math.round(volLevel * 100)}
        </span>
      </div>
    </motion.footer>
  )
}
