import { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import type { Track } from '../../types'
import { usePlayer } from '../../store/playerStore'
import { formatDuration } from '../../utils/format'

export function TopBar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { actions } = usePlayer()

  const onSearchPage = location.pathname === '/search'

  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<Track[]>([])
  const [loading, setLoading] = useState(false)

  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const reqRef = useRef(0)

  // Sync input value with URL when on /search (deep-link support)
  useEffect(() => {
    if (onSearchPage) {
      const q = new URLSearchParams(location.search).get('q') || ''
      setQuery(prev => (prev === q ? prev : q))
    } else {
      setQuery('')
      setOpen(false)
      setResults([])
    }
  }, [location.pathname, location.search, onSearchPage])

  // Debounced SoundCloud lookup — only for the dropdown (off-search page)
  useEffect(() => {
    if (onSearchPage) return // full page handles results
    const q = query.trim()
    if (!q) {
      setResults([])
      setLoading(false)
      return
    }
    if (!window.electron?.soundcloud?.search) return

    setLoading(true)
    const myReq = ++reqRef.current
    const t = setTimeout(async () => {
      try {
        const res = await window.electron!.soundcloud!.search(q, 5)
        if (myReq !== reqRef.current) return
        if (res.ok && res.tracks) setResults(res.tracks.slice(0, 5))
        else setResults([])
      } catch {
        if (myReq === reqRef.current) setResults([])
      } finally {
        if (myReq === reqRef.current) setLoading(false)
      }
    }, 220)

    return () => clearTimeout(t)
  }, [query, onSearchPage])

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const handleChange = (v: string) => {
    setQuery(v)
    if (onSearchPage) {
      const target = v.trim() ? `/search?q=${encodeURIComponent(v.trim())}` : '/search'
      navigate(target, { replace: true })
    } else {
      setOpen(true)
    }
  }

  const submit = () => {
    const q = query.trim()
    if (!q) return
    navigate(`/search?q=${encodeURIComponent(q)}`)
    setOpen(false)
    inputRef.current?.blur()
  }

  const dropdownVisible = !onSearchPage && open && focused && query.trim().length > 0

  return (
    <header
      className="relative flex items-center gap-3 px-4 h-12 shrink-0"
      style={{
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-subtle)',
        WebkitAppRegion: 'drag',
        zIndex: 40,
      } as React.CSSProperties}
    >
      {/* ── Back / Forward ─────────────────── */}
      <div
        className="flex items-center gap-1 shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          onClick={() => navigate(-1)}
          className="w-7 h-7 flex items-center justify-center rounded-full transition-colors duration-150"
          style={{ color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.07)' }}
          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.12)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.07)')}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <button
          onClick={() => navigate(1)}
          className="w-7 h-7 flex items-center justify-center rounded-full transition-colors duration-150"
          style={{ color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.07)' }}
          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.12)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.07)')}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </button>
      </div>

      {/* ── Center — Search ── */}
      <div className="flex-1 flex items-center justify-center">
        <div
          ref={wrapperRef}
          className="relative"
          style={{ width: '100%', maxWidth: 460, WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <motion.div
            animate={{
              background: focused ? 'rgba(195,255,62,0.055)' : 'rgba(255,255,255,0.05)',
              borderColor: focused ? 'rgba(195,255,62,0.4)' : 'rgba(255,255,255,0.08)',
            }}
            transition={{ duration: 0.15 }}
            className="flex items-center rounded-full overflow-hidden"
            style={{
              height: 34,
              border: '1px solid',
              paddingLeft: 14,
              paddingRight: 10,
            }}
          >
            <svg
              width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
              className="shrink-0"
              style={{ color: focused ? 'var(--accent-lime)' : 'var(--text-dim)' }}
            >
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search SoundCloud…"
              value={query}
              onChange={e => handleChange(e.target.value)}
              onFocus={() => {
                setFocused(true)
                if (!onSearchPage && query.trim()) setOpen(true)
              }}
              onBlur={() => setFocused(false)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  submit()
                } else if (e.key === 'Escape') {
                  handleChange('')
                  setOpen(false)
                  ;(e.target as HTMLInputElement).blur()
                }
              }}
              className="flex-1 bg-transparent outline-none ml-2.5"
              style={{
                fontSize: 12.5,
                color: 'var(--text-primary)',
                height: '100%',
                letterSpacing: '-0.005em',
              }}
            />
            {query && (
              <button
                onClick={() => handleChange('')}
                className="shrink-0 flex items-center justify-center rounded-full"
                style={{ width: 20, height: 20, color: 'var(--text-secondary)' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--text-primary)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-secondary)')}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            )}
          </motion.div>

          {/* ── Dropdown ─────────────────────── */}
          <AnimatePresence>
            {dropdownVisible && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
                className="absolute left-0 right-0 overflow-hidden"
                style={{
                  top: 40,
                  background: 'var(--bg-overlay)',
                  border: '1px solid var(--border-dim)',
                  borderRadius: 10,
                  boxShadow: '0 16px 48px rgba(0,0,0,0.55)',
                  WebkitAppRegion: 'no-drag',
                } as React.CSSProperties}
              >
                {loading && results.length === 0 && (
                  <div className="p-3 flex items-center gap-2">
                    <motion.span
                      className="block rounded-full"
                      style={{ width: 6, height: 6, background: 'var(--accent-lime)' }}
                      animate={{ opacity: [0.35, 1, 0.35] }}
                      transition={{ repeat: Infinity, duration: 1 }}
                    />
                    <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Searching…</span>
                  </div>
                )}

                {!loading && results.length === 0 && (
                  <div className="p-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    No matches on SoundCloud
                  </div>
                )}

                {results.map(track => (
                  <button
                    key={track.id}
                    onMouseDown={e => {
                      e.preventDefault()
                      actions.setTrack(track)
                      setOpen(false)
                    }}
                    className="flex items-center gap-2.5 w-full text-left px-2.5 py-2 transition-colors duration-100"
                    style={{ background: 'transparent' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(195,255,62,0.06)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <img
                      src={track.cover}
                      alt=""
                      className="w-9 h-9 object-cover shrink-0"
                      style={{ borderRadius: 4 }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate" style={{ fontSize: 12.5, color: 'var(--text-primary)', fontWeight: 500 }}>
                        {track.title}
                      </p>
                      <p className="truncate" style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 1 }}>
                        {track.artist}
                      </p>
                    </div>
                    <span className="text-[10px] tabular-nums shrink-0" style={{ color: 'var(--text-dim)' }}>
                      {formatDuration(track.duration)}
                    </span>
                  </button>
                ))}

                {results.length > 0 && (
                  <button
                    onMouseDown={e => {
                      e.preventDefault()
                      submit()
                    }}
                    className="flex items-center justify-between w-full text-left px-3 py-2.5"
                    style={{
                      borderTop: '1px solid var(--border-subtle)',
                      background: 'transparent',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.035)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      Show all results for <span style={{ color: 'var(--accent-lime)' }}>"{query}"</span>
                    </span>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ color: 'var(--text-muted)' }}>
                      <polyline points="9 18 15 12 9 6"/>
                    </svg>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Right — Window controls ── */}
      <div
        className="flex items-center gap-0.5 shrink-0"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          onClick={() => window.electron?.minimize?.()}
          className="w-8 h-8 flex items-center justify-center transition-colors duration-100 rounded"
          style={{ color: 'var(--text-dim)' }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = 'var(--text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-dim)' }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
        <button
          onClick={() => window.electron?.maximize?.()}
          className="w-8 h-8 flex items-center justify-center transition-colors duration-100 rounded"
          style={{ color: 'var(--text-dim)' }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = 'var(--text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-dim)' }}
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
          </svg>
        </button>
        <button
          onClick={() => window.electron?.close?.()}
          className="w-8 h-8 flex items-center justify-center transition-colors duration-100 rounded"
          style={{ color: 'var(--text-dim)' }}
          onMouseEnter={e => { e.currentTarget.style.background = '#e81123'; e.currentTarget.style.color = '#fff' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-dim)' }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    </header>
  )
}
