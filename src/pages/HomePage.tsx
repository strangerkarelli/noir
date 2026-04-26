import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import type { Track, Playlist } from '../types'
import { usePlayer } from '../store/playerStore'
import { formatDuration } from '../utils/format'
import { TrackContextMenu } from '../components/tracks/TrackContextMenu'
import type { TrackContextMenuState } from '../components/tracks/TrackContextMenu'
import { useI18n } from '../i18n'
import { useSnackbar } from '../components/feedback/Snackbar'

function getGreeting(t: (key: string) => string) {
  const h = new Date().getHours()
  if (h < 6) return t('home.greetingNight')
  if (h < 12) return t('home.greetingMorning')
  if (h < 18) return t('home.greetingAfternoon')
  return t('home.greetingEvening')
}

function formatDateLabel(language: string) {
  const d = new Date()
  return d.toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US', { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase()
}

export function HomePage() {
  const { state, actions } = usePlayer()
  const { language, t, trackCount } = useI18n()
  const snackbar = useSnackbar()
  const navigate = useNavigate()
  const [trackMenu, setTrackMenu] = useState<TrackContextMenuState | null>(null)

  const { queue: allTracks, playlists, currentTrack } = state

  const likedTracks = useMemo(() => allTracks.filter(t => t.liked), [allTracks])
  const recentlyAdded = useMemo(
    () => [...allTracks].sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || '')).slice(0, 10),
    [allTracks]
  )

  const hasLibrary = allTracks.length > 0 || playlists.length > 0

  // Hero track: current → most recent liked → first queue track
  const heroTrack: Track | null = currentTrack || likedTracks[0] || recentlyAdded[0] || null

  const playFirstOfPlaylist = (pl: Playlist) => {
    const track = allTracks.find(t => t.id === pl.trackIds[0])
    if (track) actions.setTrack(track)
  }

  return (
    <motion.div
      className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar relative"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      style={{ background: 'var(--bg-base)' }}
    >
      {/* Ambient iridescent glow in hero corner */}
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          top: -180,
          right: -140,
          width: 560,
          height: 560,
          background: 'var(--grad-iridescent)',
          filter: 'blur(140px)',
          opacity: 0.17,
          zIndex: 0,
        }}
      />

      <div className="relative" style={{ padding: '32px 48px 56px', zIndex: 1 }}>
        {/* ── Hero ───────────────────────── */}
        <div className="flex items-center gap-2" style={{ marginBottom: 28 }}>
          <span
            className="block rounded-full"
            style={{ width: 6, height: 6, background: 'var(--accent-lime)' }}
          />
          <span
            className="text-[10px] font-semibold tabular-nums"
            style={{
              color: 'var(--text-muted)',
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
            }}
          >
            {getGreeting(t)} · {formatDateLabel(language)}
          </span>
        </div>

        {!hasLibrary && <HeroEmpty onSearch={() => navigate('/search')} />}
        {hasLibrary && heroTrack && (
          <HeroFeature
            track={heroTrack}
            isCurrent={currentTrack?.id === heroTrack.id}
            onPlay={() => actions.setTrack(heroTrack)}
            onToggleLike={() => {
              const wasLiked = !!allTracks.find(t => t.id === heroTrack.id)?.liked
              actions.toggleLikeTrack(heroTrack)
              snackbar.show({ message: wasLiked ? t('snackbar.removedFromLiked') : t('snackbar.addedToLiked') })
            }}
            liked={!!allTracks.find(t => t.id === heroTrack.id)?.liked}
          />
        )}

        {/* ── Quick shelves — liked + playlists ─── */}
        {hasLibrary && (
          <div
            className="grid gap-3"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', marginTop: 72 }}
          >
            {likedTracks.length > 0 && (
              <QuickShelf
                cover={likedTracks[0].cover}
                title={t('nav.liked')}
                meta={`${likedTracks.length} ${t('home.likedSaved')}`}
                to="/liked"
                accent
              />
            )}
            {playlists.slice(0, 5).map(pl => (
              <QuickShelf
                key={pl.id}
                cover={pl.cover}
                title={pl.name}
                meta={trackCount(pl.trackIds.length)}
                to={`/playlist/${pl.id}`}
                onPlay={() => playFirstOfPlaylist(pl)}
              />
            ))}
          </div>
        )}

        {/* ── Playlists row ─── */}
        {playlists.length > 0 && (
          <Section
            title={t('home.yourPlaylists')}
            action={
              <Link to="/playlists" style={{ textDecoration: 'none' }}>
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold"
                  style={{
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: 'var(--text-muted)',
                    transition: 'color 150ms ease',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent-lime)')}
                  onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
                >
                  {t('home.showAll')}
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </span>
              </Link>
            }
          >
            <div className="flex gap-4 overflow-x-auto no-scrollbar" style={{ paddingBottom: 4 }}>
              {playlists.map(pl => (
                <PlaylistCard
                  key={pl.id}
                  playlist={pl}
                  onPlay={() => playFirstOfPlaylist(pl)}
                />
              ))}
            </div>
          </Section>
        )}

        {/* ── Recently added tracks ─── */}
        {recentlyAdded.length > 0 && (
          <Section title={t('home.recentlyAdded')}>
            <div className="flex flex-col" style={{ gap: 1 }}>
              {recentlyAdded.map((track, i) => (
                <TrackLine
                  key={track.id}
                  track={track}
                  index={i}
                  active={currentTrack?.id === track.id}
                  liked={!!allTracks.find(t => t.id === track.id)?.liked}
                  onPlay={() => actions.setTrack(track)}
                  onToggleLike={() => {
                    const wasLiked = !!allTracks.find(t => t.id === track.id)?.liked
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
          </Section>
        )}
      </div>

      <TrackContextMenu
        menu={trackMenu}
        playlists={playlists}
        liked={trackMenu ? !!allTracks.find(t => t.id === trackMenu.track.id)?.liked : false}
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

/* ────────── Hero variants ────────── */

function HeroEmpty({ onSearch }: { onSearch: () => void }) {
  const { t } = useI18n()

  return (
    <div className="pt-4 pb-8">
      <h1
        className="font-display"
        style={{
          fontSize: 72,
          fontWeight: 700,
          letterSpacing: '-0.035em',
          lineHeight: 0.95,
          color: 'var(--text-primary)',
        }}
      >
        {t('home.emptyTitleA')} <span style={{ fontStyle: 'italic', color: 'var(--accent-lime)' }}>{t('home.emptyTitleB')}</span>.
        <br />{t('home.emptyTitleC')}
      </h1>
      <p className="mt-5 max-w-md text-sm" style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
        {t('home.emptyDesc')}
      </p>
      <div className="mt-6 flex gap-3">
        <button
          onClick={onSearch}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold"
          style={{
            background: 'var(--accent-lime)',
            color: '#08080A',
            boxShadow: '0 8px 24px rgba(195, 255, 62, 0.35)',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          {t('page.searchSoundCloud')}
        </button>
        <NavLink
          to="/import"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold"
          style={{
            background: 'transparent',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-dim)',
            textDecoration: 'none',
          }}
        >
          {t('home.importUrl')}
        </NavLink>
      </div>
    </div>
  )
}

function HeroFeature({
  track,
  isCurrent,
  liked,
  onPlay,
  onToggleLike,
}: {
  track: Track
  isCurrent: boolean
  liked: boolean
  onPlay: () => void
  onToggleLike: () => void
}) {
  const { t } = useI18n()

  return (
    <div className="flex items-start gap-6 pt-2">
      <div
        className="relative shrink-0 overflow-hidden"
        style={{
          width: 168,
          height: 168,
          borderRadius: 8,
          background: 'var(--bg-elevated)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px var(--border-subtle)',
        }}
      >
        {track.cover ? (
          <img src={track.cover} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full" style={{ background: 'var(--grad-iridescent)', opacity: 0.3, filter: 'blur(12px)' }} />
        )}
        {/* Iridescent glow behind */}
        <div
          aria-hidden
          className="absolute"
          style={{
            inset: -20,
            background: 'var(--grad-iridescent)',
            filter: 'blur(40px)',
            opacity: 0.2,
            zIndex: -1,
          }}
        />
      </div>

      <div className="flex flex-col min-w-0 pb-2 flex-1">
        <span
          className="text-[10px] font-semibold mb-3"
          style={{
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color: 'var(--accent-lime)',
          }}
        >
          {isCurrent ? t('home.nowPlaying') : t('home.pickUp')}
        </span>
        <h1
          className="font-display truncate"
          style={{
            fontSize: 52,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            lineHeight: 1.02,
            color: 'var(--text-primary)',
            marginBottom: 10,
          }}
        >
          {track.title}
        </h1>
        <p className="text-[13px] truncate" style={{ color: 'var(--text-secondary)' }}>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{track.artist}</span>
          <span style={{ color: 'var(--text-dim)', margin: '0 8px' }}>·</span>
          {formatDuration(track.duration)}
        </p>

        <div className="flex items-center gap-3" style={{ marginTop: 28 }}>
          <motion.button
            onClick={onPlay}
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
            aria-label={t('player.play')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </motion.button>
          <motion.button
            onClick={onToggleLike}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.9 }}
            className="flex items-center justify-center rounded-full"
            style={{
              width: 40,
              height: 40,
              background: liked ? 'rgba(195,255,62,0.12)' : 'rgba(255,255,255,0.04)',
              border: `1px solid ${liked ? 'rgba(195,255,62,0.45)' : 'var(--border-dim)'}`,
              color: liked ? 'var(--accent-lime)' : 'var(--text-secondary)',
            }}
            title={liked ? t('menu.removeLiked') : t('menu.saveLiked')}
          >
            <HeartIcon filled={liked} size={16} />
          </motion.button>
        </div>
      </div>
    </div>
  )
}

/* ────────── Quick shelf card ────────── */

function QuickShelf({
  cover,
  title,
  meta,
  to,
  onPlay,
  accent,
}: {
  cover: string
  title: string
  meta: string
  to: string
  onPlay?: () => void
  accent?: boolean
}) {
  const { t } = useI18n()

  return (
    <NavLink to={to} style={{ textDecoration: 'none' }}>
      <motion.div
        className="group relative flex items-center overflow-hidden rounded-lg cursor-pointer"
        style={{
          background: 'var(--bg-surface)',
          border: `1px solid ${accent ? 'rgba(195,255,62,0.18)' : 'var(--border-subtle)'}`,
          height: 64,
        }}
        whileHover={{ background: 'var(--bg-elevated)' }}
        transition={{ duration: 0.15 }}
      >
        <div
          className="shrink-0 h-full overflow-hidden"
          style={{ width: 64, background: accent ? 'var(--grad-iridescent)' : 'var(--bg-elevated)' }}
        >
          {cover && <img src={cover} alt="" className="w-full h-full object-cover" />}
        </div>
        <div className="flex-1 min-w-0 px-4 flex flex-col justify-center">
          <span
            className="truncate"
            style={{
              fontSize: 13.5,
              fontWeight: 600,
              color: 'var(--text-primary)',
              letterSpacing: '-0.005em',
              lineHeight: 1.2,
            }}
          >
            {title}
          </span>
          <span className="truncate text-[11px]" style={{ color: 'var(--text-muted)', marginTop: 3, lineHeight: 1.2 }}>
            {meta}
          </span>
        </div>
        {onPlay && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            className="absolute flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            style={{
              right: 8,
              width: 34,
              height: 34,
              background: 'var(--accent-lime)',
              color: '#08080A',
              boxShadow: '0 6px 16px rgba(195, 255, 62, 0.35)',
            }}
            onClick={e => { e.preventDefault(); e.stopPropagation(); onPlay() }}
            aria-label={`${t('player.play')} ${title}`}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </motion.button>
        )}
      </motion.div>
    </NavLink>
  )
}

/* ────────── Playlist card (horizontal scroll) ────────── */

function PlaylistCard({ playlist, onPlay }: { playlist: Playlist; onPlay: () => void }) {
  const { t, trackCount } = useI18n()

  return (
    <NavLink to={`/playlist/${playlist.id}`} style={{ textDecoration: 'none' }}>
      <motion.div
        className="group shrink-0 relative"
        style={{
          width: 172,
          padding: 12,
          borderRadius: 8,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
        }}
        whileHover={{ y: -2, background: 'var(--bg-elevated)' }}
        transition={{ duration: 0.18 }}
      >
        <div
          className="relative w-full overflow-hidden mb-3"
          style={{
            aspectRatio: '1 / 1',
            borderRadius: 6,
            boxShadow: '0 8px 20px rgba(0,0,0,0.5)',
            background: 'var(--bg-elevated)',
          }}
        >
          {playlist.cover ? (
            <img src={playlist.cover} alt="" className="w-full h-full object-cover" loading="lazy" />
          ) : (
            <div className="w-full h-full" style={{ background: 'var(--grad-iridescent)', opacity: 0.25, filter: 'blur(14px)' }} />
          )}
          <motion.button
            initial={{ opacity: 0, y: 8 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            className="absolute flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 group-hover:translate-y-0 translate-y-2 transition-all duration-200"
            style={{
              right: 8,
              bottom: 8,
              width: 40,
              height: 40,
              background: 'var(--accent-lime)',
              color: '#08080A',
              boxShadow: '0 8px 20px rgba(195, 255, 62, 0.4)',
            }}
            onClick={e => { e.preventDefault(); e.stopPropagation(); onPlay() }}
            aria-label={`${t('player.play')} ${playlist.name}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </motion.button>
        </div>
        <p
          className="truncate font-display"
          style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.005em' }}
        >
          {playlist.name}
        </p>
        <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)', marginTop: 2 }}>
          {trackCount(playlist.trackIds.length)}
        </p>
      </motion.div>
    </NavLink>
  )
}

/* ────────── Recently added line ────────── */

function TrackLine({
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
  const { t } = useI18n()

  return (
    <motion.div
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.2) }}
      onDoubleClick={onPlay}
      onContextMenu={onContextMenu}
      className="group grid items-center cursor-pointer rounded-md"
      style={{
        gridTemplateColumns: '24px 44px 1fr 22px 52px',
        gap: 12,
        padding: '6px 10px',
        background: active ? 'rgba(195,255,62,0.06)' : 'transparent',
        transition: 'background 120ms ease',
      }}
      whileHover={!active ? { background: 'rgba(255,255,255,0.035)' } : undefined}
    >
      <div className="flex items-center justify-center">
        <span className="text-[11px] tabular-nums group-hover:hidden" style={{ color: 'var(--text-dim)' }}>
          {index + 1}
        </span>
        <button
          onClick={e => { e.stopPropagation(); onPlay() }}
          className="hidden group-hover:flex items-center justify-center"
          style={{ color: 'var(--accent-lime)' }}
          aria-label={t('player.play')}
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="6 4 20 12 6 20 6 4" />
          </svg>
        </button>
      </div>
      <div className="w-11 h-11 shrink-0 overflow-hidden" style={{ borderRadius: 4, background: 'var(--bg-elevated)' }}>
        {track.cover && <img src={track.cover} alt="" className="w-full h-full object-cover" loading="lazy" />}
      </div>
      <div className="min-w-0">
        <p className="truncate" style={{ fontSize: 13, fontWeight: 500, color: active ? 'var(--accent-lime)' : 'var(--text-primary)' }}>
          {track.title}
        </p>
        <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)', marginTop: 1 }}>
          {track.artist}
        </p>
      </div>
      <div className="flex items-center justify-center" style={{ width: 20, height: 20 }}>
        <button
          onClick={e => { e.stopPropagation(); onToggleLike() }}
          className={`items-center justify-center ${liked ? 'flex' : 'hidden group-hover:flex'}`}
          style={{ color: liked ? 'var(--accent-lime)' : 'var(--text-secondary)', width: 20, height: 20 }}
          title={liked ? t('menu.removeLiked') : t('menu.saveLiked')}
        >
          <HeartIcon filled={liked} size={13} />
        </button>
      </div>
      <span className="text-[11px] tabular-nums text-right" style={{ color: 'var(--text-muted)' }}>
        {formatDuration(track.duration)}
      </span>
    </motion.div>
  )
}

/* ────────── Section wrapper ────────── */

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 56 }}>
      <div className="flex items-baseline gap-4" style={{ marginBottom: 20 }}>
        <h2
          className="font-display"
          style={{
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: '-0.015em',
            color: 'var(--text-primary)',
          }}
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </div>
  )
}

/* ────────── Heart icon ────────── */

function HeartIcon({ filled, size = 16 }: { filled: boolean; size?: number }) {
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
