/**
 * Audio engine — singleton wrapper around HTMLAudioElement.
 * Handles playback, seeking, volume, and emits callbacks for state sync.
 * Uses hls.js for .m3u8 streams (SoundCloud HLS-only tracks).
 */

export type AudioCallbacks = {
  onTimeUpdate?: (currentTime: number, duration: number) => void
  onEnded?: () => void
  onPlay?: () => void
  onPause?: () => void
  onWaiting?: () => void
  onCanPlay?: () => void
  onError?: (error: string) => void
}

class AudioEngine {
  private audio: HTMLAudioElement
  private callbacks: AudioCallbacks = {}
  private _loaded = false
  private hls: import('hls.js').default | null = null

  constructor() {
    this.audio = new Audio()
    this.audio.preload = 'auto'

    this.audio.addEventListener('timeupdate', () => {
      const dur = this.audio.duration
      if (dur && isFinite(dur)) {
        this.callbacks.onTimeUpdate?.(this.audio.currentTime, dur)
      }
    })

    this.audio.addEventListener('ended', () => {
      this.callbacks.onEnded?.()
    })

    this.audio.addEventListener('play', () => {
      this.callbacks.onPlay?.()
    })

    this.audio.addEventListener('pause', () => {
      this.callbacks.onPause?.()
    })

    this.audio.addEventListener('waiting', () => {
      this.callbacks.onWaiting?.()
    })

    this.audio.addEventListener('canplay', () => {
      this.callbacks.onCanPlay?.()
    })

    this.audio.addEventListener('error', () => {
      const code = this.audio.error?.code
      const msg = code === 4 ? 'Format not supported' : `Playback error (code ${code})`
      this.callbacks.onError?.(msg)
    })
  }

  setCallbacks(cb: AudioCallbacks) {
    this.callbacks = cb
  }

  private destroyHls() {
    if (this.hls) {
      this.hls.destroy()
      this.hls = null
    }
  }

  async load(url: string) {
    this.destroyHls()

    if (url.includes('.m3u8')) {
      const { default: Hls } = await import('hls.js')
      if (!Hls.isSupported()) {
        this.audio.src = url
        this.audio.load()
        this._loaded = true
        return
      }
      const hls = new Hls()
      hls.loadSource(url)
      hls.attachMedia(this.audio)
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          const detail = typeof data.details === 'string' ? `: ${data.details}` : ''
          this.callbacks.onError?.(`HLS playback error${detail}`)
        }
      })
      this.hls = hls
    } else {
      this.audio.src = url
      this.audio.load()
    }
    this._loaded = true
  }

  unload() {
    this.audio.pause()
    this.destroyHls()
    this.audio.removeAttribute('src')
    this.audio.load() // reset
    this._loaded = false
  }

  get loaded() {
    return this._loaded
  }

  get duration() {
    const d = this.audio.duration
    return d && isFinite(d) ? d : 0
  }

  get currentTime() {
    return this.audio.currentTime
  }

  async play(): Promise<{ ok: boolean; error?: string }> {
    if (!this._loaded) return { ok: false, error: 'No track is loaded' }
    try {
      await this.audio.play()
      return { ok: true }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Playback was blocked'
      this.callbacks.onError?.(message)
      return { ok: false, error: message }
    }
  }

  pause() {
    this.audio.pause()
  }

  seek(time: number) {
    if (!this._loaded) return
    const dur = this.audio.duration
    if (dur && isFinite(dur)) {
      this.audio.currentTime = Math.max(0, Math.min(time, dur))
    }
  }

  seekFraction(fraction: number) {
    const dur = this.audio.duration
    if (dur && isFinite(dur)) {
      this.seek(fraction * dur)
    }
  }

  setVolume(vol: number) {
    this.audio.volume = Math.max(0, Math.min(1, vol))
  }

  setMuted(muted: boolean) {
    this.audio.muted = muted
  }
}

// Singleton
export const audioEngine = new AudioEngine()
