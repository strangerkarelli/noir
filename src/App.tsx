import { lazy, Suspense, useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Sidebar } from './components/layout/Sidebar'
import { TopBar } from './components/layout/TopBar'
import { BottomPlayer } from './components/player/BottomPlayer'
import { NowPlayingView } from './components/player/NowPlayingView'
import { usePlayer, usePlayerStore, PlayerContext } from './store/playerStore'
import { I18nProvider } from './i18n'
import { SnackbarProvider } from './components/feedback/Snackbar'

const lazyPage = <T extends Record<string, ComponentType>>(
  loader: () => Promise<T>,
  exportName: keyof T
) => lazy(async () => {
  const mod = await loader()
  return { default: mod[exportName] }
})

const HomePage = lazyPage(() => import('./pages/HomePage'), 'HomePage')
const PlaylistsPage = lazyPage(() => import('./pages/PlaylistsPage'), 'PlaylistsPage')
const PlaylistDetailPage = lazyPage(() => import('./pages/PlaylistDetailPage'), 'PlaylistDetailPage')
const LikedPage = lazyPage(() => import('./pages/LikedPage'), 'LikedPage')
const SettingsPage = lazyPage(() => import('./pages/SettingsPage'), 'SettingsPage')
const ImportPage = lazyPage(() => import('./pages/ImportPage'), 'ImportPage')
const SearchPage = lazyPage(() => import('./pages/SearchPage'), 'SearchPage')
const ScPlaylistPage = lazyPage(() => import('./pages/ScPlaylistPage'), 'ScPlaylistPage')
const QueuePage = lazyPage(() => import('./pages/QueuePage'), 'QueuePage')

function AppShell() {
  const location = useLocation()
  const { actions, state } = usePlayer()
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false)

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null
      if (!el) return false
      return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable
    }

    const handler = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return

      if (e.code === 'Space' && state.currentTrack && !e.repeat) {
        e.preventDefault()
        actions.togglePlay()
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [actions, state.currentTrack])

  return (
    <div
      className="flex flex-col h-screen w-screen overflow-hidden"
      style={{ background: 'var(--bg-base)' }}
    >
      {/* Main layout: sidebar + content */}
      <div className="flex flex-1 min-h-0">
        <Sidebar />

        {/* Right panel: topbar + page */}
        <div className="flex flex-col flex-1 min-w-0">
          <TopBar />

          <main className="flex flex-1 min-h-0 overflow-hidden">
            <AnimatePresence mode="wait">
              <Suspense fallback={null}>
                <Routes location={location} key={location.pathname}>
                  <Route path="/"            element={<HomePage />} />
                  <Route path="/search"      element={<SearchPage />} />
                  <Route path="/sc/playlist/:id" element={<ScPlaylistPage />} />
                  <Route path="/playlists"   element={<PlaylistsPage />} />
                  <Route path="/playlist/:id" element={<PlaylistDetailPage />} />
                  <Route path="/liked"       element={<LikedPage />} />
                  <Route path="/queue"       element={<QueuePage />} />
                  <Route path="/settings"    element={<SettingsPage />} />
                  <Route path="/import"      element={<ImportPage />} />
                </Routes>
              </Suspense>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Persistent bottom player */}
      <BottomPlayer onExpand={() => setNowPlayingOpen(true)} />

      {/* Full-screen Now Playing overlay */}
      <NowPlayingView open={nowPlayingOpen} onClose={() => setNowPlayingOpen(false)} />
    </div>
  )
}

export default function App() {
  const playerStore = usePlayerStore()

  return (
    <I18nProvider>
      <SnackbarProvider>
        <PlayerContext.Provider value={playerStore}>
          <AppShell />
        </PlayerContext.Provider>
      </SnackbarProvider>
    </I18nProvider>
  )
}
