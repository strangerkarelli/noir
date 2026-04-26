import { useState } from 'react'
import { motion } from 'framer-motion'
import { mockTracks, mockAlbums } from '../data/mockData'
import { usePlayer } from '../store/playerStore'
import { formatDuration } from '../utils/format'

type View = 'tracks' | 'albums'

export function LibraryPage() {
  const { actions } = usePlayer()
  const [view, setView] = useState<View>('tracks')

  return (
    <div className="flex-1 overflow-y-auto px-7 py-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-bold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: 'var(--text-primary)' }}>
            Library
          </h1>
          <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: 'var(--bg-elevated)' }}>
            {(['tracks', 'albums'] as View[]).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="px-4 py-1.5 rounded-md text-xs font-medium capitalize transition-all duration-150"
                style={{
                  background: view === v ? 'var(--accent-purple)' : 'transparent',
                  color: view === v ? 'white' : 'var(--text-secondary)',
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {view === 'tracks' && (
          <div className="flex flex-col gap-1">
            {/* Header row */}
            <div className="flex items-center gap-3 px-3 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="w-5" />
              <span className="w-10" />
              <span className="flex-1 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Title</span>
              <span className="w-32 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Album</span>
              <span className="w-20 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Genre</span>
              <span className="w-10 text-xs font-semibold uppercase tracking-wider text-right" style={{ color: 'var(--text-muted)' }}>Time</span>
            </div>
            {mockTracks.map((track, i) => (
              <motion.div
                key={track.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                onClick={() => actions.setTrack(track)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer group transition-all duration-150"
                whileHover={{ background: 'rgba(168,85,247,0.05)' }}
              >
                <span className="w-5 text-xs tabular-nums text-center group-hover:hidden" style={{ color: 'var(--text-muted)' }}>{i + 1}</span>
                <button className="w-5 hidden group-hover:flex items-center justify-center" style={{ color: 'var(--accent-purple)' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                </button>
                <img src={track.cover} alt={track.album} className="w-10 h-10 rounded-md object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{track.title}</p>
                  <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>{track.artist}</p>
                </div>
                <span className="w-32 text-xs truncate" style={{ color: 'var(--text-secondary)' }}>{track.album}</span>
                <span className="w-20 text-xs truncate" style={{ color: 'var(--text-muted)' }}>{track.genre}</span>
                <span className="w-10 text-xs tabular-nums text-right" style={{ color: 'var(--text-muted)' }}>{formatDuration(track.duration)}</span>
              </motion.div>
            ))}
          </div>
        )}

        {view === 'albums' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="grid grid-cols-3 gap-5"
          >
            {mockAlbums.map((album, i) => (
              <motion.div
                key={album.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="group cursor-pointer"
              >
                <div className="relative rounded-xl overflow-hidden mb-3 aspect-square">
                  <img src={album.cover} alt={album.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end justify-end p-3"
                    style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.7), transparent 60%)' }}>
                    <button className="w-10 h-10 rounded-full flex items-center justify-center"
                      style={{ background: 'linear-gradient(135deg, var(--accent-purple), var(--accent-magenta))' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    </button>
                  </div>
                </div>
                <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{album.title}</p>
                <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>{album.artist} · {album.year}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{album.trackCount} tracks</p>
              </motion.div>
            ))}
          </motion.div>
        )}
      </motion.div>
    </div>
  )
}
