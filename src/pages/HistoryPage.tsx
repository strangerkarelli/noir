import { motion } from 'framer-motion'
import { mockTracks } from '../data/mockData'
import { usePlayer } from '../store/playerStore'
import { formatDuration, formatPlays } from '../utils/format'

// Simulate history as most-played tracks
const historyTracks = [...mockTracks].sort((a, b) => b.plays - a.plays)

export function HistoryPage() {
  const { actions } = usePlayer()

  return (
    <div className="flex-1 overflow-y-auto px-7 py-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <h1 className="text-xl font-bold mb-1" style={{ fontFamily: "'Space Grotesk', sans-serif", color: 'var(--text-primary)' }}>
          History
        </h1>
        <p className="text-xs mb-6" style={{ color: 'var(--text-muted)' }}>Your most played tracks</p>

        <div className="flex flex-col gap-1">
          {historyTracks.map((track, i) => (
            <motion.div
              key={track.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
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
              <span className="text-xs tabular-nums px-2 py-0.5 rounded-full" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
                {formatPlays(track.plays)} plays
              </span>
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>{formatDuration(track.duration)}</span>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
