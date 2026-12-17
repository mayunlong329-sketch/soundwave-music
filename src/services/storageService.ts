import type { EqPreset, PersistedStore } from '../types/music'

const STORAGE_KEY = 'soundwave_desktop_store_v1'

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]

export const EQ_LABELS = ['32', '64', '125', '250', '500', '1K', '2K', '4K', '8K', '16K']

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: '监听平坦', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'pop', name: '流行音乐', gains: [-1, 2, 4, 3, 0, -1, 1, 3, 4, 2] },
  { id: 'bass', name: '重低音增强', gains: [7, 6, 4, 2, 0, -1, 0, 1, 2, 2] },
  { id: 'vocal', name: '清晰人声', gains: [-3, -2, -1, 2, 5, 5, 4, 2, 0, -1] },
  { id: 'rock', name: '摇滚现场', gains: [5, 4, 2, 0, -2, 0, 3, 4, 5, 4] },
  { id: 'classical', name: '古典交响', gains: [3, 2, 1, 0, 0, 0, 1, 2, 4, 4] },
  { id: 'electronic', name: '电子舞曲', gains: [5, 4, 2, 0, -1, 2, 3, 4, 5, 5] },
  { id: 'late-night', name: '深夜柔和', gains: [2, 1, 0, -1, -1, 0, -1, -2, -3, -4] },
]

export const DEFAULT_STORE: PersistedStore = {
  favorites: [],
  playlists: [
    {
      id: 'pl-focus',
      name: '专注工作 · 氛围歌单',
      description: '随时把喜欢的曲目与电台收藏到这里',
      tracks: [],
      createdAt: Date.now(),
    },
  ],
  history: [],
  localFolders: [],
  localTracks: [],
  eq: {
    enabled: true,
    preset: 'flat',
    preamp: 0,
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  theme: 'dark',
  volume: 0.82,
  playMode: 'order',
}

export async function loadPersistedStore(): Promise<PersistedStore> {
  try {
    let raw: Partial<PersistedStore> | null = null
    if (window.soundwaveDesktop?.store) {
      raw = await window.soundwaveDesktop.store.load()
    } else {
      const str = localStorage.getItem(STORAGE_KEY)
      if (str) raw = JSON.parse(str) as Partial<PersistedStore>
    }

    if (!raw) return DEFAULT_STORE

    // Filter out ephemeral blob: URLs from previous web sessions
    const filterValidTracks = (tracks?: PersistedStore['favorites']) =>
      (tracks || []).filter((t) => !t.streamUrl.startsWith('blob:'))

    return {
      ...DEFAULT_STORE,
      ...raw,
      favorites: filterValidTracks(raw.favorites),
      history: filterValidTracks(raw.history),
      localTracks: filterValidTracks(raw.localTracks),
      playlists: (raw.playlists || DEFAULT_STORE.playlists).map((pl) => ({
        ...pl,
        tracks: filterValidTracks(pl.tracks),
      })),
      eq: {
        ...DEFAULT_STORE.eq,
        ...(raw.eq || {}),
        gains:
          Array.isArray(raw.eq?.gains) && raw.eq.gains.length === 10
            ? raw.eq.gains
            : DEFAULT_STORE.eq.gains,
      },
    }
  } catch {
    return DEFAULT_STORE
  }
}

export async function savePersistedStore(store: PersistedStore): Promise<void> {
  const serializable: PersistedStore = {
    ...store,
    favorites: store.favorites.filter((t) => !t.streamUrl.startsWith('blob:')),
    history: store.history.filter((t) => !t.streamUrl.startsWith('blob:')).slice(0, 80),
    localTracks: store.localTracks.filter((t) => !t.streamUrl.startsWith('blob:')),
    playlists: store.playlists.map((pl) => ({
      ...pl,
      tracks: pl.tracks.filter((t) => !t.streamUrl.startsWith('blob:')),
    })),
  }

  try {
    if (window.soundwaveDesktop?.store) {
      await window.soundwaveDesktop.store.save(serializable)
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable))
    }
  } catch {
    // Ignore quota errors
  }
}
