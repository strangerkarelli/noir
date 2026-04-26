import type { Track } from '../types'

const SUPPORTED_EXTENSIONS = ['.mp3', '.flac', '.aac', '.wav', '.ogg', '.m4a', '.wma', '.opus']

let importCounter = 0

function generateId() {
  return `imp_${Date.now()}_${++importCounter}`
}

function isAudioFile(file: File): boolean {
  const name = file.name.toLowerCase()
  return SUPPORTED_EXTENSIONS.some(ext => name.endsWith(ext))
}

function defaultCover(title: string): string {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(title.substring(0, 2))}&background=282828&color=fff&size=200`
}

/** Get audio duration via HTMLAudioElement */
function getAudioDuration(url: string): Promise<number> {
  return new Promise(resolve => {
    const audio = new Audio()
    audio.addEventListener('loadedmetadata', () => {
      resolve(Math.round(audio.duration || 0))
      audio.src = ''
    })
    audio.addEventListener('error', () => resolve(0))
    audio.src = url
  })
}

interface JsMediaTagResult {
  tags: {
    title?: string
    artist?: string
    album?: string
    year?: string
    genre?: string
    picture?: {
      format: string
      data: number[]
    }
  }
}

/** Read ID3 tags using jsmediatags */
async function readTags(file: File): Promise<JsMediaTagResult> {
  const { default: jsmediatags } = await import('jsmediatags')
  return new Promise((resolve, reject) => {
    jsmediatags.read(file, {
      onSuccess: (result: JsMediaTagResult) => resolve(result),
      onError: (error: { type: string; info: string }) => reject(error),
    })
  })
}

export async function importAudioFile(file: File): Promise<Track | null> {
  if (!isAudioFile(file)) return null

  const audioUrl = URL.createObjectURL(file)

  let title = file.name.replace(/\.[^.]+$/, '')
  let artist = 'Unknown Artist'
  let album = 'Unknown Album'
  let year = new Date().getFullYear()
  let genre = ''
  let cover = ''

  try {
    const result = await readTags(file)
    const tags = result.tags

    title = tags.title || title
    artist = tags.artist || artist
    album = tags.album || album
    year = tags.year ? parseInt(tags.year, 10) || year : year
    genre = tags.genre || ''

    // Extract cover art as a data: URL so it survives reload (blob: URLs don't).
    if (tags.picture && tags.picture.data.length > 0) {
      const { data, format } = tags.picture
      const bytes = new Uint8Array(data)
      const blob = new Blob([bytes], { type: format || 'image/jpeg' })
      cover = await new Promise<string>(resolve => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => resolve('')
        reader.readAsDataURL(blob)
      })
    }
  } catch {
    // Tags couldn't be read — use defaults
  }

  // Get duration from audio element
  const duration = await getAudioDuration(audioUrl)

  return {
    id: generateId(),
    title,
    artist,
    album,
    duration,
    cover: cover || defaultCover(title),
    genre,
    year,
    liked: false,
    plays: 0,
    addedAt: new Date().toISOString().split('T')[0],
    source: 'local',
    audioUrl,
  }
}

export async function importAudioFiles(files: FileList | File[]): Promise<Track[]> {
  const fileArray = Array.from(files)
  const results = await Promise.all(fileArray.map(f => importAudioFile(f)))
  return results.filter((t): t is Track => t !== null)
}
