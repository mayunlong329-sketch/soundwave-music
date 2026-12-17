import type { LyricLine, LyricsResult, Track } from '../types/music'

const lyricsCache = new Map<string, LyricsResult>()

const TIMESTAMP_REGEX = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g

export function parseLrc(raw: string): LyricLine[] {
  if (!raw || !raw.trim()) return []

  let offsetMs = 0
  const lines: LyricLine[] = []

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue

    const offsetMatch = /^\[offset:\s*([+-]?\d+)\s*\]$/i.exec(line)
    if (offsetMatch) {
      offsetMs = Number.parseInt(offsetMatch[1], 10) || 0
      continue
    }

    const timestamps: number[] = []
    let match: RegExpExecArray | null
    TIMESTAMP_REGEX.lastIndex = 0

    while ((match = TIMESTAMP_REGEX.exec(line)) !== null) {
      const min = Number.parseInt(match[1], 10)
      const sec = Number.parseInt(match[2], 10)
      const fracStr = match[3] || '0'
      const frac =
        fracStr.length === 3
          ? Number.parseInt(fracStr, 10) / 1000
          : fracStr.length === 2
            ? Number.parseInt(fracStr, 10) / 100
            : Number.parseInt(fracStr, 10) / 10
      timestamps.push(min * 60 + sec + frac)
    }

    if (timestamps.length === 0) continue

    const text = line.replace(TIMESTAMP_REGEX, '').trim()
    if (!text) continue

    for (const time of timestamps) {
      lines.push({
        time: Math.max(0, time - offsetMs / 1000),
        text,
      })
    }
  }

  return lines.sort((a, b) => a.time - b.time)
}

function cleanQueryTitle(title: string): string {
  return title
    .replace(/\((official|lyric|audio|video|visualizer|feat\.?|ft\.?|remix|prod\.?)[^)]*\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

interface LrcLibItem {
  id: number
  trackName?: string
  artistName?: string
  syncedLyrics?: string
  plainLyrics?: string
}

export async function fetchLyricsForTrack(track: Track): Promise<LyricsResult> {
  if (track.lrcText) {
    const parsed = parseLrc(track.lrcText)
    return {
      synced: parsed,
      plain: parsed.length === 0 ? track.lrcText : null,
      source: 'local',
    }
  }

  if (track.isLive) {
    return { synced: [], plain: null, source: 'none' }
  }

  const cached = lyricsCache.get(track.id)
  if (cached) return cached

  const cleanTitle = cleanQueryTitle(track.title)
  const cleanArtist = track.artist.replace(/^@/, '').trim()

  try {
    const exactParams = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
    })
    const exactRes = await fetch(`https://lrclib.net/api/get?${exactParams.toString()}`)
    if (exactRes.ok) {
      const data = (await exactRes.json()) as LrcLibItem
      const synced = data.syncedLyrics ? parseLrc(data.syncedLyrics) : []
      if (synced.length > 0 || data.plainLyrics) {
        const result: LyricsResult = {
          synced,
          plain: data.plainLyrics || null,
          source: 'lrclib',
        }
        lyricsCache.set(track.id, result)
        return result
      }
    }
  } catch {
    // Fall through to fuzzy search
  }

  try {
    const query = `${cleanTitle} ${cleanArtist}`.trim()
    const searchRes = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`
    )
    if (searchRes.ok) {
      const items = (await searchRes.json()) as LrcLibItem[]
      const withSynced = items.find((it) => it.syncedLyrics && it.syncedLyrics.trim().length > 0)
      const best = withSynced || items.find((it) => it.plainLyrics && it.plainLyrics.trim().length > 0)
      if (best) {
        const result: LyricsResult = {
          synced: best.syncedLyrics ? parseLrc(best.syncedLyrics) : [],
          plain: best.plainLyrics || null,
          source: 'lrclib',
        }
        lyricsCache.set(track.id, result)
        return result
      }
    }
  } catch {
    // Network unavailable or no match
  }

  const empty: LyricsResult = { synced: [], plain: null, source: 'none' }
  lyricsCache.set(track.id, empty)
  return empty
}
