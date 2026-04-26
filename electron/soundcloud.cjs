const https = require('https')

let cachedClientId = null

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      // Follow redirects
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return httpsGet(res.headers.location).then(resolve).catch(reject)
      }
      let data = ''
      res.on('data', d => data += d)
      res.on('end', () => resolve({ status: res.statusCode, data }))
    }).on('error', reject)
  })
}

async function getClientId() {
  if (cachedClientId) return cachedClientId

  const page = await httpsGet('https://soundcloud.com')
  const scriptUrls = page.data.match(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+)"/g)
  if (!scriptUrls) throw new Error('Could not find SoundCloud scripts')

  // Check last few scripts for client_id
  for (const raw of scriptUrls.slice(-5).reverse()) {
    const url = raw.replace('src="', '').replace('"', '')
    const script = await httpsGet(url)
    const match = script.data.match(/client_id:"([a-zA-Z0-9]+)"/)
    if (match) {
      cachedClientId = match[1]
      return cachedClientId
    }
  }
  throw new Error('Could not extract client_id')
}

async function resolve(url) {
  const clientId = await getClientId()
  const cleanUrl = url.split('?')[0] // strip tracking params
  const apiUrl = `https://api-v2.soundcloud.com/resolve?url=${encodeURIComponent(cleanUrl)}&client_id=${clientId}`
  const res = await httpsGet(apiUrl)
  if (res.status !== 200) throw new Error(`SoundCloud API error: ${res.status}`)
  return JSON.parse(res.data)
}

async function getStreamUrl(transcodingUrl) {
  const clientId = await getClientId()
  const url = `${transcodingUrl}?client_id=${clientId}`
  const res = await httpsGet(url)
  if (res.status !== 200) throw new Error(`Stream URL error: ${res.status}`)
  const data = JSON.parse(res.data)
  return data.url
}

function pickTranscoding(transcodings) {
  // Prefer progressive (direct mp3) over HLS
  const progressive = transcodings.find(t => t.format?.protocol === 'progressive')
  if (progressive) return progressive
  // Fallback to HLS
  return transcodings.find(t => t.format?.protocol === 'hls') || transcodings[0]
}

async function resolveTrack(trackData) {
  const transcoding = pickTranscoding(trackData.media?.transcodings || [])
  if (!transcoding) throw new Error('No stream available for this track')

  const streamUrl = await getStreamUrl(transcoding.url)
  const artwork = trackData.artwork_url || trackData.user?.avatar_url || ''

  return {
    id: `sc_${trackData.id}`,
    title: trackData.title || 'Unknown',
    artist: trackData.user?.username || 'Unknown',
    album: 'SoundCloud',
    duration: Math.round((trackData.duration || 0) / 1000),
    cover: artwork.replace('-large', '-t500x500'), // higher res
    genre: trackData.genre || '',
    year: trackData.created_at ? new Date(trackData.created_at).getFullYear() : 0,
    liked: false,
    plays: trackData.playback_count || 0,
    addedAt: new Date().toISOString().split('T')[0],
    source: 'soundcloud',
    audioUrl: streamUrl,
  }
}

async function importUrl(url, onProgress) {
  const data = await resolve(url)

  // Single track
  if (data.kind === 'track') {
    onProgress({ current: 1, total: 1, track: data.title })
    const track = await resolveTrack(data)
    return { tracks: [track], playlistName: null }
  }

  // Playlist / set
  if (data.kind === 'playlist') {
    const tracks = []
    const total = data.tracks?.length || 0

    for (let i = 0; i < data.tracks.length; i++) {
      const t = data.tracks[i]
      onProgress({ current: i + 1, total, track: t.title || 'Loading...' })

      try {
        // Some tracks in playlists may be stubs — need to re-resolve
        let trackData = t
        if (!t.media?.transcodings?.length) {
          const clientId = await getClientId()
          const res = await httpsGet(`https://api-v2.soundcloud.com/tracks/${t.id}?client_id=${clientId}`)
          if (res.status === 200) trackData = JSON.parse(res.data)
          else continue
        }
        const track = await resolveTrack(trackData)
        tracks.push(track)
      } catch {
        // Skip failed tracks
        continue
      }
    }

    return { tracks, playlistName: data.title || 'SoundCloud Playlist' }
  }

  // User likes or reposts
  if (data.kind === 'user') {
    throw new Error('Paste a link to a track or playlist, not a user profile')
  }

  throw new Error('Unsupported SoundCloud URL')
}

