import type { Track } from '../types'

export type SpotifyListTrack = {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  cover: string
  spotifyUrl: string
}

export type SpotifyImportProgress = {
  current: number
  total: number
  title: string
  phase: 'spotify' | 'soundcloud'
}

type SoundCloudSearch = (query: string, limit?: number) => Promise<{ ok: boolean; tracks?: Track[]; error?: string }>

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenize(value: string) {
  return normalizeText(value)
    .split(' ')
    .map(token => token.trim())
    .filter(token => token.length >= 2)
}

function cleanTitle(value: string) {
  return value
    .replace(/\([^)]*(remaster(ed)?|mono|stereo|bonus|live|sped up|slowed|nightcore|instrumental)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*(remaster(ed)?|mono|stereo|bonus|live|sped up|slowed|nightcore|instrumental)[^\]]*\]/gi, ' ')
    .replace(/\s+-\s+(remaster(ed)?.*|mono|stereo|bonus track|live.*)$/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isTokenMatch(queryToken: string, targetToken: string) {
  if (queryToken === targetToken) return true
  if (queryToken.length >= 4 && targetToken.length >= 4) {
    return queryToken.includes(targetToken) || targetToken.includes(queryToken)
  }
  return false
}

function scoreTrack(query: string, source: SpotifyListTrack, track: Track) {
  const queryTokens = tokenize(query)
  const targetTokens = tokenize(`${track.artist} ${track.title}`)
  if (queryTokens.length === 0) return 0

  let weighted = 0
  let matchedWeight = 0
  for (const token of queryTokens) {
    const weight = token.length >= 5 ? 1.25 : 1
    weighted += weight
    if (targetTokens.some(targetToken => isTokenMatch(token, targetToken))) matchedWeight += weight
  }

  const sourceTitle = normalizeText(cleanTitle(source.title))
  const sourceArtistTokens = tokenize(source.artist)
  const titleNorm = normalizeText(track.title)
  const artistNorm = normalizeText(track.artist)
  const titleBonus = titleNorm.includes(sourceTitle) || sourceTitle.includes(titleNorm) ? 0.26 : 0
  const artistBonus = sourceArtistTokens.some(token => tokenize(artistNorm).some(targetToken => isTokenMatch(token, targetToken))) ? 0.16 : 0
  const durationDiff = source.duration > 0 && track.duration > 0 ? Math.abs(source.duration - track.duration) : 0
  const durationBonus = durationDiff > 0 && durationDiff <= 8 ? 0.12 : durationDiff > 35 ? -0.16 : 0
  const popularityBonus = Math.min(0.05, Math.log10(Math.max(1, track.plays)) / 120)

  return (matchedWeight / weighted) + titleBonus + artistBonus + durationBonus + popularityBonus
}

export async function importSpotifyTracksToSoundCloud({
  tracks,
  searchSoundCloud,
  onProgress,
}: {
  tracks: SpotifyListTrack[]
  searchSoundCloud: SoundCloudSearch
  onProgress: (progress: SpotifyImportProgress) => void
}) {
  const found: Track[] = []
  const notFound: SpotifyListTrack[] = []
  const seenTrackIds = new Set<string>()

  for (let i = 0; i < tracks.length; i++) {
    const item = tracks[i]
    const query = `${item.artist} ${cleanTitle(item.title)}`.trim()
    onProgress({ current: i + 1, total: tracks.length, title: query, phase: 'soundcloud' })

    const result = await searchSoundCloud(query, 10)
    const candidates = result.ok && result.tracks ? result.tracks : []
    const best = candidates
      .map(track => ({ track, score: scoreTrack(query, item, track) }))
      .sort((a, b) => b.score - a.score)[0]

    if (best && best.score >= 0.58 && !seenTrackIds.has(best.track.id)) {
      seenTrackIds.add(best.track.id)
      found.push(best.track)
    } else {
      notFound.push(item)
    }
  }

  return { found, notFound, total: tracks.length }
}
