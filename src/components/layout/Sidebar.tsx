import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import { usePlayer } from '../../store/playerStore'
import { useI18n } from '../../i18n'

/* ─── Icons — uniform 16, stroke 1.8 ─────────────────────────────── */
const I = {
  Home: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  ),
  Search: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  ),
  Library: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
    </svg>
  ),
  Liked: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  ),
  Queue: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="7" x2="16" y2="7" />
      <line x1="4" y1="12" x2="13" y2="12" />
      <line x1="4" y1="17" x2="10" y2="17" />
      <polygon points="17 10 22 13 17 16 17 10" fill="currentColor" stroke="none" />
    </svg>
  ),
  History: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="1 4 1 10 7 10"/>
      <path d="M3.51 15a9 9 0 1 0 .49-4.95"/>
    </svg>
  ),
  Settings: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  ),
  Import: (
    <svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  ),
}

/* ─── Semantic clusters ──────────────────────────────────────────── */
const BROWSE = [
  { path: '/',         labelKey: 'nav.home',   icon: I.Home    },
  { path: '/queue',    labelKey: 'nav.queue',  icon: I.Queue   },
  { path: '/liked',    labelKey: 'nav.liked',  icon: I.Liked   },
]

/* ─── Reusable nav row ───────────────────────────────────────────── */
function NavRow({ to, end, icon, label }: { to: string; end?: boolean; icon: React.ReactNode; label: string }) {
  return (
    <NavLink to={to} end={end} className="sidebar-link">
      {({ isActive }) => (
        <motion.div
          className="sidebar-row relative flex items-center rounded-md cursor-pointer select-none"
          style={{
            height: 42,
            padding: '0 14px',
            gap: 13,
            color:      isActive ? 'var(--text-primary)'    : 'var(--text-muted)',
            background: 'transparent',
            fontSize: 14,
            fontWeight: isActive ? 600 : 500,
          }}
          whileHover={!isActive ? { color: 'var(--text-secondary)' } : undefined}
          whileTap={{ scale: 0.995 }}
          transition={{ duration: 0.12 }}
        >
          {isActive && (
            <motion.div
              layoutId="sidebar-indicator"
              className="absolute"
              style={{
                left: -12,
                top: '50%',
                width: 3,
                height: 18,
                marginTop: -9,
                borderRadius: '0 2px 2px 0',
                background: 'var(--accent-purple)',
              }}
              transition={{ type: 'spring', stiffness: 520, damping: 40 }}
            />
          )}
          <span
            className="shrink-0 flex items-center justify-center"
            style={{ width: 19, height: 19, opacity: isActive ? 1 : 0.56 }}
          >
            {icon}
          </span>
          <span className="truncate">{label}</span>
        </motion.div>
      )}
    </NavLink>
  )
}

/* ─── Section caption ────────────────────────────────────────────── */
function Caption({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div
      className="flex items-center justify-between"
      style={{ padding: '0 16px', marginBottom: 10 }}
    >
      <span
        style={{
          fontSize: 9.5,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.18em',
          color: 'var(--text-dim)',
        }}
      >
        {children}
      </span>
      {right}
    </div>
  )
}

