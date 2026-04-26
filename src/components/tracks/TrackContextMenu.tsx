import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Playlist, Track } from '../../types'
import { PlaylistEditorModal } from '../playlists/PlaylistEditorModal'
import { useI18n } from '../../i18n'
import { useSnackbar } from '../feedback/Snackbar'

export type TrackContextMenuState = {
  x: number
  y: number
  track: Track
  currentPlaylistId?: string
}

type TrackContextMenuProps = {
  menu: TrackContextMenuState | null
  playlists: Playlist[]
  liked: boolean
  queueIndex: number
  currentTrackId?: string
  onClose: () => void
  onPlay: (track: Track) => void
  onPlayNext: (track: Track) => void
  onAddToQueue: (track: Track) => void
  onRemoveFromQueue: (index: number) => void
  onToggleLike: (track: Track) => void
  onAddToPlaylist: (playlistId: string, track: Track) => void
  onCreatePlaylist: (value: { name: string; description: string; cover: string; coverMode: 'auto' | 'custom' }) => string
  onRemoveFromPlaylist?: (playlistId: string, trackId: string) => void
}

function MenuIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center justify-center shrink-0" style={{ width: 18, color: 'var(--text-muted)' }}>
      {children}
    </span>
  )
}

export function TrackContextMenu({
  menu,
  playlists,
  liked,
  queueIndex,
  currentTrackId,
  onClose,
  onPlay,
  onPlayNext,
  onAddToQueue,
  onRemoveFromQueue,
  onToggleLike,
  onAddToPlaylist,
  onCreatePlaylist,
  onRemoveFromPlaylist,
}: TrackContextMenuProps) {
  const [editorOpen, setEditorOpen] = useState(false)
  const { t } = useI18n()
  const snackbar = useSnackbar()

  useEffect(() => {
    if (!menu) return
    if (editorOpen) return
    const close = () => onClose()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('click', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', key)
    }
  }, [editorOpen, menu, onClose])

  const availablePlaylists = useMemo(() => {
    if (!menu) return playlists
    return playlists.filter(p => p.id !== menu.currentPlaylistId)
  }, [menu, playlists])

  if (!menu) return null

  const isInQueue = queueIndex >= 0
  const isCurrentTrack = currentTrackId === menu.track.id
  const left = Math.min(menu.x, window.innerWidth - 360)
  const top = Math.min(menu.y, window.innerHeight - 420)

  const itemStyle: CSSProperties = {
    width: '100%',
    height: 34,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '0 10px',
    color: 'var(--text-secondary)',
    background: 'transparent',
    fontSize: 12.5,
    fontWeight: 600,
    textAlign: 'left',
    borderRadius: 6,
    transition: 'background 120ms ease, color 120ms ease',
  }

  const itemHover = (e: React.MouseEvent<HTMLButtonElement>, active: boolean) => {
    e.currentTarget.style.background = active ? 'rgba(195,255,62,0.09)' : 'transparent'
    e.currentTarget.style.color = active ? 'var(--accent-lime)' : 'var(--text-secondary)'
  }

  return (
    <>
      <AnimatePresence>
        <motion.div
          key={`${menu.track.id}-${menu.x}-${menu.y}`}
          initial={{ opacity: 0, scale: 0.98, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: -4 }}
          transition={{ duration: 0.1 }}
          className="fixed overflow-hidden"
          style={{
            left,
            top,
            width: 336,
            zIndex: editorOpen ? 70 : 90,
            background: 'rgba(13,13,16,0.96)',
            border: '1px solid rgba(255,255,255,0.09)',
            borderRadius: 10,
            boxShadow: '0 28px 80px rgba(0,0,0,0.72), 0 0 0 1px rgba(195,255,62,0.05)',
            backdropFilter: 'blur(18px)',
          }}
          onClick={e => e.stopPropagation()}
          onContextMenu={e => e.preventDefault()}
        >
          <div className="flex items-center gap-2 p-2" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="w-9 h-9 rounded overflow-hidden shrink-0" style={{ background: 'var(--bg-elevated)' }}>
              {menu.track.cover && <img src={menu.track.cover} alt="" className="w-full h-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>{menu.track.title}</p>
              <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>{menu.track.artist}</p>
            </div>
            {isInQueue && (
              <span
                className="shrink-0 text-[9.5px] font-semibold"
                style={{
                  color: 'var(--accent-lime)',
                  border: '1px solid rgba(195,255,62,0.24)',
                  borderRadius: 999,
                  padding: '3px 7px',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                #{queueIndex + 1}
              </span>
            )}
          </div>

          <div className="p-1.5">
            <button
              style={itemStyle}
              onMouseEnter={e => itemHover(e, true)}
              onMouseLeave={e => itemHover(e, false)}
              onClick={() => {
                onPlay(menu.track)
                onClose()
              }}
            >
              <MenuIcon>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4" /></svg>
              </MenuIcon>
              {t('menu.play')}
            </button>

            <button
              style={itemStyle}
              onMouseEnter={e => itemHover(e, true)}
              onMouseLeave={e => itemHover(e, false)}
              onClick={() => {
                onPlayNext(menu.track)
                snackbar.show({ message: isInQueue && !isCurrentTrack ? t('snackbar.movedToNext') : t('snackbar.addedToQueue') })
                onClose()
              }}
            >
              <MenuIcon>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="5 4 15 12 5 20 5 4" fill="currentColor" stroke="none" />
                  <line x1="18" y1="5" x2="18" y2="19" />
                </svg>
              </MenuIcon>
              {isInQueue && !isCurrentTrack ? t('menu.moveToNext') : t('menu.playNext')}
            </button>

            {!isInQueue ? (
              <button
                style={itemStyle}
                onMouseEnter={e => itemHover(e, true)}
                onMouseLeave={e => itemHover(e, false)}
                onClick={() => {
                  onAddToQueue(menu.track)
                  snackbar.show({ message: t('snackbar.addedToQueue') })
                  onClose()
                }}
              >
                <MenuIcon>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="4" y1="7" x2="14" y2="7" />
                    <line x1="4" y1="12" x2="14" y2="12" />
                    <line x1="4" y1="17" x2="10" y2="17" />
                    <line x1="18" y1="10" x2="18" y2="20" />
                    <line x1="13" y1="15" x2="23" y2="15" />
                  </svg>
                </MenuIcon>
                {t('menu.addToQueue')}
              </button>
            ) : !isCurrentTrack ? (
              <button
                style={itemStyle}
                onMouseEnter={e => itemHover(e, true)}
                onMouseLeave={e => itemHover(e, false)}
                onClick={() => {
                  onRemoveFromQueue(queueIndex)
                  snackbar.show({ message: t('snackbar.removedFromQueue') })
                  onClose()
                }}
              >
                <MenuIcon>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </MenuIcon>
                {t('menu.removeFromQueue')}
              </button>
            ) : (
              <div
                className="flex items-center gap-2 px-2.5"
                style={{ height: 30, color: 'var(--text-dim)', fontSize: 11.5, fontWeight: 600 }}
              >
                <MenuIcon>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4" /></svg>
                </MenuIcon>
                {t('menu.playingNow')}
              </div>
            )}

            <button
              style={itemStyle}
              onMouseEnter={e => itemHover(e, true)}
              onMouseLeave={e => itemHover(e, false)}
              onClick={() => {
                onToggleLike(menu.track)
                snackbar.show({ message: liked ? t('snackbar.removedFromLiked') : t('snackbar.addedToLiked') })
                onClose()
              }}
            >
              <MenuIcon>
                <svg width="14" height="14" viewBox="0 0 24 24" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </MenuIcon>
              {liked ? t('menu.removeLiked') : t('menu.saveLiked')}
            </button>

            {menu.currentPlaylistId && onRemoveFromPlaylist && (
              <button
                style={itemStyle}
                onMouseEnter={e => itemHover(e, true)}
                onMouseLeave={e => itemHover(e, false)}
                onClick={() => {
                  onRemoveFromPlaylist(menu.currentPlaylistId!, menu.track.id)
                  snackbar.show({ message: t('snackbar.removedFromPlaylist') })
                  onClose()
                }}
              >
                <MenuIcon>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </MenuIcon>
                {t('menu.removeFromPlaylist')}
              </button>
            )}
          </div>

          <div className="p-1.5" style={{ borderTop: '1px solid var(--border-subtle)' }}>
            <p className="px-2 py-1.5 text-[10px] font-semibold" style={{ color: 'var(--text-dim)', letterSpacing: '0.16em', textTransform: 'uppercase' }}>
              {t('menu.addToPlaylist')}
            </p>
            <button
              style={itemStyle}
              onMouseEnter={e => itemHover(e, true)}
              onMouseLeave={e => itemHover(e, false)}
              onClick={() => setEditorOpen(true)}
            >
              <MenuIcon>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </MenuIcon>
              {t('menu.createPlaylist')}
            </button>

            <div style={{ maxHeight: 180, overflowY: 'auto' }}>
              {availablePlaylists.length === 0 ? (
                <p className="px-2 py-2 text-[12px]" style={{ color: 'var(--text-dim)' }}>
                  {t('menu.noOtherPlaylists')}
                </p>
              ) : (
                availablePlaylists.map(playlist => (
                  <button
                    key={playlist.id}
                    style={itemStyle}
                    onMouseEnter={e => itemHover(e, true)}
                    onMouseLeave={e => itemHover(e, false)}
                    onClick={() => {
                      onAddToPlaylist(playlist.id, menu.track)
                      snackbar.show({ message: t('snackbar.addedToPlaylist') })
                      onClose()
                    }}
                  >
                    <MenuIcon>
                      <span className="block rounded-sm overflow-hidden" style={{ width: 14, height: 14, background: 'var(--bg-elevated)' }}>
                        {playlist.cover && <img src={playlist.cover} alt="" className="w-full h-full object-cover" />}
                      </span>
                    </MenuIcon>
                    <span className="truncate">{playlist.name}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      <PlaylistEditorModal
        open={editorOpen}
        mode="create"
        autoCover={menu.track.cover}
        onClose={() => setEditorOpen(false)}
        onSubmit={value => {
          const playlistId = onCreatePlaylist(value)
          onAddToPlaylist(playlistId, menu.track)
          snackbar.show({ message: t('snackbar.playlistCreated') })
          setEditorOpen(false)
          onClose()
        }}
      />
    </>
  )
}
