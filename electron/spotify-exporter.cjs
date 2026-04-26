const https = require('https')

const CHOSIC_PAGE = 'https://www.chosic.com/spotify-playlist-exporter/'
const CHOSIC_TOKEN_URL = 'https://www.chosic.com/api/tools/t/'

function request(url, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return request(res.headers.location, options, body).then(resolve).catch(reject)
      }

      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, data }))
    })
    req.on('error', reject)
    if (body) req.write(body)
    req.end()
  })
}

function getCookieHeader(setCookie) {
  if (!Array.isArray(setCookie)) return ''
  return setCookie.map(cookie => cookie.split(';')[0]).join('; ')
}

function parseSpotifyPlaylistId(input) {
  const raw = String(input || '').trim()
  if (!raw) return ''

  const uriMatch = raw.match(/^spotify:playlist:([a-zA-Z0-9]{22})$/)
  if (uriMatch) return uriMatch[1]

  try {
    const url = new URL(raw)
    const parts = url.pathname.split('/').filter(Boolean)
    const idx = parts.indexOf('playlist')
    if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9]{22}$/.test(parts[idx + 1])) {
      return parts[idx + 1]
    }
  } catch {
    // Allow pasting just the playlist id.
  }

  return /^[a-zA-Z0-9]{22}$/.test(raw) ? raw : ''
}

async function getChosicSpotifyToken() {
  const page = await request(CHOSIC_PAGE, {
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0' },
  })
  const cookie = getCookieHeader(page.headers['set-cookie'])
  const body = 'app=playlist_analyzer'
  const tokenRes = await request(CHOSIC_TOKEN_URL, {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(body),
      'Origin': 'https://www.chosic.com',
      'Referer': CHOSIC_PAGE,
      'X-Requested-With': 'XMLHttpRequest',
      ...(cookie ? { Cookie: cookie } : {}),
    },
  }, body)

  if (tokenRes.status !== 200) throw new Error(`Spotify exporter token error: ${tokenRes.status}`)

  let parsed = JSON.parse(tokenRes.data)
  if (typeof parsed === 'string') parsed = JSON.parse(parsed)
  if (!parsed?.token) throw new Error('Spotify exporter did not return a token')
  return parsed.token
}

async function spotifyGet(url, token) {
  const res = await request(url, {
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  if (res.status !== 200) {
    const message = res.status === 404
      ? 'Invalid or private Spotify playlist'
      : `Spotify API error: ${res.status}`
    throw new Error(message)
  }
  return JSON.parse(res.data)
}

function mapSpotifyTrack(item) {
  const track = item?.track
  if (!track || track.type !== 'track' || !track.name) return null
  const artists = Array.isArray(track.artists) ? track.artists.map(a => a.name).filter(Boolean) : []
  const images = track.album?.images || []
  const cover = images[0]?.url || images[1]?.url || images[2]?.url || ''

  return {
    id: track.id || '',
    title: track.name,
    artist: artists.join(', ') || 'Unknown',
    album: track.album?.name || '',
    duration: Math.round((track.duration_ms || 0) / 1000),
    cover,
    spotifyUrl: track.external_urls?.spotify || '',
  }
}

async function exportPlaylist(urlOrId, onProgress) {
  const playlistId = parseSpotifyPlaylistId(urlOrId)
  if (!playlistId) throw new Error('Invalid Spotify playlist link')

  const token = await getChosicSpotifyToken()
  const playlist = await spotifyGet(`https://api.spotify.com/v1/playlists/${playlistId}`, token)
  const total = playlist.tracks?.total || 0
  const items = []
  const firstPage = Array.isArray(playlist.tracks?.items) ? playlist.tracks.items : []

  for (const item of firstPage) {
    const mapped = mapSpotifyTrack(item)
    if (mapped) items.push(mapped)
  }
  onProgress?.({ current: items.length, total, track: playlist.name || 'Spotify playlist' })

  let offset = firstPage.length
  while (offset < total) {
    const page = await spotifyGet(`https://api.spotify.com/v1/playlists/${playlistId}/items?offset=${offset}&limit=100`, token)
    const pageItems = Array.isArray(page.items) ? page.items : []
    if (pageItems.length === 0) break

    for (const item of pageItems) {
      const mapped = mapSpotifyTrack(item)
      if (mapped) items.push(mapped)
    }
    offset += pageItems.length
    onProgress?.({ current: items.length, total, track: playlist.name || 'Spotify playlist' })
  }

  return {
    playlistName: playlist.name || 'Spotify Playlist',
    tracks: items,
  }
}

module.exports = { exportPlaylist, parseSpotifyPlaylistId }
