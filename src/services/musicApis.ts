import type { Track } from '../types/music'

const AUDIUS_API = 'https://api.audius.co/v1'
const APP_NAME = 'SoundWaveDesktop'

const RADIO_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://fr1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
]

export const DEFAULT_COVER = './default-cover.jpg'

export interface RadioCategory {
  id: string
  label: string
  subtitle: string
  queryType: 'chinese' | 'tag'
  tag: string
}

export const RADIO_CATEGORIES: RadioCategory[] = [
  { id: 'chinese', label: '华语电台', subtitle: '华语流行 · 粤语 · 都市音乐台', queryType: 'chinese', tag: 'chinese' },
  { id: 'pop', label: '欧美流行', subtitle: '全球热门单曲 24h 连播', queryType: 'tag', tag: 'pop' },
  { id: 'lofi', label: 'Lo-Fi 专注', subtitle: '工作学习 · 舒缓节拍', queryType: 'tag', tag: 'lofi' },
  { id: 'classical', label: '轻音乐与古典', subtitle: '钢琴 · 交响 · 器乐治愈', queryType: 'tag', tag: 'classical' },
  { id: 'jazz', label: '爵士蓝调', subtitle: '咖啡馆 · 午夜黑胶氛围', queryType: 'tag', tag: 'jazz' },
  { id: 'electronic', label: '电子舞曲', subtitle: 'House · Synthwave · EDM', queryType: 'tag', tag: 'electronic' },
  { id: 'rock', label: '摇滚经典', subtitle: '独立摇滚 · 经典金曲', queryType: 'tag', tag: 'rock' },
  { id: 'ambient', label: '助眠白噪音', subtitle: '冥想 · 环境音 · 夜晚放松', queryType: 'tag', tag: 'ambient' },
]

export const AUDIUS_GENRES = [
  { id: '', label: '全部热门' },
  { id: 'Pop', label: '流行 Pop' },
  { id: 'Electronic', label: '电子 Electronic' },
  { id: 'Hip-Hop/Rap', label: '说唱 Hip-Hop' },
  { id: 'R&B/Soul', label: 'R&B / 灵魂' },
  { id: 'Rock', label: '摇滚 Rock' },
  { id: 'Ambient', label: '氛围 Ambient' },
  { id: 'Jazz', label: '爵士 Jazz' },
  { id: 'Classical', label: '古典 Classical' },
  { id: 'Acoustic', label: '原声 Acoustic' },
]

export const ARCHIVE_COLLECTIONS = [
  { id: 'netlabels', label: '独立厂牌 CC 音乐', query: 'collection:netlabels' },
  { id: 'etree', label: 'Live 现场演唱会', query: 'collection:etree' },
  { id: 'audio_music', label: '公版与开放音乐', query: 'collection:audio_music' },
  { id: '78rpm', label: '经典黑胶档案', query: 'collection:78rpm' },
]

interface AudiusRawTrack {
  id: string
  title: string
  genre?: string
  duration?: number
  play_count?: number
  is_streamable?: boolean
  is_stream_gated?: boolean
  artwork?: {
    '150x150'?: string
    '480x480'?: string
    '1000x1000'?: string
  }
  user?: {
    name?: string
    handle?: string
  }
  tags?: string
}

