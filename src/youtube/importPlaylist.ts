import type { Track } from '../types'

export type YouTubeVideoItem = {
  videoId: string
  title: string
  channel: string
  thumbnail: string
}

export type YouTubeImportProgress = {
  current: number
  total: number
  title: string
  phase: 'youtube' | 'soundcloud'
}

type YouTubePlaylistResponse = {
  nextPageToken?: string
  items?: Array<{
    snippet?: {
      title?: string
      videoOwnerChannelTitle?: string
      channelTitle?: string
      thumbnails?: Record<string, { url?: string }>
      resourceId?: { videoId?: string }
    }
    contentDetails?: { videoId?: string }
  }>
}

type SoundCloudSearch = (query: string, limit?: number) => Promise<{ ok: boolean; tracks?: Track[]; error?: string }>

export function parseYouTubePlaylistId(input: string) {
  const raw = input.trim()
  if (!raw) return ''

  try {
    const url = new URL(raw)
    const list = url.searchParams.get('list')
    if (list) return list
  } catch {
    // Allow pasting just the playlist id.
  }

  return /^[a-zA-Z0-9_-]{12,}$/.test(raw) ? raw : ''
}

export function cleanYouTubeTitle(title: string) {
  return title
    .replace(/\[[^\]]*(official|video|audio|lyrics?|hd|4k|visualizer|mv|clip)[^\]]*\]/gi, ' ')
    .replace(/\([^)]*(official|video|audio|lyrics?|hd|4k|visualizer|mv|clip)[^)]*\)/gi, ' ')
    .replace(/\b(official\s*)?(music\s*)?video\b/gi, ' ')
    .replace(/\bofficial\s*audio\b/gi, ' ')
    .replace(/\blyrics?\b/gi, ' ')
    .replace(/\bvisualizer\b/gi, ' ')
    .replace(/\bprod\.?\s+[^-–—|]+/gi, ' ')
    .replace(/\s*[|/]\s*(official|lyrics?|audio|video).*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function fetchYouTubePlaylistItems(apiKey: string, playlistId: string): Promise<YouTubeVideoItem[]> {
  const items: YouTubeVideoItem[] = []
  let pageToken = ''

  do {
    const params = new URLSearchParams({
      part: 'snippet,contentDetails',
      maxResults: '50',
      playlistId,
      key: apiKey,
    })
    if (pageToken) params.set('pageToken', pageToken)

    const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`)
    const data = await response.json()

    if (!response.ok) {
      const message = data?.error?.message || `YouTube API error: ${response.status}`
      throw new Error(message)
    }

    const page = data as YouTubePlaylistResponse
    for (const item of page.items || []) {
      const snippet = item.snippet
      const title = snippet?.title || ''
      const videoId = item.contentDetails?.videoId || snippet?.resourceId?.videoId || ''
      if (!title || !videoId || title === 'Deleted video' || title === 'Private video') continue

      const thumbnails = snippet?.thumbnails || {}
      const thumbnail = thumbnails.maxres?.url || thumbnails.high?.url || thumbnails.medium?.url || thumbnails.default?.url || ''
      items.push({
        videoId,
        title,
        channel: snippet?.videoOwnerChannelTitle || snippet?.channelTitle || 'YouTube',
        thumbnail,
      })
    }

    pageToken = page.nextPageToken || ''
  } while (pageToken)

  return items
}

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

function isTokenMatch(queryToken: string, targetToken: string) {
  if (queryToken === targetToken) return true
  if (queryToken.length >= 4 && targetToken.length >= 4) {
    return queryToken.includes(targetToken) || targetToken.includes(queryToken)
  }
  return false
}

function hasCyrillic(value: string) {
  return /[а-яё]/i.test(value)
}

function scoreTrack(query: string, track: Track) {
  const queryNorm = normalizeText(query)
  const titleNorm = normalizeText(track.title)
  const artistNorm = normalizeText(track.artist)
  const targetNorm = `${artistNorm} ${titleNorm}`.trim()
  const queryTokens = tokenize(query)
  const targetTokens = tokenize(targetNorm)
  if (queryTokens.length === 0) return 0

  let matched = 0
  let weighted = 0
  let matchedWeight = 0

  for (const token of queryTokens) {
    const weight = token.length >= 5 ? 1.25 : 1
    weighted += weight
    if (targetTokens.some(targetToken => isTokenMatch(token, targetToken))) {
      matched += 1
      matchedWeight += weight
    }
  }

  const coverage = matched / queryTokens.length
  const weightedCoverage = matchedWeight / weighted
  const titleBonus = titleNorm.includes(queryNorm) || queryNorm.includes(titleNorm) ? 0.28 : 0
  const artistBonus = queryTokens.some(token => tokenize(track.artist).some(targetToken => isTokenMatch(token, targetToken))) ? 0.12 : 0
  const scriptPenalty = hasCyrillic(queryNorm) && !hasCyrillic(targetNorm) ? 0.35 : 0
  const weakPenalty = coverage < 0.5 ? 0.3 : 0
  const popularityBonus = Math.min(0.05, Math.log10(Math.max(1, track.plays)) / 120)

  return weightedCoverage + titleBonus + artistBonus + popularityBonus - scriptPenalty - weakPenalty
}

export async function importYouTubePlaylistToSoundCloud({
  apiKey,
  playlistUrl,
  searchSoundCloud,
  onProgress,
}: {
  apiKey: string
  playlistUrl: string
  searchSoundCloud: SoundCloudSearch
  onProgress: (progress: YouTubeImportProgress) => void
}) {
  const playlistId = parseYouTubePlaylistId(playlistUrl)
  if (!playlistId) throw new Error('Invalid YouTube playlist link')

  onProgress({ current: 0, total: 0, title: 'YouTube playlist', phase: 'youtube' })
  const videos = await fetchYouTubePlaylistItems(apiKey, playlistId)
  if (videos.length === 0) throw new Error('No videos found in this playlist')

  const found: Track[] = []
  const notFound: YouTubeVideoItem[] = []
  const seenTrackIds = new Set<string>()

  for (let i = 0; i < videos.length; i++) {
    const video = videos[i]
    const query = cleanYouTubeTitle(video.title) || video.title
    onProgress({ current: i + 1, total: videos.length, title: query, phase: 'soundcloud' })

    const result = await searchSoundCloud(query, 10)
    const candidates = result.ok && result.tracks ? result.tracks : []
    const best = candidates
      .map(track => ({ track, score: scoreTrack(query, track) }))
      .sort((a, b) => b.score - a.score)[0]

    if (best && best.score >= 0.55 && !seenTrackIds.has(best.track.id)) {
      seenTrackIds.add(best.track.id)
      found.push(best.track)
    } else {
      notFound.push(video)
    }
  }

  return { found, notFound, total: videos.length }
}
