import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

type SnackbarOptions = {
  message: string
  actionLabel?: string
  onAction?: () => void
  duration?: number
}

type SnackbarState = SnackbarOptions & {
  id: number
}

type SnackbarContextValue = {
  show: (options: SnackbarOptions) => void
}

const SnackbarContext = createContext<SnackbarContextValue | null>(null)

export function SnackbarProvider({ children }: { children: React.ReactNode }) {
  const [snackbar, setSnackbar] = useState<SnackbarState | null>(null)
  const timerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null)
  const idRef = useRef(0)

  const clearTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const show = useCallback((options: SnackbarOptions) => {
    clearTimer()
    const next = { ...options, id: ++idRef.current }
    setSnackbar(next)
    timerRef.current = window.setTimeout(() => {
      setSnackbar(current => current?.id === next.id ? null : current)
    }, options.duration ?? 2600)
  }, [])

  useEffect(() => clearTimer, [])

  return (
    <SnackbarContext.Provider value={{ show }}>
      {children}
      <AnimatePresence>
        {snackbar && (
          <div
            className="fixed inset-x-0 flex justify-center pointer-events-none"
            style={{
              bottom: 'calc(var(--player-height) + 16px)',
              zIndex: 9999,
            }}
          >
          <motion.div
            key={snackbar.id}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3 pointer-events-auto"
            style={{
              minHeight: 48,
              maxWidth: 'min(560px, calc(100vw - 48px))',
              padding: '0 14px 0 12px',
              borderRadius: 8,
              background: 'rgba(245,247,251,0.96)',
              color: '#08080A',
              boxShadow: '0 18px 60px rgba(0,0,0,0.48), 0 0 0 1px rgba(255,255,255,0.12)',
              backdropFilter: 'blur(16px)',
            }}
          >
            <span
              className="flex items-center justify-center shrink-0"
              style={{
                width: 24,
                height: 24,
                borderRadius: 5,
                background: 'linear-gradient(135deg, #C3FF3E, #4AE7FF)',
                color: '#08080A',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
            <p className="truncate text-[13px] font-semibold" style={{ lineHeight: 1.3 }}>
              {snackbar.message}
            </p>
            {snackbar.actionLabel && snackbar.onAction && (
              <button
                onClick={() => {
                  snackbar.onAction?.()
                  setSnackbar(null)
                }}
                className="shrink-0 text-[12px] font-bold"
                style={{ color: '#167A24' }}
              >
                {snackbar.actionLabel}
              </button>
            )}
          </motion.div>
          </div>
        )}
      </AnimatePresence>
    </SnackbarContext.Provider>
  )
}

export function useSnackbar() {
  const ctx = useContext(SnackbarContext)
  if (!ctx) throw new Error('useSnackbar must be used within SnackbarProvider')
  return ctx
}