// Lightweight track mapper — no stream URL resolution (resolved lazily on play)
function mapTrackLite(t) {
  const artwork = t.artwork_url || t.user?.avatar_url || ''
  return {
    id: `sc_${t.id}`,
    title: t.title || 'Unknown',
    artist: t.user?.username || 'Unknown',
    album: 'SoundCloud',
    duration: Math.round((t.duration || 0) / 1000),
    cover: artwork.replace('-large', '-t500x500'),
    genre: t.genre || '',
    year: t.created_at ? new Date(t.created_at).getFullYear() : 0,
    liked: false,
    plays: t.playback_count || 0,
    addedAt: new Date().toISOString().split('T')[0],
    source: 'soundcloud',
  }
}

async function searchTracks(query, limit = 20) {
  const q = String(query || '').trim()
  if (!q) return []
  const clientId = await getClientId()
  const url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(q)}&limit=${limit}&client_id=${clientId}`
  const res = await httpsGet(url)
  if (res.status !== 200) throw new Error(`SoundCloud search error: ${res.status}`)
  const data = JSON.parse(res.data)
  const collection = Array.isArray(data.collection) ? data.collection : []
  return collection
    .filter(t => t && t.id && t.kind === 'track')
    .map(mapTrackLite)
}

function mapPlaylistLite(p) {
  const cover = p.artwork_url || p.calculated_artwork_url || p.tracks?.[0]?.artwork_url || p.user?.avatar_url || ''
  return {
    id: `scp_${p.id}`,
    title: p.title || 'Untitled',
    user: p.user?.username || 'Unknown',
    cover: cover.replace('-large', '-t500x500'),
    trackCount: p.track_count || (Array.isArray(p.tracks) ? p.tracks.length : 0),
    permalink: p.permalink_url || '',
  }
}

async function searchPlaylists(query, limit = 8) {
  const q = String(query || '').trim()
  if (!q) return []
  const clientId = await getClientId()
  const url = `https://api-v2.soundcloud.com/search/playlists_without_albums?q=${encodeURIComponent(q)}&limit=${limit}&client_id=${clientId}`
  const res = await httpsGet(url)
  if (res.status !== 200) throw new Error(`SoundCloud playlist search error: ${res.status}`)
  const data = JSON.parse(res.data)
  const collection = Array.isArray(data.collection) ? data.collection : []
  return collection.filter(p => p && p.id).map(mapPlaylistLite)
}

// Fetch a playlist with hydrated tracks — no stream URL resolution (lazy on play)
async function fetchPlaylist(playlistId) {
  const clientId = await getClientId()
  const url = `https://api-v2.soundcloud.com/playlists/${playlistId}?client_id=${clientId}&show_tracks=true`
  const res = await httpsGet(url)
  if (res.status !== 200) throw new Error(`SoundCloud playlist error: ${res.status}`)
  const data = JSON.parse(res.data)

  const rawTracks = Array.isArray(data.tracks) ? data.tracks : []
  const hydrated = []
  const stubIds = []

  for (const t of rawTracks) {
    if (t && t.title && t.user) {
      hydrated.push(mapTrackLite(t))
    } else if (t && t.id) {
      stubIds.push(t.id)
    }
  }

  // Batch-hydrate stubs: /tracks?ids=... accepts up to ~50 per call
  const chunkSize = 50
  for (let i = 0; i < stubIds.length; i += chunkSize) {
    const ids = stubIds.slice(i, i + chunkSize).join(',')
    const r = await httpsGet(`https://api-v2.soundcloud.com/tracks?ids=${ids}&client_id=${clientId}`)
    if (r.status !== 200) continue
    const arr = JSON.parse(r.data)
    if (Array.isArray(arr)) {
      for (const t of arr) {
        if (t && t.id) hydrated.push(mapTrackLite(t))
      }
    }
  }

  const coverRaw = data.artwork_url || rawTracks[0]?.artwork_url || data.user?.avatar_url || ''
  return {
    id: `scp_${data.id}`,
    title: data.title || 'Untitled playlist',
    user: data.user?.username || 'Unknown',
    description: data.description || '',
    cover: coverRaw.replace('-large', '-t500x500'),
    trackCount: data.track_count || hydrated.length,
    tracks: hydrated,
  }
}

async function resolveStreamById(scId) {
  const clientId = await getClientId()
  const res = await httpsGet(`https://api-v2.soundcloud.com/tracks/${scId}?client_id=${clientId}`)
  if (res.status !== 200) throw new Error(`SoundCloud API error: ${res.status}`)
  const trackData = JSON.parse(res.data)
  const transcoding = pickTranscoding(trackData.media?.transcodings || [])
  if (!transcoding) throw new Error('No stream available for this track')
  return getStreamUrl(transcoding.url)
}

module.exports = { importUrl, resolveStreamById, searchTracks, searchPlaylists, fetchPlaylist }