function mapAudiusTrack(raw: AudiusRawTrack): Track {
  const artwork =
    raw.artwork?.['480x480'] || raw.artwork?.['150x150'] || raw.artwork?.['1000x1000'] || DEFAULT_COVER
  const tags = raw.tags
    ? raw.tags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4)
    : undefined

  return {
    id: `audius:${raw.id}`,
    title: raw.title?.trim() || '未命名曲目',
    artist: raw.user?.name?.trim() || raw.user?.handle || '独立音乐人',
    album: raw.genre ? `${raw.genre} · Audius` : 'Audius 开放曲库',
    duration: Math.max(0, Math.round(raw.duration || 0)),
    artwork,
    streamUrl: `${AUDIUS_API}/tracks/${encodeURIComponent(raw.id)}/stream?app_name=${APP_NAME}`,
    source: 'audius',
    isLive: false,
    genre: raw.genre || 'Music',
    tags,
    playCount: raw.play_count || 0,
    format: 'MP3 320k',
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchAudiusTrending(genre = '', limit = 30): Promise<Track[]> {
  const params = new URLSearchParams({
    app_name: APP_NAME,
    limit: String(limit),
    time: 'week',
  })
  if (genre) params.set('genre', genre)

  const json = await fetchJsonWithTimeout<{ data?: AudiusRawTrack[] }>(
    `${AUDIUS_API}/tracks/trending?${params.toString()}`
  )
  return (json.data || [])
    .filter((t) => t.id && t.is_streamable !== false && !t.is_stream_gated)
    .map(mapAudiusTrack)
}

export async function fetchAudiusUnderground(limit = 18): Promise<Track[]> {
  const params = new URLSearchParams({
    app_name: APP_NAME,
    limit: String(limit),
  })
  const json = await fetchJsonWithTimeout<{ data?: AudiusRawTrack[] }>(
    `${AUDIUS_API}/tracks/trending/underground?${params.toString()}`
  )
  return (json.data || [])
    .filter((t) => t.id && t.is_streamable !== false && !t.is_stream_gated)
    .map(mapAudiusTrack)
}

export async function searchAudiusTracks(query: string, limit = 30): Promise<Track[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  const params = new URLSearchParams({
    app_name: APP_NAME,
    query: trimmed,
    limit: String(limit),
  })
  const json = await fetchJsonWithTimeout<{ data?: AudiusRawTrack[] }>(
    `${AUDIUS_API}/tracks/search?${params.toString()}`
  )
  return (json.data || [])
    .filter((t) => t.id && t.is_streamable !== false && !t.is_stream_gated)
    .map(mapAudiusTrack)
}

interface RadioRawStation {
  stationuuid: string
  name: string
  url_resolved?: string
  url?: string
  favicon?: string
  tags?: string
  country?: string
  countrycode?: string
  bitrate?: number
  codec?: string
  votes?: number
}

function mapRadioStation(raw: RadioRawStation): Track {
  const streamUrl = (raw.url_resolved || raw.url || '').trim()
  const tags = raw.tags
    ? raw.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 4)
    : []

  return {
    id: `radio:${raw.stationuuid}`,
    title: raw.name?.trim() || '在线音乐电台',
    artist: [raw.country || '全球电台', raw.codec ? raw.codec.toUpperCase() : 'LIVE']
      .filter(Boolean)
      .join(' · '),
    album: tags.slice(0, 2).join(' / ') || '实时流媒体电台',
    duration: 0,
    artwork: raw.favicon && raw.favicon.startsWith('http') ? raw.favicon : DEFAULT_COVER,
    streamUrl,
    source: 'radio',
    isLive: true,
    tags,
    bitrate: raw.bitrate || undefined,
    codec: raw.codec || undefined,
    country: raw.country || undefined,
    playCount: raw.votes || 0,
    format: raw.bitrate ? `${raw.codec || 'STREAM'} ${raw.bitrate}k` : 'LIVE',
  }
}

async function fetchRadioFromMirrors(pathAndQuery: string): Promise<RadioRawStation[]> {
  let lastError: unknown
  for (const mirror of RADIO_MIRRORS) {
    try {
      const data = await fetchJsonWithTimeout<RadioRawStation[]>(`${mirror}${pathAndQuery}`, 8000)
      if (Array.isArray(data)) {
        return data
      }
    } catch (err) {
      lastError = err
    }
  }
  throw lastError || new Error('电台服务暂时不可用')
}

function dedupeAndFilterStations(rawList: RadioRawStation[], limit: number): Track[] {
  const seen = new Set<string>()
  const clean: Track[] = []

  for (const st of rawList) {
    const url = (st.url_resolved || st.url || '').trim()
    if (!url || !url.startsWith('http')) continue
    if (url.endsWith('.m3u8') || url.endsWith('.pls') || url.endsWith('.m3u')) continue
    const key = st.stationuuid || url
    if (seen.has(key)) continue
    seen.add(key)
    clean.push(mapRadioStation(st))
    if (clean.length >= limit) break
  }

  return clean
}

export async function fetchRadioByCategory(categoryId: string, limit = 30): Promise<Track[]> {
  const category = RADIO_CATEGORIES.find((c) => c.id === categoryId) || RADIO_CATEGORIES[0]
  if (category.queryType === 'chinese') {
    const [byTag, byCountry] = await Promise.allSettled([
      fetchRadioFromMirrors(
        `/json/stations/search?tag=chinese&limit=${limit}&order=votes&reverse=true&hidebroken=true`
      ),
      fetchRadioFromMirrors(
        `/json/stations/search?language=chinese&limit=${limit}&order=votes&reverse=true&hidebroken=true`
      ),
    ])
    const combined: RadioRawStation[] = [
      ...(byTag.status === 'fulfilled' ? byTag.value : []),
      ...(byCountry.status === 'fulfilled' ? byCountry.value : []),
    ]
    return dedupeAndFilterStations(combined, limit)
  }

  const raw = await fetchRadioFromMirrors(
    `/json/stations/bytag/${encodeURIComponent(category.tag)}?limit=${limit + 15}&order=votes&reverse=true&hidebroken=true`
  )
  return dedupeAndFilterStations(raw, limit)
}

