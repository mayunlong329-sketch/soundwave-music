import { parseBlob } from 'music-metadata'
import type { Track } from '../types/music'
import { DEFAULT_COVER } from './musicApis'

const AUDIO_EXT_RE = /\.(mp3|flac|wav|ogg|m4a|aac|opus|webm|wma)$/i

export async function parseBrowserAudioFiles(files: FileList | File[]): Promise<Track[]> {
  const fileArray = Array.from(files)
  const lrcMap = new Map<string, string>()

  for (const file of fileArray) {
    if (file.name.toLowerCase().endsWith('.lrc')) {
      const base = file.name.replace(/\.lrc$/i, '').toLowerCase()
      try {
        lrcMap.set(base, await file.text())
      } catch {
        // ignore unreadable lrc
      }
    }
  }

  const tracks: Track[] = []

  for (const file of fileArray) {
    if (!AUDIO_EXT_RE.test(file.name) && !file.type.startsWith('audio/')) continue

    const baseName = file.name.replace(/\.[^.]+$/, '')
    const ext = (file.name.split('.').pop() || 'AUDIO').toUpperCase()
    let title = baseName
    let artist = '本地曲目'
    let album = '本地导入'
    let duration = 0
    let artwork = DEFAULT_COVER
    let bitrate: number | undefined

    if (baseName.includes(' - ')) {
      const [maybeArtist, ...rest] = baseName.split(' - ')
      if (maybeArtist.trim() && rest.join(' - ').trim()) {
        artist = maybeArtist.trim()
        title = rest.join(' - ').trim()
      }
    }

    try {
      const meta = await parseBlob(file, { duration: true })
      if (meta.common.title) title = meta.common.title
      if (meta.common.artist) artist = meta.common.artist
      if (meta.common.album) album = meta.common.album
      if (meta.format.duration) duration = Math.round(meta.format.duration)
      if (meta.format.bitrate) bitrate = Math.round(meta.format.bitrate / 1000)

      const picture = meta.common.picture?.[0]
      if (picture && picture.data.length > 0) {
        const blob = new Blob([new Uint8Array(picture.data)], {
          type: picture.format || 'image/jpeg',
        })
        artwork = URL.createObjectURL(blob)
      }
    } catch {
      // Fallback to filename metadata
    }

    const streamUrl = URL.createObjectURL(file)
    const lrcText = lrcMap.get(baseName.toLowerCase())

    tracks.push({
      id: `local-blob:${file.name}:${file.size}:${file.lastModified}`,
      title,
      artist,
      album,
      duration,
      artwork,
      streamUrl,
      source: 'local',
      isLive: false,
      lrcText,
      format: ext,
      bitrate,
      addedAt: Date.now(),
    })
  }

  return tracks
}
