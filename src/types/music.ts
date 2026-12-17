export type TrackSource = 'audius' | 'archive' | 'radio' | 'local'

export type PlayMode = 'order' | 'repeat-one' | 'shuffle'

export type ThemeMode = 'dark' | 'light'

export interface Track {
  id: string
  title: string
  artist: string
  album?: string
  duration: number
  artwork?: string
  streamUrl: string
  source: TrackSource
  isLive?: boolean
  genre?: string
  tags?: string[]
  bitrate?: number
  codec?: string
  country?: string
  playCount?: number
  archiveIdentifier?: string
  filePath?: string
  lrcText?: string
  format?: string
  addedAt?: number
}

export interface LyricLine {
  time: number
  text: string
}

export interface LyricsResult {
  synced: LyricLine[]
  plain: string | null
  source: 'local' | 'lrclib' | 'none'
}

export interface Playlist {
  id: string
  name: string
  description?: string
  tracks: Track[]
  createdAt: number
  cover?: string
}

export interface EqPreset {
  id: string
  name: string
  gains: number[]
}

export interface EqState {
  enabled: boolean
  preset: string
  preamp: number
  gains: number[]
}

export interface SleepTimerState {
  mode: 'off' | 'minutes' | 'end-of-track'
  endsAt: number | null
  remainingSec: number
}

export interface PersistedStore {
  favorites: Track[]
  playlists: Playlist[]
  history: Track[]
  localFolders: string[]
  localTracks: Track[]
  eq: EqState
  theme: ThemeMode
  volume: number
  playMode: PlayMode
}

export interface DesktopBridge {
  platform: string
  isElectron: boolean
  window: {
    minimize: () => Promise<void>
    toggleMaximize: () => Promise<boolean>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
    onMaximizedChange: (cb: (maximized: boolean) => void) => () => void
  }
  local: {
    pickAudioFiles: () => Promise<
      Array<{
        id: string
        title: string
        artist: string
        album: string
        duration: number
        filePath: string
        streamUrl: string
        artwork?: string
        lrcText?: string
        format?: string
        bitrate?: number
      }>
    >
    pickMusicFolder: () => Promise<{
      folder: string | null
      tracks: Array<{
        id: string
        title: string
        artist: string
        album: string
        duration: number
        filePath: string
        streamUrl: string
        artwork?: string
        lrcText?: string
        format?: string
        bitrate?: number
      }>
    }>
    rescanFolder: (folderPath: string) => Promise<
      Array<{
        id: string
        title: string
        artist: string
        album: string
        duration: number
        filePath: string
        streamUrl: string
        artwork?: string
        lrcText?: string
        format?: string
        bitrate?: number
      }>
    >
    pickLrcFile: () => Promise<string | null>
  }
  store: {
    load: () => Promise<Partial<PersistedStore> | null>
    save: (data: PersistedStore) => Promise<boolean>
  }
  media: {
    onCommand: (cb: (command: 'toggle-play' | 'next-track' | 'prev-track') => void) => () => void
  }
}

declare global {
  interface Window {
    soundwaveDesktop?: DesktopBridge
  }
}
