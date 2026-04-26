import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import type { Track } from '../types'
import { usePlayer } from '../store/playerStore'
import { formatDuration } from '../utils/format'
import { TrackContextMenu } from '../components/tracks/TrackContextMenu'
import type { TrackContextMenuState } from '../components/tracks/TrackContextMenu'
import { useI18n } from '../i18n'
import { useSnackbar } from '../components/feedback/Snackbar'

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

function formatPlays(n: number): string {
  if (!n) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(n)
}

export function SearchPage() {
  const { search } = useLocation()
  const { actions, state } = usePlayer()
  const { t } = useI18n()
  const snackbar = useSnackbar()

  const query = useMemo(() => {
    return new URLSearchParams(search).get('q')?.trim() || ''
  }, [search])

  const [tracks, setTracks] = useState<Track[]>([])
  const [playlists, setPlaylists] = useState<SoundCloudPlaylistLite[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [trackMenu, setTrackMenu] = useState<TrackContextMenuState | null>(null)
  const reqRef = useRef(0)

  useEffect(() => {
    if (!query) {
      setTracks([])
      setPlaylists([])
      setLoading(false)
      setError(null)
      return
    }
    if (!window.electron?.soundcloud?.search) {
      setError('SoundCloud search unavailable')
      return
    }

    setLoading(true)
    setError(null)
    const myReq = ++reqRef.current

    const t = setTimeout(async () => {
      const sc = window.electron!.soundcloud!
      const [trackRes, plRes] = await Promise.all([
        sc.search(query, 12).catch(err => ({ ok: false, error: err?.message || 'failed' })),
        sc.searchPlaylists ? sc.searchPlaylists(query, 8).catch(() => ({ ok: false })) : Promise.resolve({ ok: false }),
      ])
      if (myReq !== reqRef.current) return

      if (trackRes.ok && 'tracks' in trackRes && trackRes.tracks) {
        setTracks(trackRes.tracks)
      } else {
        setTracks([])
        if ('error' in trackRes && trackRes.error) setError(trackRes.error)
      }

      if (plRes.ok && 'playlists' in plRes && plRes.playlists) {
        setPlaylists(plRes.playlists)
      } else {
        setPlaylists([])
      }

      setLoading(false)
    }, 260)

    return () => clearTimeout(t)
  }, [query])

  const topResult = tracks[0] || null
  const songList = tracks.slice(0, 5)
  const currentId = state.currentTrack?.id
  const likedIds = useMemo(() => {
    const s = new Set<string>()
    for (const t of state.queue) if (t.liked) s.add(t.id)
    return s
  }, [state.queue])

  return (
    <div className="flex-1 overflow-y-auto" style={{ background: 'var(--bg-base)' }}>
      <div className="pt-8 pb-16" style={{ paddingLeft: 48, paddingRight: 48 }}>
        {!query && <EmptyState />}

        {query && error && (
          <div
            className="mt-6 px-4 py-3 rounded-lg text-sm"
            style={{
              background: 'rgba(255, 62, 195, 0.07)',
              border: '1px solid rgba(255, 62, 195, 0.25)',
              color: 'var(--text-secondary)',
            }}
          >
            {error}
          </div>
        )}

        {query && !error && loading && tracks.length === 0 && (
          <ResultsSkeleton />
        )}

        {query && !error && !loading && tracks.length === 0 && (
          <p className="text-sm py-14 text-center" style={{ color: 'var(--text-muted)' }}>
            {t('page.noTracksMatched')} "{query}".
          </p>
        )}

        {query && tracks.length > 0 && (
          <>
            {/* Top result + Songs grid */}
            <div
              className="grid"
              style={{ gridTemplateColumns: 'minmax(320px, 1fr) 1.35fr', gap: 24 }}
            >
              <div>
                <SectionTitle>{t('page.topResult')}</SectionTitle>
                {topResult && (
                  <TopResultCard
                    track={topResult}
                    active={currentId === topResult.id}
                    liked={likedIds.has(topResult.id)}
                    onPlay={() => actions.setTrack(topResult)}
                    onToggleLike={() => {
                      const wasLiked = likedIds.has(topResult.id)
                      actions.toggleLikeTrack(topResult)
                      snackbar.show({ message: wasLiked ? t('snackbar.removedFromLiked') : t('snackbar.addedToLiked') })
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setTrackMenu({ x: e.clientX, y: e.clientY, track: topResult })
                    }}
                  />
                )}
              </div>

              <div>
                <SectionTitle>{t('page.songs')}</SectionTitle>
                <div className="flex flex-col" style={{ gap: 2 }}>
                  {songList.map(track => (
                    <SongRow
                      key={track.id}
                      track={track}
                      active={currentId === track.id}
                      liked={likedIds.has(track.id)}
                      onPlay={() => actions.setTrack(track)}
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
              </div>
            </div>

            {/* Playlists row */}
            {playlists.length > 0 && (
              <div className="mt-10">
                <SectionTitle>{t('page.playlists')}</SectionTitle>
                <div
                  className="flex gap-4 overflow-x-auto no-scrollbar"
                  style={{ paddingBottom: 4 }}
                >
                  {playlists.map(pl => <PlaylistCard key={pl.id} playlist={pl} />)}
                </div>
              </div>
            )}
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
        onPlay={actions.setTrack}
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

/* ────────── Sections ────────── */

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className="font-display"
      style={{
        fontSize: 20,
        fontWeight: 700,
        letterSpacing: '-0.01em',
        color: 'var(--text-primary)',
        marginBottom: 14,
      }}
    >
      {children}
    </h2>
  )
}

function EmptyState() {
  const { t } = useI18n()
  const moods = ['ambient', 'dnb', 'shoegaze', 'lo-fi', 'jungle', 'drone', 'witch house', 'underground rap']
  const rows = [
    { title: 'По настроению', desc: 'Быстрые поиски под вайб nO!R.', terms: moods.slice(0, 4) },
    { title: 'Темные полки', desc: 'Шумные, мутные и ночные направления.', terms: moods.slice(4) },
  ]

  return (
    <div className="pt-8">
      <div className="mb-8 max-w-[760px]">
        <p className="text-[10px] font-semibold uppercase mb-2" style={{ color: 'var(--accent-lime)', letterSpacing: '0.18em' }}>
          Поиск по SoundCloud
        </p>
        <h1 className="font-display" style={{ fontSize: 44, fontWeight: 700, lineHeight: 1, color: 'var(--text-primary)' }}>
          {t('page.searchSoundCloud')}
        </h1>
        <p className="mt-3 text-[14px]" style={{ color: 'var(--text-muted)', lineHeight: 1.55, maxWidth: 560 }}>
          {t('page.searchHelp')}
        </p>
      </div>

      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', maxWidth: 860 }}>
        {rows.map(row => (
          <div
            key={row.title}
            className="rounded-lg"
            style={{
              padding: 18,
              background: 'linear-gradient(180deg, rgba(255,255,255,0.042), rgba(255,255,255,0.018))',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <p className="font-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{row.title}</p>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--text-dim)' }}>{row.desc}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {row.terms.map(term => (
                <Link
                  key={term}
                  to={`/search?q=${encodeURIComponent(term)}`}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold"
                  style={{
                    background: 'rgba(195,255,62,0.055)',
                    color: 'var(--text-secondary)',
                    border: '1px solid rgba(195,255,62,0.13)',
                    textDecoration: 'none',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.borderColor = 'var(--accent-lime)'
                    e.currentTarget.style.color = 'var(--accent-lime)'
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = 'rgba(195,255,62,0.13)'
                    e.currentTarget.style.color = 'var(--text-secondary)'
                  }}
                >
                  {term}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div
        className="mt-5 rounded-lg flex items-center gap-4"
        style={{
          maxWidth: 860,
          padding: '15px 18px',
          background: 'rgba(255,255,255,0.018)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: 'var(--bg-elevated)', color: 'var(--accent-lime)' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Поиск работает из верхней строки</p>
          <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-muted)' }}>Введи артиста, трек, жанр или любую фразу и нажми Enter.</p>
        </div>
      </div>
    </div>
  )
}

/* ────────── Top result card ────────── */

function TopResultCard({
  track,
  active,
  liked,
  onPlay,
  onToggleLike,
  onContextMenu,
}: {
  track: Track
  active: boolean
  liked: boolean
  onPlay: () => void
  onToggleLike: () => void
  onContextMenu: (e: React.MouseEvent) => void
}) {
  const [hover, setHover] = useState(false)
  const { t } = useI18n()

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onDoubleClick={onPlay}
      onContextMenu={onContextMenu}
      className="relative cursor-pointer overflow-hidden"
      style={{
        background: 'var(--bg-surface)',
        border: `1px solid ${active ? 'rgba(195,255,62,0.28)' : 'var(--border-subtle)'}`,
        borderRadius: 10,
        padding: 20,
        height: 240,
        transition: 'background 180ms ease, border-color 180ms ease',
        ...(hover ? { background: 'var(--bg-elevated)' } : {}),
      }}
    >
      <div className="flex flex-col h-full justify-between">
        <div
          className="shrink-0 overflow-hidden"
          style={{
            width: 92,
            height: 92,
            borderRadius: 6,
            boxShadow: '0 6px 20px rgba(0,0,0,0.5)',
            background: 'var(--bg-elevated)',
          }}
        >
          {track.cover ? (
            <img src={track.cover} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full" style={{ background: 'var(--grad-iridescent)', opacity: 0.2, filter: 'blur(10px)' }} />
          )}
        </div>

        <div className="min-w-0">
          <p
            className="font-display truncate"
            style={{
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: active ? 'var(--accent-lime)' : 'var(--text-primary)',
              lineHeight: 1.1,
            }}
          >
            {track.title}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <p
              className="truncate text-[13px]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {track.artist}
            </p>
            <span style={{ color: 'var(--text-dim)' }}>·</span>
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded"
              style={{
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: 'var(--text-secondary)',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {t('page.track')}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span className="flex items-center gap-1">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
              <span className="tabular-nums">{formatPlays(track.plays)} {t('page.plays')}</span>
            </span>
            <span>·</span>
            <span className="tabular-nums">{formatDuration(track.duration)}</span>
          </div>
        </div>
      </div>

      {/* Floating actions: like + play */}
      <div
        className="absolute flex items-center gap-2"
        style={{ right: 20, bottom: 20 }}
      >
        <motion.button
          onClick={e => { e.stopPropagation(); onToggleLike() }}
          animate={{ opacity: hover || liked ? 1 : 0, y: hover || liked ? 0 : 8 }}
          transition={{ duration: 0.18 }}
          className="flex items-center justify-center rounded-full"
          style={{
            width: 36,
            height: 36,
            background: liked ? 'rgba(195,255,62,0.12)' : 'rgba(255,255,255,0.05)',
            border: `1px solid ${liked ? 'rgba(195,255,62,0.5)' : 'var(--border-dim)'}`,
            color: liked ? 'var(--accent-lime)' : 'var(--text-secondary)',
          }}
          whileHover={{ scale: 1.05, color: 'var(--accent-lime)', borderColor: 'var(--accent-lime)' }}
          whileTap={{ scale: 0.9 }}
          aria-label={liked ? t('menu.removeLiked') : t('menu.saveLiked')}
          title={liked ? t('menu.removeLiked') : t('menu.saveLiked')}
        >
          <HeartIcon filled={liked} />
        </motion.button>

        <motion.button
          onClick={e => { e.stopPropagation(); onPlay() }}
          animate={{ opacity: hover || active ? 1 : 0, y: hover || active ? 0 : 8 }}
          transition={{ duration: 0.18 }}
          className="flex items-center justify-center rounded-full"
          style={{
            width: 48,
            height: 48,
            background: 'var(--accent-lime)',
            color: '#08080A',
            boxShadow: '0 8px 24px rgba(195, 255, 62, 0.4)',
          }}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.96 }}
          aria-label={`${t('player.play')} ${track.title}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="6 4 20 12 6 20 6 4" />
          </svg>
        </motion.button>
      </div>
    </motion.div>
  )
}

/* ────────── Song row (Songs column) ────────── */

function SongRow({
  track,
  active,
  liked,
  onPlay,
  onToggleLike,
  onContextMenu,
}: {
  track: Track
  active: boolean
  liked: boolean
  onPlay: () => void
  onToggleLike: () => void
  onContextMenu: (e: React.MouseEvent) => void
}) {
  const [hover, setHover] = useState(false)

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onDoubleClick={onPlay}
      onContextMenu={onContextMenu}
      className="grid items-center cursor-pointer rounded-md"
      style={{
        gridTemplateColumns: '40px 1fr 22px 72px 44px',
        gap: 10,
        padding: '6px 8px',
        background: active ? 'rgba(195,255,62,0.06)' : hover ? 'rgba(255,255,255,0.035)' : 'transparent',
        transition: 'background 120ms ease',
      }}
    >
      {/* Cover with hover play overlay */}
      <div className="relative w-10 h-10 shrink-0 overflow-hidden" style={{ borderRadius: 4, background: 'var(--bg-elevated)' }}>
        {track.cover && (
          <img src={track.cover} alt="" className="w-full h-full object-cover" loading="lazy" />
        )}
        {(hover || active) && (
          <button
            onClick={e => { e.stopPropagation(); onPlay() }}
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.55)' }}
            aria-label={`Play ${track.title}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ color: 'var(--accent-lime)' }}>
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </button>
        )}
      </div>

      {/* Title + artist */}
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
        <p
          className="truncate"
          style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}
        >
          {track.artist}
        </p>
      </div>

      {/* Like toggle — visible when hovered or already liked */}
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

      {/* Plays (subtle) */}
      <div
        className="flex items-center justify-end gap-1 text-[10.5px] tabular-nums"
        style={{ color: 'var(--text-dim)' }}
      >
        <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="6 4 20 12 6 20 6 4" />
        </svg>
        <span>{formatPlays(track.plays)}</span>
      </div>

      {/* Duration (always visible) */}
      <span className="text-[11px] tabular-nums text-right" style={{ color: 'var(--text-muted)' }}>
        {formatDuration(track.duration)}
      </span>
    </motion.div>
  )
}

/* ────────── Playlist card ────────── */

function PlaylistCard({ playlist }: { playlist: SoundCloudPlaylistLite }) {
  const [hover, setHover] = useState(false)

  return (
    <Link
      to={`/sc/playlist/${playlist.id}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="shrink-0 no-underline block"
      style={{
        width: 168,
        padding: 12,
        borderRadius: 8,
        background: hover ? 'var(--bg-elevated)' : 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        transition: 'background 180ms ease, transform 180ms ease',
        textDecoration: 'none',
        transform: hover ? 'translateY(-2px)' : 'translateY(0)',
      }}
    >
      <div
        className="w-full overflow-hidden mb-3"
        style={{
          aspectRatio: '1 / 1',
          borderRadius: 6,
          boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          background: 'var(--bg-elevated)',
        }}
      >
        {playlist.cover ? (
          <img src={playlist.cover} alt="" className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="w-full h-full" style={{ background: 'var(--grad-iridescent)', opacity: 0.25, filter: 'blur(12px)' }} />
        )}
      </div>
      <p
        className="truncate font-display"
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--text-primary)',
          letterSpacing: '-0.005em',
        }}
      >
        {playlist.title}
      </p>
      <p
        className="truncate"
        style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}
      >
        {playlist.trackCount} tracks · {playlist.user}
      </p>
    </Link>
  )
}

/* ────────── Skeleton ────────── */

function ResultsSkeleton() {
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(320px, 1fr) 1.35fr', gap: 24 }}>
      <div>
        <div className="h-5 w-28 mb-4 rounded" style={{ background: 'var(--bg-elevated)' }} />
        <motion.div
          className="rounded-lg"
          style={{ height: 240, background: 'var(--bg-elevated)' }}
          animate={{ opacity: [0.4, 0.7, 0.4] }}
          transition={{ repeat: Infinity, duration: 1.1 }}
        />
      </div>
      <div>
        <div className="h-5 w-20 mb-4 rounded" style={{ background: 'var(--bg-elevated)' }} />
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <motion.div
              key={i}
              className="rounded-md"
              style={{ height: 52, background: 'var(--bg-elevated)' }}
              animate={{ opacity: [0.35, 0.6, 0.35] }}
              transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.08 }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
