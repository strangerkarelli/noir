import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import type { Language } from '../i18n'
import { useI18n } from '../i18n'

function SettingRow({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div
      className="flex items-center justify-between"
      style={{ padding: '18px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
    >
      <div>
        <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>{label}</p>
        {description && (
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{description}</p>
        )}
      </div>
      {children}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 40 }}>
      <p
        style={{
          fontSize: 11,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          color: 'var(--text-dim)',
          marginBottom: 8,
        }}
      >
        {title}
      </p>
      <div
        className="rounded-xl"
        style={{
          background: 'var(--bg-elevated)',
          padding: '4px 20px',
        }}
      >
        {children}
      </div>
    </div>
  )
}

function TelegramIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M21.9 4.2 18.7 19c-.2 1-.8 1.2-1.6.7l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.4 12.6 1.6 11c-1-.3-1-1 .2-1.5L20.5 2.3c.9-.3 1.7.2 1.4 1.9Z" />
    </svg>
  )
}

export function SettingsPage() {
  const { language, setLanguage, t } = useI18n()
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ status: 'idle' })
  const [proxyEnabled, setProxyEnabled] = useState(false)
  const [proxyServer, setProxyServer] = useState('')
  const [proxyStatus, setProxyStatus] = useState('')

  useEffect(() => {
    return window.electron?.updates?.onStatus(setUpdateStatus)
  }, [])

  useEffect(() => {
    window.electron?.proxy?.get().then(result => {
      if (!result?.ok || !result.config) return
      setProxyEnabled(result.config.enabled)
      setProxyServer(result.config.server)
    })
  }, [])

  const updateText = useMemo(() => {
    switch (updateStatus.status) {
      case 'checking':
        return 'Проверяю обновления...'
      case 'available':
        return `Найдена версия ${updateStatus.version || ''}`
      case 'downloading':
        return `Скачивается ${updateStatus.percent ?? 0}%`
      case 'downloaded':
        return `Версия ${updateStatus.version || ''} готова к установке`
      case 'not-available':
        return t('settings.upToDate')
      case 'error':
        return updateStatus.error || 'Не удалось проверить обновления'
      default:
        return 'Проверить GitHub Releases'
    }
  }, [t, updateStatus])

  const handleCheckUpdates = async () => {
    setUpdateStatus({ status: 'checking' })
    const result = await window.electron?.updates?.check()
    if (result && !result.ok) setUpdateStatus({ status: 'error', error: result.error })
  }

  const handleInstallUpdate = async () => {
    await window.electron?.updates?.install()
  }

  const handleSaveProxy = async () => {
    setProxyStatus('Сохраняю...')
    const result = await window.electron?.proxy?.save({ enabled: proxyEnabled, server: proxyServer.trim() })
    if (!result?.ok) {
      setProxyStatus(result?.error || 'Не удалось применить прокси')
      return
    }
    setProxyStatus(proxyEnabled && proxyServer.trim() ? 'Прокси включен' : 'Прокси выключен')
  }

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        style={{ padding: '32px 32px 48px', maxWidth: 640 }}
      >
        <h1
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: 32,
          }}
        >
          {t('settings.title')}
        </h1>

        <Section title={t('settings.playback')}>
          <SettingRow label={t('settings.audioQuality')} description={t('settings.audioQualityDesc')}>
            <select
              className="outline-none cursor-pointer"
              style={{
                fontSize: 13,
                padding: '6px 12px',
                borderRadius: 8,
                background: 'var(--bg-overlay)',
                color: 'var(--text-primary)',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <option>{t('settings.qualityLossless')}</option>
              <option>{t('settings.qualityHigh')}</option>
              <option>{t('settings.qualityMedium')}</option>
            </select>
          </SettingRow>

          <SettingRow label={t('settings.language')} description={t('settings.languageDesc')}>
            <select
              value={language}
              onChange={e => setLanguage(e.target.value as Language)}
              className="outline-none cursor-pointer"
              style={{
                fontSize: 13,
                padding: '6px 12px',
                borderRadius: 8,
                background: 'var(--bg-overlay)',
                color: 'var(--text-primary)',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <option value="en">{t('settings.english')}</option>
              <option value="ru">{t('settings.russian')}</option>
            </select>
          </SettingRow>
        </Section>

        <Section title="Сеть">
          <SettingRow label="Прокси" description={proxyStatus || 'Для GitHub Releases, обновлений и сетевых запросов приложения.'}>
            <label className="inline-flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={proxyEnabled}
                onChange={e => setProxyEnabled(e.target.checked)}
                style={{ accentColor: 'var(--accent-lime)' }}
              />
              Включить
            </label>
          </SettingRow>
          <SettingRow label="Адрес прокси" description="Например: http://127.0.0.1:10809 или socks5://127.0.0.1:1080">
            <div className="flex items-center gap-2">
              <input
                value={proxyServer}
                onChange={e => setProxyServer(e.target.value)}
                placeholder="http://127.0.0.1:10809"
                className="outline-none"
                style={{
                  width: 260,
                  height: 32,
                  padding: '0 11px',
                  borderRadius: 8,
                  background: 'var(--bg-overlay)',
                  color: 'var(--text-primary)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  fontSize: 12,
                }}
              />
              <button
                onClick={handleSaveProxy}
                className="rounded-full transition-all duration-150"
                style={{
                  height: 32,
                  padding: '0 13px',
                  background: 'rgba(195,255,62,0.1)',
                  color: 'var(--accent-lime)',
                  border: '1px solid rgba(195,255,62,0.24)',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Сохранить
              </button>
            </div>
          </SettingRow>
        </Section>

        <Section title={t('settings.about')}>
          <SettingRow label={t('settings.creator')} description={t('settings.creatorDesc')}>
            <a
              href="https://t.me/Kihitou"
              target="_blank"
              rel="noreferrer"
              onClick={e => {
                if (!window.electron?.openExternal) return
                e.preventDefault()
                window.electron.openExternal('https://t.me/Kihitou')
              }}
              className="inline-flex items-center gap-2 no-underline"
              style={{
                height: 30,
                padding: '0 10px',
                borderRadius: 999,
                background: 'rgba(62, 158, 255, 0.1)',
                border: '1px solid rgba(62, 158, 255, 0.22)',
                color: 'var(--accent-cyan)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <TelegramIcon />
              @Kihitou
            </a>
          </SettingRow>
          <SettingRow label={t('settings.version')} description="nO!R 0.1.1">
            <span
              style={{
                fontSize: 12,
                fontWeight: 500,
                padding: '4px 10px',
                borderRadius: 999,
                background: 'rgba(29,185,84,0.12)',
                color: '#1DB954',
              }}
            >
              {t('settings.upToDate')}
            </span>
          </SettingRow>
          <SettingRow label="Обновления" description={updateText}>
            {updateStatus.status === 'downloaded' ? (
              <button
                onClick={handleInstallUpdate}
                className="rounded-full transition-all duration-150"
                style={{
                  height: 30,
                  padding: '0 12px',
                  background: 'var(--accent-lime)',
                  color: '#000',
                  border: 'none',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Установить
              </button>
            ) : (
              <button
                onClick={handleCheckUpdates}
                disabled={updateStatus.status === 'checking' || updateStatus.status === 'downloading'}
                className="rounded-full transition-all duration-150"
                style={{
                  height: 30,
                  padding: '0 12px',
                  background: 'var(--bg-overlay)',
                  color: 'var(--text-secondary)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: updateStatus.status === 'checking' || updateStatus.status === 'downloading' ? 'default' : 'pointer',
                }}
              >
                Проверить
              </button>
            )}
          </SettingRow>
        </Section>
      </motion.div>
    </div>
  )
}
