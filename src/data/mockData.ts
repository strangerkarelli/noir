import type { Track, Album, Playlist, ImportSource } from '../types'

const COVERS = [
  'https://images.unsplash.com/photo-1614680376573-df3480f0c6ff?w=400&q=80',
  'https://images.unsplash.com/photo-1598387993441-a364f854c3e1?w=400&q=80',
  'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=400&q=80',
  'https://images.unsplash.com/photo-1500462918059-b1a0cb512f1d?w=400&q=80',
  'https://images.unsplash.com/photo-1519892300165-cb5542fb47c7?w=400&q=80',
  'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&q=80',
  'https://images.unsplash.com/photo-1471478331149-c72f17e33c73?w=400&q=80',
  'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=400&q=80',
  'https://images.unsplash.com/photo-1487180144351-b8472da7d491?w=400&q=80',
  'https://images.unsplash.com/photo-1524368535928-5b5e00ddc76b?w=400&q=80',
  'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=400&q=80',
  'https://images.unsplash.com/photo-1506157786151-b8491531f063?w=400&q=80',
]

export const mockTracks: Track[] = [
  { id: 't1',  title: 'Neon Skyline',       artist: 'Aurora Bloom',    album: 'Glass Horizon',    duration: 214, cover: COVERS[0],  genre: 'Synthwave',   year: 2024, liked: true,  plays: 4821, addedAt: '2024-01-10', source: 'local' },
  { id: 't2',  title: 'Drift',              artist: 'Pale Mirror',     album: 'Deep Signal',      duration: 187, cover: COVERS[1],  genre: 'Ambient',     year: 2023, liked: false, plays: 3102, addedAt: '2024-02-14', source: 'spotify' },
  { id: 't3',  title: 'Vanta',              artist: 'Solstice Drive',  album: 'Vanta EP',         duration: 243, cover: COVERS[2],  genre: 'Electronic',  year: 2024, liked: true,  plays: 6540, addedAt: '2024-03-01', source: 'local' },
  { id: 't4',  title: 'Ultraviolet Rain',   artist: 'Noctua',          album: 'Prism',            duration: 198, cover: COVERS[3],  genre: 'Dream Pop',   year: 2023, liked: false, plays: 2310, addedAt: '2024-01-22', source: 'spotify' },
  { id: 't5',  title: 'Glass Piano',        artist: 'Elowen',          album: 'Fragile Things',   duration: 266, cover: COVERS[4],  genre: 'Neo-Classical',year: 2022,liked: true,  plays: 8830, addedAt: '2023-11-05', source: 'local' },
  { id: 't6',  title: 'Liminal',            artist: 'Pale Mirror',     album: 'Deep Signal',      duration: 223, cover: COVERS[5],  genre: 'Ambient',     year: 2023, liked: false, plays: 1940, addedAt: '2024-02-18', source: 'spotify' },
  { id: 't7',  title: 'Phantom City',       artist: 'VØID',            album: 'Phantom City',     duration: 201, cover: COVERS[6],  genre: 'Synthwave',   year: 2024, liked: true,  plays: 5120, addedAt: '2024-03-11', source: 'youtube' },
  { id: 't8',  title: 'Soft Signal',        artist: 'Aurora Bloom',    album: 'Glass Horizon',    duration: 178, cover: COVERS[7],  genre: 'Electronic',  year: 2024, liked: false, plays: 2900, addedAt: '2024-01-10', source: 'local' },
  { id: 't9',  title: 'Interlude in Blue',  artist: 'Elowen',          album: 'Fragile Things',   duration: 152, cover: COVERS[8],  genre: 'Neo-Classical',year: 2022,liked: true,  plays: 7200, addedAt: '2023-11-05', source: 'local' },
  { id: 't10', title: 'Meridian',           artist: 'Solstice Drive',  album: 'Vanta EP',         duration: 239, cover: COVERS[9],  genre: 'Electronic',  year: 2024, liked: false, plays: 3800, addedAt: '2024-03-01', source: 'local' },
  { id: 't11', title: 'Resonance',          artist: 'Noctua',          album: 'Prism',            duration: 195, cover: COVERS[10], genre: 'Dream Pop',   year: 2023, liked: false, plays: 1670, addedAt: '2024-01-22', source: 'spotify' },
  { id: 't12', title: 'Hollow Sun',         artist: 'VØID',            album: 'Phantom City',     duration: 257, cover: COVERS[11], genre: 'Synthwave',   year: 2024, liked: true,  plays: 4430, addedAt: '2024-03-11', source: 'youtube' },
]

export const mockAlbums: Album[] = [
  { id: 'a1', title: 'Glass Horizon',   artist: 'Aurora Bloom',   cover: COVERS[0],  year: 2024, trackCount: 10, genre: 'Synthwave' },
  { id: 'a2', title: 'Deep Signal',     artist: 'Pale Mirror',    cover: COVERS[1],  year: 2023, trackCount: 8,  genre: 'Ambient' },
  { id: 'a3', title: 'Vanta EP',        artist: 'Solstice Drive', cover: COVERS[2],  year: 2024, trackCount: 5,  genre: 'Electronic' },
  { id: 'a4', title: 'Prism',           artist: 'Noctua',         cover: COVERS[3],  year: 2023, trackCount: 12, genre: 'Dream Pop' },
  { id: 'a5', title: 'Fragile Things',  artist: 'Elowen',         cover: COVERS[4],  year: 2022, trackCount: 9,  genre: 'Neo-Classical' },
  { id: 'a6', title: 'Phantom City',    artist: 'VØID',           cover: COVERS[6],  year: 2024, trackCount: 7,  genre: 'Synthwave' },
]

export const mockPlaylists: Playlist[] = []

export const mockImportSources: ImportSource[] = [
  { id: 's1', name: 'Spotify',    type: 'spotify',    connected: true,  tracksCount: 340, icon: 'spotify' },
  { id: 's2', name: 'YouTube',    type: 'youtube',    connected: true,  tracksCount: 82,  icon: 'youtube' },
  { id: 's3', name: 'Local Files',type: 'local',      connected: true,  tracksCount: 157, icon: 'folder' },
  { id: 's4', name: 'SoundCloud', type: 'soundcloud', connected: false, icon: 'soundcloud' },
]