export async function searchRadioStations(query: string, limit = 24): Promise<Track[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  const raw = await fetchRadioFromMirrors(
    `/json/stations/search?name=${encodeURIComponent(trimmed)}&limit=${limit + 10}&order=votes&reverse=true&hidebroken=true`
  )
  return dedupeAndFilterStations(raw, limit)
}

interface ArchiveDoc {
  identifier: string
  title?: string | string[]
  creator?: string | string[]
  downloads?: number
  subject?: string | string[]
}

function toText(val?: string | string[], fallback = ''): string {
  if (!val) return fallback
  return Array.isArray(val) ? val[0] || fallback : val
}

function mapArchiveDoc(doc: ArchiveDoc): Track {
  const title = toText(doc.title, doc.identifier)
  const artist = toText(doc.creator, 'Internet Archive 开放曲库')
  return {
    id: `archive:${doc.identifier}`,
    title,
    artist,
    album: 'Internet Archive 开放音频',
    duration: 0,
    artwork: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
    streamUrl: '',
    source: 'archive',
    isLive: false,
    playCount: doc.downloads || 0,
    archiveIdentifier: doc.identifier,
    format: 'CC / 开放档案',
  }
}

export async function fetchArchiveCollection(collectionId = 'netlabels', limit = 20): Promise<Track[]> {
  const col = ARCHIVE_COLLECTIONS.find((c) => c.id === collectionId) || ARCHIVE_COLLECTIONS[0]
  const q = `mediatype:audio AND ${col.query} AND format:("VBR MP3" OR "MP3" OR "Ogg Vorbis")`
  const url =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}` +
    `&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=downloads` +
    `&sort[]=downloads+desc&rows=${limit}&output=json`

  const json = await fetchJsonWithTimeout<{ response?: { docs?: ArchiveDoc[] } }>(url, 12000)
  return (json.response?.docs || []).map(mapArchiveDoc)
}

export async function searchArchiveMusic(query: string, limit = 20): Promise<Track[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  const safe = trimmed.replace(/["\\]/g, ' ')
  const q = `mediatype:audio AND (collection:netlabels OR collection:audio_music OR collection:etree OR collection:78rpm) AND (${safe}) AND format:("VBR MP3" OR "MP3")`
  const url =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}` +
    `&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=downloads` +
    `&sort[]=downloads+desc&rows=${limit}&output=json`

  const json = await fetchJsonWithTimeout<{ response?: { docs?: ArchiveDoc[] } }>(url, 12000)
  return (json.response?.docs || []).map(mapArchiveDoc)
}

interface ArchiveMetadataFile {
  name: string
  format?: string
  title?: string
  creator?: string
  length?: string
}

const archiveTrackCache = new Map<string, Track[]>()

function parseDurationString(len?: string): number {
  if (!len) return 0
  if (len.includes(':')) {
    const parts = len.split(':').map((p) => Number.parseFloat(p) || 0)
    if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1])
    if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2])
  }
  return Math.round(Number.parseFloat(len) || 0)
}

export async function resolveArchiveTracks(baseTrack: Track): Promise<Track[]> {
  const identifier = baseTrack.archiveIdentifier
  if (!identifier) return [baseTrack]

  const cached = archiveTrackCache.get(identifier)
  if (cached && cached.length > 0) return cached

  const meta = await fetchJsonWithTimeout<{
    files?: ArchiveMetadataFile[]
    metadata?: { title?: string; creator?: string }
  }>(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, 12000)

  const files = meta.files || []
  const audioFiles = files.filter((f) => {
    const lower = f.name.toLowerCase()
    return (
      (lower.endsWith('.mp3') || lower.endsWith('.ogg') || lower.endsWith('.flac')) &&
      !lower.includes('_64kb.mp3')
    )
  })

  const mp3Preferred = audioFiles.filter((f) => f.name.toLowerCase().endsWith('.mp3'))
  const chosen = (mp3Preferred.length > 0 ? mp3Preferred : audioFiles).slice(0, 30)

  if (chosen.length === 0) {
    throw new Error('该开放档案中未找到可直接串流播放的 MP3/OGG 音频')
  }

  const albumTitle = toText(meta.metadata?.title, baseTrack.title)
  const albumArtist = toText(meta.metadata?.creator, baseTrack.artist)

  const resolved: Track[] = chosen.map((file, idx) => {
    const cleanFileTitle = file.title?.trim() || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
    return {
      ...baseTrack,
      id: `archive:${identifier}:${idx}`,
      title: chosen.length === 1 ? albumTitle : cleanFileTitle,
      artist: file.creator?.trim() || albumArtist,
      album: albumTitle,
      duration: parseDurationString(file.length),
      streamUrl: `https://archive.org/download/${encodeURIComponent(identifier)}/${file.name
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`,
      format: file.format || 'MP3',
    }
  })

  archiveTrackCache.set(identifier, resolved)
  return resolved
}
