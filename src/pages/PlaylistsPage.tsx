import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { usePlayer } from '../store/playerStore'
import { PlaylistEditorModal } from '../components/playlists/PlaylistEditorModal'
import { useI18n } from '../i18n'

export function PlaylistsPage() {
  const navigate = useNavigate()
  const { state, actions } = usePlayer()
  const { t, trackCount } = useI18n()
  const [editorOpen, setEditorOpen] = useState(false)
  const [query, setQuery] = useState('')
  const playlists = state.playlists
  const normalizedQuery = query.trim().toLowerCase()
  const filteredPlaylists = useMemo(() => {
    if (!normalizedQuery) return playlists
    return playlists.filter(pl => {
      const ownText = `${pl.name} ${pl.description}`.toLowerCase()
      if (ownText.includes(normalizedQuery)) return true
      return pl.trackIds.some(id => {
        const track = state.queue.find(t => t.id === id)
        if (!track) return false
        return `${track.title} ${track.artist} ${track.album}`.toLowerCase().includes(normalizedQuery)
      })
    })
  }, [normalizedQuery, playlists, state.queue])

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar px-8 py-7">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <div className="flex items-end justify-between gap-5 mb-6">
          <div>
            <p className="text-[10px] font-semibold mb-1" style={{ color: 'var(--accent-lime)', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
              {t('page.library')}
            </p>
            <h1 className="font-display" style={{ fontSize: 42, lineHeight: 1, fontWeight: 700, color: 'var(--text-primary)' }}>
              {t('page.playlists')}
            </h1>
            <p className="mt-2 text-[13px]" style={{ color: 'var(--text-muted)' }}>
              {playlists.length} плейлистов
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-2 rounded-md"
              style={{
                width: 310,
                height: 34,
                padding: '0 12px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-dim)',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Поиск по плейлистам..."
                className="min-w-0 flex-1 bg-transparent outline-none"
                style={{ color: 'var(--text-primary)', fontSize: 13 }}
              />
            </div>
            <button
              onClick={() => setEditorOpen(true)}
              className="inline-flex items-center gap-2 rounded-md px-3 text-[11px] font-semibold"
              style={{
                height: 34,
                background: 'rgba(195,255,62,0.1)',
                color: 'var(--accent-lime)',
                border: '1px solid rgba(195,255,62,0.24)',
                letterSpacing: '0.01em',
              }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {t('page.newPlaylist')}
            </button>
          </div>
        </div>

        {playlists.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center"
            style={{
              minHeight: 320,
              color: 'var(--text-muted)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
              background: 'var(--bg-surface)',
            }}
          >
            <div className="flex items-center justify-center rounded-full mb-4" style={{ width: 52, height: 52, background: 'var(--bg-elevated)', color: 'var(--accent-lime)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
            </div>
            <p className="font-display" style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>{t('page.noPlaylists')}</p>
            <p className="mt-2 text-sm" style={{ maxWidth: 320, lineHeight: 1.55 }}>{t('page.noPlaylistsDesc')}</p>
          </div>
        ) : filteredPlaylists.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center"
            style={{
              minHeight: 300,
              color: 'var(--text-muted)',
              borderTop: '1px solid var(--border-subtle)',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          >
            <p className="font-display" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>Ничего не найдено</p>
            <p className="mt-2 text-sm" style={{ maxWidth: 340, lineHeight: 1.55 }}>Попробуй название плейлиста, артиста или трека внутри него.</p>
          </div>
        ) : (
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))' }}>
            {filteredPlaylists.map((pl, i) => (
              <motion.div
                key={pl.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.035, 0.18) }}
              >
                <Link
                  to={`/playlist/${pl.id}`}
                  className="group relative flex items-center gap-4 overflow-hidden rounded-lg p-3.5 transition-all duration-200"
                  style={{
                    minHeight: 92,
                    background: 'linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.014))',
                    border: '1px solid var(--border-subtle)',
                    textDecoration: 'none',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.borderColor = 'rgba(195,255,62,0.20)'
                    e.currentTarget.style.background = 'linear-gradient(180deg, rgba(195,255,62,0.045), rgba(255,255,255,0.018))'
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = 'var(--border-subtle)'
                    e.currentTarget.style.background = 'linear-gradient(180deg, rgba(255,255,255,0.034), rgba(255,255,255,0.014))'
                  }}
                >
                  <div
                    className="w-[68px] h-[68px] rounded-md overflow-hidden shrink-0 relative"
                    style={{
                      background: 'var(--bg-overlay)',
                      boxShadow: '0 10px 24px rgba(0,0,0,0.35)',
                    }}
                  >
                    {pl.cover ? (
                      <img src={pl.cover} alt={pl.name} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--text-dim)" strokeWidth="1.5">
                          <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate" style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 5 }}>{pl.name}</p>
                    <p className="truncate" style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>{pl.description || t('page.noDescription')}</p>
                    <div className="flex items-center gap-2">
                      <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>{trackCount(pl.trackIds.length)}</span>
                      {pl.coverMode === 'custom' && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ color: 'var(--accent-lime)', background: 'rgba(195,255,62,0.08)', border: '1px solid rgba(195,255,62,0.18)' }}>
                          {t('page.customCover')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-full opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                    style={{ background: 'var(--accent-lime)', color: '#000' }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>

      <PlaylistEditorModal
        open={editorOpen}
        mode="create"
        onClose={() => setEditorOpen(false)}
        onSubmit={value => {
          const id = actions.createPlaylist(value)
          navigate(`/playlist/${id}`)
        }}
      />
    </div>
  )
}
