import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Playlist } from '../../types'
import { useI18n } from '../../i18n'

type PlaylistEditorValue = {
  name: string
  description: string
  cover: string
  coverMode: 'auto' | 'custom'
}

type PlaylistEditorModalProps = {
  open: boolean
  mode: 'create' | 'edit'
  playlist?: Playlist | null
  autoCover?: string
  onClose: () => void
  onSubmit: (value: PlaylistEditorValue) => void
}

async function fileToCoverDataUrl(file: File, maxSize = 512): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read image'))
    reader.readAsDataURL(file)
  })

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load image'))
    image.src = dataUrl
  })

  const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
  const width = Math.max(1, Math.round(img.width * scale))
  const height = Math.max(1, Math.round(img.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return dataUrl
  ctx.drawImage(img, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.88)
}

export function PlaylistEditorModal({
  open,
  mode,
  playlist,
  autoCover = '',
  onClose,
  onSubmit,
}: PlaylistEditorModalProps) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cover, setCover] = useState('')
  const [coverMode, setCoverMode] = useState<'auto' | 'custom'>('auto')
  const [imageError, setImageError] = useState('')
  const [imageLoading, setImageLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setName(playlist?.name || '')
    setDescription(playlist?.description || '')
    setCover(playlist?.cover || '')
    setCoverMode(playlist?.coverMode || 'auto')
    setImageError('')
    setImageLoading(false)
    window.setTimeout(() => inputRef.current?.focus(), 80)
  }, [open, playlist])

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  const previewCover = useMemo(() => {
    if (coverMode === 'custom') return cover
    return autoCover || cover
  }, [autoCover, cover, coverMode])

  const canSave = name.trim().length > 0 && !imageLoading

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setImageError(t('playlist.chooseImage'))
      return
    }

    try {
      setImageLoading(true)
      setImageError('')
      const dataUrl = await fileToCoverDataUrl(file)
      setCover(dataUrl)
      setCoverMode('custom')
    } catch (error) {
      setImageError(error instanceof Error ? error.message : t('playlist.loadImageError'))
    } finally {
      setImageLoading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleSubmit = () => {
    if (!canSave) return
    onSubmit({
      name: name.trim(),
      description: description.trim(),
      cover: coverMode === 'custom' ? cover : autoCover,
      coverMode,
    })
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center px-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{ background: 'rgba(0,0,0,0.62)' }}
          onMouseDown={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-[520px] overflow-hidden"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-dim)',
              borderRadius: 10,
              boxShadow: '0 30px 90px rgba(0,0,0,0.72)',
            }}
            onMouseDown={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <div>
                <p className="text-[10px] font-semibold" style={{ color: 'var(--accent-lime)', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
                  {mode === 'create' ? t('playlist.new') : t('playlist.edit')}
                </p>
                <h2 className="font-display mt-1" style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {mode === 'create' ? t('playlist.create') : t('playlist.details')}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="flex items-center justify-center rounded-full"
                style={{ width: 32, height: 32, color: 'var(--text-muted)', background: 'rgba(255,255,255,0.04)' }}
                aria-label={t('playlist.close')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="grid gap-5 p-5" style={{ gridTemplateColumns: '148px 1fr' }}>
              <div>
                <div
                  className="relative overflow-hidden"
                  style={{
                    width: 148,
                    height: 148,
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    boxShadow: '0 14px 36px rgba(0,0,0,0.42)',
                  }}
                >
                  {previewCover ? (
                    <img src={previewCover} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ color: 'var(--text-dim)' }}>
                      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M9 18V5l12-2v13" />
                        <circle cx="6" cy="18" r="3" />
                        <circle cx="18" cy="16" r="3" />
                      </svg>
                    </div>
                  )}
                  {imageLoading && (
                    <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.55)', color: 'var(--accent-lime)' }}>
                      <motion.svg width="24" height="24" viewBox="0 0 24 24" fill="none" animate={{ rotate: 360 }} transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}>
                        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" opacity="0.2" />
                        <path d="M20 12a8 8 0 0 0-8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </motion.svg>
                    </div>
                  )}
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => handleFile(e.target.files?.[0])}
                />

                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="flex-1 rounded-md text-[11px] font-semibold"
                    style={{
                      height: 32,
                      color: 'var(--text-primary)',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-dim)',
                    }}
                  >
                    {t('playlist.upload')}
                  </button>
                  <button
                    onClick={() => {
                      setCover('')
                      setCoverMode('auto')
                      setImageError('')
                    }}
                    className="rounded-md text-[11px] font-semibold"
                    style={{
                      width: 52,
                      height: 32,
                      color: 'var(--text-muted)',
                      background: 'transparent',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {t('playlist.auto')}
                  </button>
                </div>
                {imageError && (
                  <p className="mt-2 text-[11px]" style={{ color: 'var(--accent-magenta)' }}>
                    {imageError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>{t('playlist.name')}</span>
                  <input
                    ref={inputRef}
                    value={name}
                    onChange={e => setName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleSubmit()
                    }}
                    className="outline-none rounded-md px-3"
                    style={{
                      height: 38,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      fontSize: 13,
                    }}
                    placeholder={t('playlist.namePlaceholder')}
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>{t('playlist.description')}</span>
                  <textarea
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    className="outline-none rounded-md px-3 py-2 resize-none"
                    style={{
                      height: 86,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      fontSize: 13,
                      lineHeight: 1.45,
                    }}
                    placeholder={t('playlist.optional')}
                  />
                </label>

                <p className="text-[11px]" style={{ color: 'var(--text-dim)', lineHeight: 1.45 }}>
                  {t('playlist.coverHint')}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <button
                onClick={onClose}
                className="rounded-md px-4 text-[12px] font-semibold"
                style={{
                  height: 34,
                  color: 'var(--text-secondary)',
                  background: 'transparent',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {t('playlist.cancel')}
              </button>
              <button
                onClick={handleSubmit}
                disabled={!canSave}
                className="rounded-md px-4 text-[12px] font-semibold"
                style={{
                  height: 34,
                  color: '#08080A',
                  background: 'var(--accent-lime)',
                  opacity: canSave ? 1 : 0.45,
                  cursor: canSave ? 'pointer' : 'not-allowed',
                }}
              >
                {mode === 'create' ? t('playlist.create') : t('playlist.save')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