/* ─── Sidebar ────────────────────────────────────────────────────── */
export function Sidebar() {
  const { state } = usePlayer()
  const { t, trackCount } = useI18n()
  const playlists = state.playlists

  return (
    <motion.aside
      initial={{ x: -12, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="flex flex-col w-[240px] shrink-0 h-full"
      style={{
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border-subtle)',
      }}
    >
      {/* ── Logo (vinyl mark + wordmark) ─────────── */}
      <div
        className="flex items-center gap-3 px-6 h-14 shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="10" stroke="rgba(245,247,251,0.55)" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="5"  stroke="rgba(245,247,251,0.28)" strokeWidth="1" />
          <circle cx="12" cy="12" r="1.6" fill="var(--accent-purple)" />
        </svg>
        <span
          className="select-none"
          style={{
            fontSize: 14,
            fontWeight: 800,
            letterSpacing: '0.22em',
            color: 'var(--text-primary)',
          }}
        >
          nO<span style={{ color: 'var(--accent-lime)' }}>!</span>R
        </span>
      </div>

      {/* ── Browse cluster ───────────────────────── */}
      <div style={{ marginTop: 16 }}>
        <Caption>{t('nav.browse')}</Caption>
        <nav className="flex flex-col px-3" style={{ gap: 3 }}>
          {BROWSE.map(item => (
            <NavRow key={item.path} to={item.path} end={item.path === '/'} icon={item.icon} label={t(item.labelKey)} />
          ))}
        </nav>
      </div>

      {/* ── Playlists ────────────────────────────── */}
      <div className="flex-1 min-h-0 flex flex-col" style={{ marginTop: 24 }}>
        <NavLink to="/playlists" className="sidebar-link">
          {({ isActive }) => (
            <Caption
              right={
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    color: isActive ? 'var(--text-secondary)' : 'var(--text-dim)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {playlists.length}
                </span>
              }
            >
              <span
                className="cursor-pointer transition-colors duration-150"
                style={{ color: isActive ? 'var(--text-secondary)' : 'var(--text-dim)' }}
              >
                {t('nav.yourPlaylists')}
              </span>
            </Caption>
          )}
        </NavLink>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3" style={{ paddingBottom: 10 }}>
          <div className="flex flex-col" style={{ gap: 4 }}>
            {playlists.map(pl => (
              <NavLink key={pl.id} to={`/playlist/${pl.id}`} className="sidebar-link">
                {({ isActive }) => (
                  <motion.div
                    className="sidebar-row relative flex items-center rounded-md cursor-pointer"
                    style={{
                      padding: '8px 9px',
                      gap: 12,
                      background: 'transparent',
                    }}
                    whileHover={!isActive ? { x: 1 } : undefined}
                    whileTap={{ scale: 0.995 }}
                    transition={{ duration: 0.12 }}
                  >
                    {isActive && (
                      <div
                        className="absolute"
                        style={{
                          left: -12,
                          top: '50%',
                          width: 3,
                          height: 18,
                          marginTop: -9,
                          borderRadius: '0 2px 2px 0',
                          background: 'var(--accent-purple)',
                        }}
                      />
                    )}
                    <img
                      src={pl.cover}
                      alt={pl.name}
                      className="shrink-0 object-cover"
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 6,
                        boxShadow: '0 1px 4px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04)',
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <p
                        className="truncate"
                        style={{
                          fontSize: 13.5,
                          fontWeight: isActive ? 600 : 500,
                          color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                          lineHeight: 1.2,
                        }}
                      >
                        {pl.name}
                      </p>
                      <p
                        style={{
                          fontSize: 11,
                          color: 'var(--text-dim)',
                          marginTop: 2,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {trackCount(pl.trackIds.length)}
                      </p>
                    </div>
                  </motion.div>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      </div>

      {/* ── Footer strip ─────────────────────────── */}
      <div
        className="shrink-0 flex flex-col"
        style={{
          background: 'var(--bg-base)',
          borderTop: '1px solid var(--border-subtle)',
          padding: '10px 12px',
          gap: 3,
        }}
      >
        {[ 
          { to: '/import',   icon: I.Import,   label: t('nav.import') },
          { to: '/settings', icon: I.Settings, label: t('nav.settings') },
        ].map(item => (
          <NavLink key={item.to} to={item.to} className="sidebar-link">
            {({ isActive }) => (
              <motion.div
                className="sidebar-row flex items-center rounded-md cursor-pointer"
                style={{
                  height: 36,
                  padding: '0 12px',
                  gap: 12,
                  fontSize: 13,
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? 'var(--text-primary)' : 'var(--text-dim)',
                  background: 'transparent',
                }}
                whileHover={!isActive ? { color: 'var(--text-secondary)' } : undefined}
                whileTap={{ scale: 0.995 }}
                transition={{ duration: 0.12 }}
              >
                <span
                  className="shrink-0 flex items-center justify-center"
                  style={{ width: 17, height: 17, opacity: isActive ? 1 : 0.62 }}
                >
                  {item.icon}
                </span>
                {item.label}
              </motion.div>
            )}
          </NavLink>
        ))}
      </div>
    </motion.aside>
  )
}
