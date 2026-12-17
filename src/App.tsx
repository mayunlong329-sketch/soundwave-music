import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Archive,
  Download,
  FolderPlus,
  Heart,
  Play,
  Radio,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react'
import { EqualizerModal } from './components/EqualizerModal'
import { ImmersivePlayer } from './components/ImmersivePlayer'
import { PlayerBar } from './components/PlayerBar'
import { PlaylistModal } from './components/PlaylistModal'
import { QueueDrawer } from './components/QueueDrawer'
import { Sidebar, type NavView } from './components/Sidebar'
import { SleepTimerModal } from './components/SleepTimerModal'
import { TitleBar } from './components/TitleBar'
import { TrackList } from './components/TrackList'
import { SoundWaveAudioEngine, type EnginePlaybackState } from './engine/audioEngine'
import { parseBrowserAudioFiles } from './services/localBrowserFiles'
import { fetchLyricsForTrack, parseLrc } from './services/lyricsService'
import {
  ARCHIVE_COLLECTIONS,
  AUDIUS_GENRES,
  DEFAULT_COVER,
  RADIO_CATEGORIES,
  fetchArchiveCollection,
  fetchAudiusTrending,
  fetchAudiusUnderground,
  fetchRadioByCategory,
  resolveArchiveTracks,
  searchArchiveMusic,
  searchAudiusTracks,
  searchRadioStations,
} from './services/musicApis'
import { DEFAULT_STORE, loadPersistedStore, savePersistedStore } from './services/storageService'
import type {
  EqState,
  LyricsResult,
  PersistedStore,
  PlayMode,
  Playlist,
  SleepTimerState,
  Track,
} from './types/music'
import { formatPlayCount } from './utils/format'

const EMPTY_LYRICS: LyricsResult = { synced: [], plain: null, source: 'none' }

export function App() {
  // Persisted user library & preferences
  const [storeLoaded, setStoreLoaded] = useState(false)
  const [store, setStore] = useState<PersistedStore>(DEFAULT_STORE)

  // Navigation & content states
  const [activeView, setActiveView] = useState<NavView>('discover')
  const [audiusGenre, setAudiusGenre] = useState('')
  const [trendingTracks, setTrendingTracks] = useState<Track[]>([])
  const [undergroundTracks, setUndergroundTracks] = useState<Track[]>([])
  const [discoverLoading, setDiscoverLoading] = useState(true)
  const [discoverError, setDiscoverError] = useState<string | null>(null)

  const [radioCategory, setRadioCategory] = useState('chinese')
  const [radioStations, setRadioStations] = useState<Track[]>([])
  const [radioLoading, setRadioLoading] = useState(false)
  const [radioError, setRadioError] = useState<string | null>(null)

  const [archiveCollection, setArchiveCollection] = useState('netlabels')
  const [archiveAlbums, setArchiveAlbums] = useState<Track[]>([])
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [archiveError, setArchiveError] = useState<string | null>(null)
  const [expandedArchive, setExpandedArchive] = useState<{
    album: Track
    tracks: Track[]
  } | null>(null)
  const [resolvingArchiveId, setResolvingArchiveId] = useState<string | null>(null)

  // Global search
  const [searchQuery, setSearchQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [searchTab, setSearchTab] = useState<'all' | 'audius' | 'radio' | 'archive' | 'local'>('all')
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchResults, setSearchResults] = useState<{
    audius: Track[]
    radio: Track[]
    archive: Track[]
  }>({ audius: [], radio: [], archive: [] })

  // Audio playback state
  const engineRef = useRef<SoundWaveAudioEngine | null>(null)
  const [queue, setQueue] = useState<Track[]>([])
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null)
  const [playbackState, setPlaybackState] = useState<EnginePlaybackState>('idle')
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  // Lyrics state
  const [lyrics, setLyrics] = useState<LyricsResult>(EMPTY_LYRICS)
  const [lyricsLoading, setLyricsLoading] = useState(false)

  // Overlays & Modals
  const [immersiveOpen, setImmersiveOpen] = useState(false)
  const [eqOpen, setEqOpen] = useState(false)
  const [timerOpen, setTimerOpen] = useState(false)
  const [queueOpen, setQueueOpen] = useState(false)
  const [playlistModal, setPlaylistModal] = useState<{
    mode: 'create' | 'pick'
    track: Track | null
  } | null>(null)

  // Sleep timer
  const [sleepTimer, setSleepTimer] = useState<SleepTimerState>({
    mode: 'off',
    endsAt: null,
    remainingSec: 0,
  })
  const sleepTimerRef = useRef<SleepTimerState>(sleepTimer)
  sleepTimerRef.current = sleepTimer

  // Drag & drop + toast
  const [draggingFiles, setDraggingFiles] = useState(false)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null)
  const hiddenLrcInputRef = useRef<HTMLInputElement | null>(null)
  const hiddenImportJsonRef = useRef<HTMLInputElement | null>(null)

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200)
  }, [])

  // Refs for latest state inside audio callbacks
  const queueRef = useRef<Track[]>(queue)
  queueRef.current = queue
  const currentTrackRef = useRef<Track | null>(currentTrack)
  currentTrackRef.current = currentTrack
  const playModeRef = useRef<PlayMode>(store.playMode)
  playModeRef.current = store.playMode

  // Load persisted store on mount
  useEffect(() => {
    void loadPersistedStore().then((loaded) => {
      setStore(loaded)
      setStoreLoaded(true)
      document.documentElement.setAttribute('data-theme', loaded.theme)
    })
  }, [])

  // Save store whenever it updates (after initial load)
  useEffect(() => {
    if (!storeLoaded) return
    document.documentElement.setAttribute('data-theme', store.theme)
    const id = window.setTimeout(() => {
      void savePersistedStore(store)
    }, 300)
    return () => window.clearTimeout(id)
  }, [store, storeLoaded])

  // Record history helper
  const pushHistory = useCallback((track: Track) => {
    setStore((prev) => ({
      ...prev,
      history: [track, ...prev.history.filter((t) => t.id !== track.id)].slice(0, 60),
    }))
  }, [])

  // Core playTrack handler (resolves Internet Archive lazily if needed)
  const playTrackNow = useCallback(
    async (track: Track, list?: Track[]) => {
      let targetTrack = track
      let targetQueue = list

      if (track.source === 'archive' && !track.streamUrl && track.archiveIdentifier) {
        setResolvingArchiveId(track.id)
        try {
          const resolved = await resolveArchiveTracks(track)
          setExpandedArchive({ album: track, tracks: resolved })
          targetTrack = resolved[0]
          targetQueue = resolved
          showToast(`已解析开放专辑《${track.title}》共 ${resolved.length} 首曲目`)
        } catch (err) {
          showToast(err instanceof Error ? err.message : '无法解析该开放档案的音频文件')
          return
        } finally {
          setResolvingArchiveId(null)
        }
      }

      if (targetQueue && targetQueue.length > 0) {
        setQueue(targetQueue)
      } else if (!queueRef.current.some((t) => t.id === targetTrack.id)) {
        setQueue((prev) => [targetTrack, ...prev])
      }

      setCurrentTrack(targetTrack)
      setCurrentTime(0)
      setDuration(targetTrack.duration || 0)
      pushHistory(targetTrack)

      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: targetTrack.title,
          artist: targetTrack.artist,
          album: targetTrack.album || '声浪音乐 SoundWave',
          artwork: targetTrack.artwork ? [{ src: targetTrack.artwork }] : undefined,
        })
      }

      if (engineRef.current && targetTrack.streamUrl) {
        await engineRef.current.loadAndPlay(targetTrack.streamUrl, Boolean(targetTrack.isLive))
      }
    },
    [pushHistory, showToast]
  )

  const handleNext = useCallback(() => {
    const q = queueRef.current
    const cur = currentTrackRef.current
    if (q.length === 0) return

    if (playModeRef.current === 'shuffle' && q.length > 1) {
      const candidates = q.filter((t) => t.id !== cur?.id)
      const pick = candidates[Math.floor(Math.random() * candidates.length)]
      if (pick) void playTrackNow(pick)
      return
    }

    const idx = cur ? q.findIndex((t) => t.id === cur.id) : -1
    const nextIdx = (idx + 1) % q.length
    void playTrackNow(q[nextIdx])
  }, [playTrackNow])

  const handlePrev = useCallback(() => {
    const q = queueRef.current
    const cur = currentTrackRef.current
    if (q.length === 0) return

    const idx = cur ? q.findIndex((t) => t.id === cur.id) : 0
    const prevIdx = (idx - 1 + q.length) % q.length
    void playTrackNow(q[prevIdx])
  }, [playTrackNow])

  const handleTogglePlay = useCallback(() => {
    const engine = engineRef.current
    if (!engine || !currentTrackRef.current) return
    if (playbackState === 'playing') {
      engine.pause()
    } else {
      void engine.play()
    }
  }, [playbackState])

  // Initialize audio engine once
  useEffect(() => {
    const engine = new SoundWaveAudioEngine({
      onTimeUpdate: (time, dur) => {
        setCurrentTime(time)
        if (dur > 0) setDuration(dur)
      },
      onStateChange: (state) => {
        setPlaybackState(state)
      },
      onEnded: () => {
        if (sleepTimerRef.current.mode === 'end-of-track') {
          setSleepTimer({ mode: 'off', endsAt: null, remainingSec: 0 })
          setPlaybackState('paused')
          showToast('定时关闭：当前曲目已播完，已自动暂停')
          return
        }
        if (playModeRef.current === 'repeat-one' && currentTrackRef.current) {
          engine.seek(0)
          void engine.play()
          return
        }
        handleNext()
      },
      onError: (msg) => {
        showToast(msg)
      },
    })
    engineRef.current = engine
    return () => {
      engine.destroy()
      engineRef.current = null
    }
  }, [handleNext, showToast])

  // Sync volume & EQ to audio engine
  useEffect(() => {
    engineRef.current?.setVolume(store.volume)
  }, [store.volume])

  useEffect(() => {
    engineRef.current?.applyEq(store.eq)
  }, [store.eq])

  // Bind OS MediaSession & Electron global media keys
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => void engineRef.current?.play())
      navigator.mediaSession.setActionHandler('pause', () => engineRef.current?.pause())
      navigator.mediaSession.setActionHandler('previoustrack', handlePrev)
      navigator.mediaSession.setActionHandler('nexttrack', handleNext)
    }
    const unsub = window.soundwaveDesktop?.media.onCommand((cmd) => {
      if (cmd === 'toggle-play') handleTogglePlay()
      if (cmd === 'next-track') handleNext()
      if (cmd === 'prev-track') handlePrev()
    })
    return () => {
      unsub?.()
    }
  }, [handleNext, handlePrev, handleTogglePlay])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)

      if (e.key === 'Escape') {
        if (eqOpen) setEqOpen(false)
        else if (timerOpen) setTimerOpen(false)
        else if (playlistModal) setPlaylistModal(null)
        else if (queueOpen) setQueueOpen(false)
        else if (immersiveOpen) setImmersiveOpen(false)
        return
      }

      if (inField) return

      if (e.code === 'Space') {
        e.preventDefault()
        handleTogglePlay()
      } else if (e.key === 'ArrowRight' && currentTrackRef.current && !currentTrackRef.current.isLive) {
        engineRef.current?.seek(currentTime + 5)
      } else if (e.key === 'ArrowLeft' && currentTrackRef.current && !currentTrackRef.current.isLive) {
        engineRef.current?.seek(Math.max(0, currentTime - 5))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentTime, eqOpen, handleTogglePlay, immersiveOpen, playlistModal, queueOpen, timerOpen])

  // Sleep timer countdown ticker
  useEffect(() => {
    if (sleepTimer.mode !== 'minutes' || !sleepTimer.endsAt) return
    const tick = () => {
      const remain = Math.max(0, Math.ceil((sleepTimer.endsAt! - Date.now()) / 1000))
      if (remain <= 0) {
        setSleepTimer({ mode: 'off', endsAt: null, remainingSec: 0 })
        engineRef.current?.fadeOutAndPause(2200)
        showToast('定时关闭已到达，正在柔和淡出停止播放')
      } else {
        setSleepTimer((prev) => ({ ...prev, remainingSec: remain }))
      }
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [sleepTimer.mode, sleepTimer.endsAt, showToast])

  // Fetch lyrics when currentTrack changes
  const loadLyricsFor = useCallback((track: Track | null) => {
    if (!track) {
      setLyrics(EMPTY_LYRICS)
      return
    }
    setLyricsLoading(true)
    void fetchLyricsForTrack(track)
      .then(setLyrics)
      .finally(() => setLyricsLoading(false))
  }, [])

  useEffect(() => {
    loadLyricsFor(currentTrack)
  }, [currentTrack, loadLyricsFor])

  // Load Discover (Audius)
  const loadDiscover = useCallback(async (genre: string) => {
    setDiscoverLoading(true)
    setDiscoverError(null)
    try {
      const [trend, under] = await Promise.all([
        fetchAudiusTrending(genre, 28),
        genre ? Promise.resolve([]) : fetchAudiusUnderground(12),
      ])
      setTrendingTracks(trend)
      if (!genre) setUndergroundTracks(under)
    } catch {
      setDiscoverError('无法连接 Audius 开放曲库，请检查网络连接后点击重试')
    } finally {
      setDiscoverLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDiscover(audiusGenre)
  }, [audiusGenre, loadDiscover])

  // Load Radio stations when entering radio or switching category
  const loadRadio = useCallback(async (categoryId: string) => {
    setRadioLoading(true)
    setRadioError(null)
    try {
      const list = await fetchRadioByCategory(categoryId, 30)
      setRadioStations(list)
    } catch {
      setRadioError('全球电台服务响应超时，请稍后重试')
    } finally {
      setRadioLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeView === 'radio') {
      void loadRadio(radioCategory)
    }
  }, [activeView, radioCategory, loadRadio])

  // Load Internet Archive music
  const loadArchive = useCallback(async (collectionId: string) => {
    setArchiveLoading(true)
    setArchiveError(null)
    try {
      const items = await fetchArchiveCollection(collectionId, 24)
      setArchiveAlbums(items)
    } catch {
      setArchiveError('Internet Archive 开放曲库加载失败，请稍后重试')
    } finally {
      setArchiveLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeView === 'archive') {
      void loadArchive(archiveCollection)
    }
  }, [activeView, archiveCollection, loadArchive])

  // Unified global search
  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim()
    if (!trimmed) return
    setSubmittedQuery(trimmed)
    setActiveView('search')
    setSearchLoading(true)
    const [audiusRes, radioRes, archiveRes] = await Promise.allSettled([
      searchAudiusTracks(trimmed, 24),
      searchRadioStations(trimmed, 18),
      searchArchiveMusic(trimmed, 16),
    ])
    setSearchResults({
      audius: audiusRes.status === 'fulfilled' ? audiusRes.value : [],
      radio: radioRes.status === 'fulfilled' ? radioRes.value : [],
      archive: archiveRes.status === 'fulfilled' ? archiveRes.value : [],
    })
    setSearchLoading(false)
  }, [])

  // Local audio importing (Electron native + browser fallback)
  const mergeLocalTracks = useCallback(
    (incoming: Track[], folder?: string) => {
      if (incoming.length === 0) return
      setStore((prev) => {
        const existingMap = new Map(prev.localTracks.map((t) => [t.id, t]))
        for (const item of incoming) {
          existingMap.set(item.id, item)
        }
        const folders =
          folder && !prev.localFolders.includes(folder)
            ? [...prev.localFolders, folder]
            : prev.localFolders
        return {
          ...prev,
          localFolders: folders,
          localTracks: Array.from(existingMap.values()),
        }
      })
      showToast(`成功导入 ${incoming.length} 首本地音乐`)
    },
    [showToast]
  )

  const handleImportLocalFiles = useCallback(async () => {
    if (window.soundwaveDesktop?.local) {
      const scanned = await window.soundwaveDesktop.local.pickAudioFiles()
      const tracks: Track[] = scanned.map((s) => ({
        ...s,
        artwork: s.artwork || DEFAULT_COVER,
        source: 'local',
        isLive: false,
        addedAt: Date.now(),
      }))
      mergeLocalTracks(tracks)
      if (tracks.length > 0) setActiveView('local')
    } else {
      hiddenFileInputRef.current?.click()
    }
  }, [mergeLocalTracks])

  const handleImportMusicFolder = useCallback(async () => {
    if (window.soundwaveDesktop?.local) {
      showToast('正在扫描本地音乐文件夹与内嵌封面/歌词...')
      const res = await window.soundwaveDesktop.local.pickMusicFolder()
      if (!res.folder) return
      const tracks: Track[] = res.tracks.map((s) => ({
        ...s,
        artwork: s.artwork || DEFAULT_COVER,
        source: 'local',
        isLive: false,
        addedAt: Date.now(),
      }))
      mergeLocalTracks(tracks, res.folder)
      setActiveView('local')
    } else {
      hiddenFileInputRef.current?.click()
    }
  }, [mergeLocalTracks, showToast])

  const handleRescanFolders = useCallback(async () => {
    if (!window.soundwaveDesktop?.local || store.localFolders.length === 0) return
    showToast('正在重新扫描本地音乐目录...')
    const all: Track[] = []
    for (const folder of store.localFolders) {
      const scanned = await window.soundwaveDesktop.local.rescanFolder(folder)
      for (const s of scanned) {
        all.push({
          ...s,
          artwork: s.artwork || DEFAULT_COVER,
          source: 'local',
          isLive: false,
        })
      }
    }
    mergeLocalTracks(all)
  }, [mergeLocalTracks, showToast, store.localFolders])

  const handleBrowserFilesSelected = useCallback(
    async (files: FileList | File[]) => {
      const parsed = await parseBrowserAudioFiles(files)
      if (parsed.length === 0) {
        showToast('未检测到支持的音频文件 (MP3 / FLAC / WAV / OGG / M4A)')
        return
      }
      mergeLocalTracks(parsed)
      setActiveView('local')
    },
    [mergeLocalTracks, showToast]
  )

  // Import custom .lrc for currently playing track
  const applyCustomLrcText = useCallback(
    (rawText: string) => {
      const parsed = parseLrc(rawText)
      setLyrics({
        synced: parsed,
        plain: parsed.length === 0 ? rawText : null,
        source: 'local',
      })
      showToast(parsed.length > 0 ? `已载入 ${parsed.length} 行同步歌词` : '已载入纯文本歌词')
    },
    [showToast]
  )

  const handleImportLrc = useCallback(async () => {
    if (window.soundwaveDesktop?.local) {
      const text = await window.soundwaveDesktop.local.pickLrcFile()
      if (text) applyCustomLrcText(text)
    } else {
      hiddenLrcInputRef.current?.click()
    }
  }, [applyCustomLrcText])

  // Favorites & Playlists CRUD
  const favoriteIds = useMemo(() => new Set(store.favorites.map((t) => t.id)), [store.favorites])

  const handleToggleFavorite = useCallback(
    (track: Track) => {
      setStore((prev) => {
        const exists = prev.favorites.some((t) => t.id === track.id)
        showToast(exists ? `已取消收藏《${track.title}》` : `已收藏《${track.title}》`)
        return {
          ...prev,
          favorites: exists
            ? prev.favorites.filter((t) => t.id !== track.id)
            : [{ ...track, addedAt: Date.now() }, ...prev.favorites],
        }
      })
    },
    [showToast]
  )

  const handleCreatePlaylist = useCallback(
    (name: string, description: string, initialTrack?: Track | null) => {
      const newPl: Playlist = {
        id: `pl-${Date.now()}`,
        name,
        description,
        tracks: initialTrack ? [initialTrack] : [],
        createdAt: Date.now(),
        cover: initialTrack?.artwork,
      }
      setStore((prev) => ({
        ...prev,
        playlists: [...prev.playlists, newPl],
      }))
      showToast(`已创建歌单《${name}》`)
    },
    [showToast]
  )

  const handleAddTrackToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      setStore((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl
          if (pl.tracks.some((t) => t.id === track.id)) {
            showToast(`《${track.title}》已存在于歌单《${pl.name}》`)
            return pl
          }
          showToast(`已添加到歌单《${pl.name}》`)
          return {
            ...pl,
            cover: pl.cover || track.artwork,
            tracks: [...pl.tracks, track],
          }
        }),
      }))
    },
    [showToast]
  )

  const handleRemoveFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setStore((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) =>
        pl.id === playlistId ? { ...pl, tracks: pl.tracks.filter((t) => t.id !== trackId) } : pl
      ),
    }))
  }, [])

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      setStore((prev) => ({
        ...prev,
        playlists: prev.playlists.filter((pl) => pl.id !== playlistId),
      }))
      setActiveView('discover')
      showToast('已删除歌单')
    },
    [showToast]
  )

  const handleExportLibraryJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      favorites: store.favorites,
      playlists: store.playlists,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `soundwave-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('已导出收藏与歌单备份文件')
  }, [showToast, store.favorites, store.playlists])

  const handleImportLibraryJson = useCallback(
    async (file: File) => {
      try {
        const parsed = JSON.parse(await file.text()) as {
          favorites?: Track[]
          playlists?: Playlist[]
        }
        setStore((prev) => ({
          ...prev,
          favorites: Array.isArray(parsed.favorites) ? parsed.favorites : prev.favorites,
          playlists: Array.isArray(parsed.playlists) ? parsed.playlists : prev.playlists,
        }))
        showToast('已恢复歌单与收藏备份')
      } catch {
        showToast('备份文件格式无效')
      }
    },
    [showToast]
  )

  // Local search match
  const localSearchMatches = useMemo(() => {
    if (!submittedQuery) return []
    const q = submittedQuery.toLowerCase()
    return store.localTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album || '').toLowerCase().includes(q)
    )
  }, [store.localTracks, submittedQuery])

  const activePlaylist = useMemo(() => {
    if (!activeView.startsWith('playlist:')) return null
    const id = activeView.replace('playlist:', '')
    return store.playlists.find((p) => p.id === id) || null
  }, [activeView, store.playlists])

  const isPlaying = playbackState === 'playing'

  return (
    <div
      className="app-shell"
      onDragOver={(e) => {
        e.preventDefault()
        if (!draggingFiles) setDraggingFiles(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setDraggingFiles(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDraggingFiles(false)
        if (e.dataTransfer.files?.length > 0) {
          void handleBrowserFilesSelected(e.dataTransfer.files)
        }
      }}
    >
      {/* Hidden native inputs for web fallback & LRC/JSON import */}
      <input
        ref={hiddenFileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.flac,.wav,.ogg,.m4a,.aac,.lrc"
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files?.length) {
            void handleBrowserFilesSelected(e.target.files)
            e.target.value = ''
          }
        }}
      />
      <input
        ref={hiddenLrcInputRef}
        type="file"
        accept=".lrc,.txt"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) {
            void file.text().then(applyCustomLrcText)
            e.target.value = ''
          }
        }}
      />
      <input
        ref={hiddenImportJsonRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) {
            void handleImportLibraryJson(file)
            e.target.value = ''
          }
        }}
      />

      <TitleBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(q) => void runSearch(q)}
        theme={store.theme}
        onToggleTheme={() =>
          setStore((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        eqEnabled={store.eq.enabled}
        onOpenEq={() => setEqOpen(true)}
        sleepTimer={sleepTimer}
        onOpenTimer={() => setTimerOpen(true)}
        queueOpen={queueOpen}
        onToggleQueue={() => setQueueOpen((v) => !v)}
      />

      <div className="workspace-body">
        <Sidebar
          activeView={activeView}
          onNavigate={(v) => {
            setActiveView(v)
            setImmersiveOpen(false)
          }}
          favoritesCount={store.favorites.length}
          historyCount={store.history.length}
          localCount={store.localTracks.length}
          playlists={store.playlists}
          onCreatePlaylist={() => setPlaylistModal({ mode: 'create', track: null })}
          onQuickImportLocal={() => void handleImportLocalFiles()}
        />

        <main className="main-content">
          {/* 1. DISCOVER (AUDIUS) */}
          {activeView === 'discover' && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">发现免费正版音乐</h1>
                  <p className="page-subtitle">
                    聚合 Audius 全球独立创作者开放曲库，全曲免费高音质串流，无会员限制
                  </p>
                </div>
                <div className="header-actions">
                  {trendingTracks.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => void playTrackNow(trendingTracks[0], trendingTracks)}
                    >
                      <Play size={15} fill="currentColor" />
                      <span>播放全部热门</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void loadDiscover(audiusGenre)}
                  >
                    <RefreshCw size={14} />
                    <span>刷新</span>
                  </button>
                </div>
              </div>

              <div className="pill-strip" role="tablist" aria-label="流派筛选">
                {AUDIUS_GENRES.map((g) => (
                  <button
                    key={g.id || 'all'}
                    type="button"
                    className={`pill ${audiusGenre === g.id ? 'active' : ''}`}
                    onClick={() => setAudiusGenre(g.id)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {discoverLoading ? (
                <div className="state-box">
                  <div className="spinner" />
                  <span>正在连接 Audius 开放曲库...</span>
                </div>
              ) : discoverError ? (
                <div className="state-box">
                  <span>{discoverError}</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void loadDiscover(audiusGenre)}
                  >
                    重新加载
                  </button>
                </div>
              ) : (
                <>
                  {trendingTracks[0] && (
                    <div className="spotlight-banner">
                      <img
                        src={trendingTracks[0].artwork || DEFAULT_COVER}
                        alt={trendingTracks[0].title}
                        className="spotlight-cover"
                        onError={(e) => {
                          ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
                        }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="spotlight-kicker">WEEKLY TRENDING #01</div>
                        <h2 className="spotlight-title">{trendingTracks[0].title}</h2>
                        <div className="spotlight-meta">
                          {trendingTracks[0].artist}
                          {trendingTracks[0].genre ? ` · ${trendingTracks[0].genre}` : ''}
                          {trendingTracks[0].playCount
                            ? ` · ${formatPlayCount(trendingTracks[0].playCount)} 次播放`
                            : ''}
                        </div>
                        <div className="spotlight-cta">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => void playTrackNow(trendingTracks[0], trendingTracks)}
                          >
                            <Play size={14} fill="currentColor" />
                            <span>立即聆听</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleToggleFavorite(trendingTracks[0])}
                          >
                            <Heart
                              size={14}
                              fill={favoriteIds.has(trendingTracks[0].id) ? 'currentColor' : 'none'}
                            />
                            <span>{favoriteIds.has(trendingTracks[0].id) ? '已收藏' : '收藏'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="section-heading">
                    <h2>本周热门榜单</h2>
                    <span className="section-heading-sub">{trendingTracks.length} 首可免费播放</span>
                  </div>

                  <TrackList
                    tracks={trendingTracks}
                    currentTrackId={currentTrack?.id || null}
                    isPlaying={isPlaying}
                    favoriteIds={favoriteIds}
                    onPlayTrack={(t, list) => void playTrackNow(t, list)}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                  />

                  {undergroundTracks.length > 0 && !audiusGenre && (
                    <>
                      <div className="section-heading">
                        <h2>独立宝藏推荐</h2>
                        <span className="section-heading-sub">Underground Picks</span>
                      </div>
                      <div className="card-grid">
                        {undergroundTracks.map((track) => {
                          const active = currentTrack?.id === track.id
                          return (
                            <div
                              key={track.id}
                              className={`media-card ${active ? 'playing' : ''}`}
                              onClick={() => void playTrackNow(track, undergroundTracks)}
                            >
                              <div className="media-card-art-wrap">
                                <img
                                  src={track.artwork || DEFAULT_COVER}
                                  alt={track.title}
                                  className="media-card-art"
                                  loading="lazy"
                                  onError={(e) => {
                                    ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
                                  }}
                                />
                                <button
                                  type="button"
                                  className="media-card-play"
                                  aria-label={`播放 ${track.title}`}
                                >
                                  <Play size={16} fill="currentColor" style={{ marginLeft: 2 }} />
                                </button>
                              </div>
                              <div className="media-card-title" title={track.title}>
                                {track.title}
                              </div>
                              <div className="media-card-sub" title={track.artist}>
                                {track.artist}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          )}

          {/* 2. GLOBAL RADIO (RADIO BROWSER) */}
          {activeView === 'radio' && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">全球免费音乐电台</h1>
                  <p className="page-subtitle">
                    基于 Radio Browser 开放网络，收录华语流行、Lo-Fi 专注、轻音乐与全球 24 小时直播频道
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void loadRadio(radioCategory)}
                >
                  <RefreshCw size={14} />
                  <span>刷新频道</span>
                </button>
              </div>

              <div className="pill-strip">
                {RADIO_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`pill ${radioCategory === cat.id ? 'active' : ''}`}
                    onClick={() => setRadioCategory(cat.id)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {radioLoading ? (
                <div className="state-box">
                  <div className="spinner" />
                  <span>正在调频全球电台节点...</span>
                </div>
              ) : radioError ? (
                <div className="state-box">
                  <span>{radioError}</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void loadRadio(radioCategory)}
                  >
                    重新调频
                  </button>
                </div>
              ) : radioStations.length === 0 ? (
                <div className="state-box">
                  <Radio size={26} />
                  <span>当前分类暂未检索到可用电台，请切换其他分类</span>
                </div>
              ) : (
                <div className="card-grid">
                  {radioStations.map((st) => {
                    const active = currentTrack?.id === st.id
                    const liked = favoriteIds.has(st.id)
                    return (
                      <div
                        key={st.id}
                        className={`media-card ${active ? 'playing' : ''}`}
                        onClick={() => void playTrackNow(st, radioStations)}
                      >
                        <div className="media-card-art-wrap">
                          <img
                            src={st.artwork || DEFAULT_COVER}
                            alt={st.title}
                            className="media-card-art"
                            loading="lazy"
                            onError={(e) => {
                              ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
                            }}
                          />
                          <button
                            type="button"
                            className="media-card-play"
                            aria-label={`收听 ${st.title}`}
                          >
                            <Play size={16} fill="currentColor" style={{ marginLeft: 2 }} />
                          </button>
                        </div>
                        <div className="media-card-title" title={st.title}>
                          {st.title}
                        </div>
                        <div className="media-card-sub" title={st.artist}>
                          {st.artist}
                        </div>
                        <div className="media-card-footer">
                          <span className="badge badge-live">{st.format || 'LIVE'}</span>
                          <button
                            type="button"
                            className={`track-action-btn ${liked ? 'liked' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              handleToggleFavorite(st)
                            }}
                            title={liked ? '取消收藏' : '收藏电台'}
                          >
                            <Heart size={14} fill={liked ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}

          {/* 3. INTERNET ARCHIVE OPEN MUSIC */}
          {activeView === 'archive' && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">Internet Archive 开放音乐档案</h1>
                  <p className="page-subtitle">
                    非营利数字图书馆 CC 授权独立厂牌专辑、Live 现场录音与经典公版黑胶，点击任意专辑即可解析播放
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void loadArchive(archiveCollection)}
                >
                  <RefreshCw size={14} />
                  <span>刷新档案</span>
                </button>
              </div>

              <div className="pill-strip">
                {ARCHIVE_COLLECTIONS.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    className={`pill ${archiveCollection === col.id ? 'active' : ''}`}
                    onClick={() => setArchiveCollection(col.id)}
                  >
                    {col.label}
                  </button>
                ))}
              </div>

              {expandedArchive && (
                <div
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 20,
                    marginBottom: 24,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 14,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700 }}>
                        {expandedArchive.album.title}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {expandedArchive.album.artist} · 已解析 {expandedArchive.tracks.length} 首曲目
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setExpandedArchive(null)}
                    >
                      收起专辑曲目
                    </button>
                  </div>
                  <TrackList
                    tracks={expandedArchive.tracks}
                    currentTrackId={currentTrack?.id || null}
                    isPlaying={isPlaying}
                    favoriteIds={favoriteIds}
                    onPlayTrack={(t, list) => void playTrackNow(t, list)}
                    onToggleFavorite={handleToggleFavorite}
                    onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                  />
                </div>
              )}

              {archiveLoading ? (
                <div className="state-box">
                  <div className="spinner" />
                  <span>正在检索开放音乐档案...</span>
                </div>
              ) : archiveError ? (
                <div className="state-box">
                  <span>{archiveError}</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void loadArchive(archiveCollection)}
                  >
                    重试
                  </button>
                </div>
              ) : (
                <div className="card-grid">
                  {archiveAlbums.map((item) => {
                    const busy = resolvingArchiveId === item.id
                    return (
                      <div
                        key={item.id}
                        className="media-card"
                        onClick={() => void playTrackNow(item)}
                      >
                        <div className="media-card-art-wrap">
                          <img
                            src={item.artwork || DEFAULT_COVER}
                            alt={item.title}
                            className="media-card-art"
                            loading="lazy"
                            onError={(e) => {
                              ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
                            }}
                          />
                          <button
                            type="button"
                            className="media-card-play"
                            aria-label={`解析并播放 ${item.title}`}
                          >
                            {busy ? (
                              <span className="spinner" style={{ width: 16, height: 16 }} />
                            ) : (
                              <Play size={16} fill="currentColor" style={{ marginLeft: 2 }} />
                            )}
                          </button>
                        </div>
                        <div className="media-card-title" title={item.title}>
                          {item.title}
                        </div>
                        <div className="media-card-sub" title={item.artist}>
                          {item.artist}
                        </div>
                        <div className="media-card-footer">
                          <span className="badge">
                            <Archive size={10} />
                            {item.playCount ? `${formatPlayCount(item.playCount)} 下载` : '开放档案'}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}

          {/* 4. UNIFIED SEARCH */}
          {activeView === 'search' && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">搜索结果：{submittedQuery}</h1>
                  <p className="page-subtitle">
                    同时检索 Audius 开放曲库、全球音乐电台、Internet Archive 与本地音乐
                  </p>
                </div>
              </div>

              <div className="pill-strip">
                {[
                  {
                    id: 'all',
                    label: `全部 (${searchResults.audius.length + searchResults.radio.length + searchResults.archive.length + localSearchMatches.length})`,
                  },
                  { id: 'audius', label: `Audius 曲库 (${searchResults.audius.length})` },
                  { id: 'radio', label: `全球电台 (${searchResults.radio.length})` },
                  { id: 'archive', label: `开放档案 (${searchResults.archive.length})` },
                  { id: 'local', label: `本地音乐 (${localSearchMatches.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`pill ${searchTab === tab.id ? 'active' : ''}`}
                    onClick={() => setSearchTab(tab.id as typeof searchTab)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {searchLoading ? (
                <div className="state-box">
                  <div className="spinner" />
                  <span>正在聚合搜索多个合法免费音源...</span>
                </div>
              ) : (
                <>
                  {(searchTab === 'all' || searchTab === 'audius') &&
                    searchResults.audius.length > 0 && (
                      <>
                        <div className="section-heading">
                          <h2>Audius 正版曲库</h2>
                        </div>
                        <TrackList
                          tracks={searchResults.audius}
                          currentTrackId={currentTrack?.id || null}
                          isPlaying={isPlaying}
                          favoriteIds={favoriteIds}
                          onPlayTrack={(t, list) => void playTrackNow(t, list)}
                          onToggleFavorite={handleToggleFavorite}
                          onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                        />
                      </>
                    )}

                  {(searchTab === 'all' || searchTab === 'radio') &&
                    searchResults.radio.length > 0 && (
                      <>
                        <div className="section-heading">
                          <h2>全球在线电台</h2>
                        </div>
                        <TrackList
                          tracks={searchResults.radio}
                          currentTrackId={currentTrack?.id || null}
                          isPlaying={isPlaying}
                          favoriteIds={favoriteIds}
                          onPlayTrack={(t, list) => void playTrackNow(t, list)}
                          onToggleFavorite={handleToggleFavorite}
                          onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                        />
                      </>
                    )}

                  {(searchTab === 'all' || searchTab === 'archive') &&
                    searchResults.archive.length > 0 && (
                      <>
                        <div className="section-heading">
                          <h2>Internet Archive 开放档案</h2>
                        </div>
                        <TrackList
                          tracks={searchResults.archive}
                          currentTrackId={currentTrack?.id || null}
                          isPlaying={isPlaying}
                          favoriteIds={favoriteIds}
                          onPlayTrack={(t, list) => void playTrackNow(t, list)}
                          onToggleFavorite={handleToggleFavorite}
                          onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                        />
                      </>
                    )}

                  {(searchTab === 'all' || searchTab === 'local') &&
                    localSearchMatches.length > 0 && (
                      <>
                        <div className="section-heading">
                          <h2>本地音乐匹配</h2>
                        </div>
                        <TrackList
                          tracks={localSearchMatches}
                          currentTrackId={currentTrack?.id || null}
                          isPlaying={isPlaying}
                          favoriteIds={favoriteIds}
                          onPlayTrack={(t, list) => void playTrackNow(t, list)}
                          onToggleFavorite={handleToggleFavorite}
                          onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                        />
                      </>
                    )}

                  {searchResults.audius.length === 0 &&
                    searchResults.radio.length === 0 &&
                    searchResults.archive.length === 0 &&
                    localSearchMatches.length === 0 && (
                      <div className="state-box">
                        <span>没有找到与 “{submittedQuery}” 匹配的免费曲目，试试英文关键词或流派名称</span>
                      </div>
                    )}
                </>
              )}
            </>
          )}

          {/* 5. LOCAL MUSIC */}
          {activeView === 'local' && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">本地无损音乐库</h1>
                  <p className="page-subtitle">
                    支持 MP3 / FLAC / WAV / OGG / M4A，自动提取内嵌封面与同名 .lrc 歌词文件
                  </p>
                </div>
                <div className="header-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void handleImportMusicFolder()}
                  >
                    <FolderPlus size={15} />
                    <span>{window.soundwaveDesktop ? '添加本地音乐文件夹' : '选择本地音频'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void handleImportLocalFiles()}
                  >
                    <Upload size={15} />
                    <span>导入单曲</span>
                  </button>
                  {window.soundwaveDesktop && store.localFolders.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => void handleRescanFolders()}
                    >
                      <RefreshCw size={14} />
                      <span>重新扫描</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="drop-zone">
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>
                    直接将音频文件与 .lrc 歌词拖放到窗口任意位置即可导入
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {store.localFolders.length > 0
                      ? `已关联目录：${store.localFolders.join(' · ')}`
                      : '支持无损 FLAC、高码率 MP3、WAV、OGG、M4A 与同名 LRC 歌词自动配对'}
                  </div>
                </div>
                {store.localTracks.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => void playTrackNow(store.localTracks[0], store.localTracks)}
                  >
                    <Play size={14} fill="currentColor" />
                    <span>全部播放 ({store.localTracks.length})</span>
                  </button>
                )}
              </div>

              <TrackList
                tracks={store.localTracks}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                favoriteIds={favoriteIds}
                onPlayTrack={(t, list) => void playTrackNow(t, list)}
                onToggleFavorite={handleToggleFavorite}
                onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                onRemoveTrack={(t) =>
                  setStore((prev) => ({
                    ...prev,
                    localTracks: prev.localTracks.filter((item) => item.id !== t.id),
                  }))
                }
                emptyText="本地曲库还是空的，点击上方按钮或拖放 MP3 / FLAC 文件进来吧"
              />
            </>
          )}

          {/* 6. FAVORITES */}
          {activeView === 'favorites' && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">我喜欢的音乐</h1>
                  <p className="page-subtitle">
                    共收藏 {store.favorites.length} 首曲目与电台，自动保存在本地
                  </p>
                </div>
                <div className="header-actions">
                  {store.favorites.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => void playTrackNow(store.favorites[0], store.favorites)}
                    >
                      <Play size={15} fill="currentColor" />
                      <span>播放全部</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary" onClick={handleExportLibraryJson}>
                    <Download size={14} />
                    <span>导出备份</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => hiddenImportJsonRef.current?.click()}
                  >
                    <Upload size={14} />
                    <span>导入备份</span>
                  </button>
                </div>
              </div>

              <TrackList
                tracks={store.favorites}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                favoriteIds={favoriteIds}
                onPlayTrack={(t, list) => void playTrackNow(t, list)}
                onToggleFavorite={handleToggleFavorite}
                onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                emptyText="还没有红心收藏，点击任意曲目或电台右侧的爱心即可收藏"
              />
            </>
          )}

          {/* 7. HISTORY */}
          {activeView === 'history' && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">最近播放</h1>
                  <p className="page-subtitle">记录最近聆听过的 {store.history.length} 首曲目与频道</p>
                </div>
                {store.history.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setStore((prev) => ({ ...prev, history: [] }))}
                  >
                    <Trash2 size={14} />
                    <span>清空历史</span>
                  </button>
                )}
              </div>

              <TrackList
                tracks={store.history}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                favoriteIds={favoriteIds}
                onPlayTrack={(t, list) => void playTrackNow(t, list)}
                onToggleFavorite={handleToggleFavorite}
                onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                emptyText="暂无播放历史"
              />
            </>
          )}

          {/* 8. CUSTOM PLAYLIST */}
          {activePlaylist && (
            <>
              <div className="page-header">
                <div>
                  <h1 className="page-title">{activePlaylist.name}</h1>
                  <p className="page-subtitle">
                    {activePlaylist.description || '自建歌单'} · 共 {activePlaylist.tracks.length} 首
                  </p>
                </div>
                <div className="header-actions">
                  {activePlaylist.tracks.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        void playTrackNow(activePlaylist.tracks[0], activePlaylist.tracks)
                      }
                    >
                      <Play size={15} fill="currentColor" />
                      <span>播放歌单</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleDeletePlaylist(activePlaylist.id)}
                  >
                    <Trash2 size={14} />
                    <span>删除歌单</span>
                  </button>
                </div>
              </div>

              <TrackList
                tracks={activePlaylist.tracks}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                favoriteIds={favoriteIds}
                onPlayTrack={(t, list) => void playTrackNow(t, list)}
                onToggleFavorite={handleToggleFavorite}
                onAddToPlaylist={(t) => setPlaylistModal({ mode: 'pick', track: t })}
                onRemoveTrack={(t) => handleRemoveFromPlaylist(activePlaylist.id, t.id)}
                emptyText="这个歌单还是空的，点击任意曲目右侧的 + 图标即可加入"
              />
            </>
          )}
        </main>
      </div>

      {/* Bottom Studio Player Bar */}
      <PlayerBar
        engine={engineRef.current}
        currentTrack={currentTrack}
        playbackState={playbackState}
        currentTime={currentTime}
        duration={duration}
        volume={store.volume}
        playMode={store.playMode}
        isFavorite={Boolean(currentTrack && favoriteIds.has(currentTrack.id))}
        eqEnabled={store.eq.enabled}
        sleepTimer={sleepTimer}
        immersiveOpen={immersiveOpen}
        queueOpen={queueOpen}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={(sec) => {
          setCurrentTime(sec)
          engineRef.current?.seek(sec)
        }}
        onVolumeChange={(vol) => setStore((prev) => ({ ...prev, volume: vol }))}
        onCyclePlayMode={() =>
          setStore((prev) => ({
            ...prev,
            playMode:
              prev.playMode === 'order'
                ? 'repeat-one'
                : prev.playMode === 'repeat-one'
                  ? 'shuffle'
                  : 'order',
          }))
        }
        onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack)}
        onToggleImmersive={() => currentTrack && setImmersiveOpen((v) => !v)}
        onOpenEq={() => setEqOpen(true)}
        onOpenTimer={() => setTimerOpen(true)}
        onToggleQueue={() => setQueueOpen((v) => !v)}
      />

      {/* Immersive Vinyl & Synced Lyrics View */}
      {immersiveOpen && currentTrack && (
        <ImmersivePlayer
          engine={engineRef.current}
          track={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          lyrics={lyrics}
          lyricsLoading={lyricsLoading}
          onClose={() => setImmersiveOpen(false)}
          onSeek={(sec) => {
            setCurrentTime(sec)
            engineRef.current?.seek(sec)
          }}
          onImportLrc={() => void handleImportLrc()}
          onRefetchLyrics={() => loadLyricsFor(currentTrack)}
        />
      )}

      {/* 10-Band EQ Modal */}
      {eqOpen && (
        <EqualizerModal
          eq={store.eq}
          engine={engineRef.current}
          isPlaying={isPlaying}
          onChange={(nextEq: EqState) => setStore((prev) => ({ ...prev, eq: nextEq }))}
          onClose={() => setEqOpen(false)}
        />
      )}

      {/* Sleep Timer Modal */}
      {timerOpen && (
        <SleepTimerModal
          timer={sleepTimer}
          onSetMinutes={(mins) => {
            setSleepTimer({
              mode: 'minutes',
              endsAt: Date.now() + mins * 60 * 1000,
              remainingSec: mins * 60,
            })
            showToast(`已开启定时关闭：${mins} 分钟后柔和淡出停止`)
          }}
          onSetEndOfTrack={() => {
            setSleepTimer({ mode: 'end-of-track', endsAt: null, remainingSec: 0 })
            showToast('将在播完当前曲目后自动停止')
          }}
          onCancel={() => {
            setSleepTimer({ mode: 'off', endsAt: null, remainingSec: 0 })
            showToast('已取消定时关闭')
          }}
          onClose={() => setTimerOpen(false)}
        />
      )}

      {/* Play Queue Drawer */}
      {queueOpen && (
        <QueueDrawer
          queue={queue}
          currentTrackId={currentTrack?.id || null}
          isPlaying={isPlaying}
          onPlayTrack={(t) => void playTrackNow(t)}
          onRemoveFromQueue={(id) => setQueue((prev) => prev.filter((t) => t.id !== id))}
          onClearQueue={() => setQueue([])}
          onClose={() => setQueueOpen(false)}
        />
      )}

      {/* Create / Add-to-Playlist Modal */}
      {playlistModal && (
        <PlaylistModal
          mode={playlistModal.mode}
          playlists={store.playlists}
          targetTrack={playlistModal.track}
          onCreate={handleCreatePlaylist}
          onAddTrackToPlaylist={handleAddTrackToPlaylist}
          onClose={() => setPlaylistModal(null)}
        />
      )}

      {/* Drag & Drop Global Overlay */}
      {draggingFiles && (
        <div className="global-drop-overlay">
          <div className="global-drop-box">
            <Upload size={34} color="var(--accent)" style={{ margin: '0 auto 12px' }} />
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
              松开鼠标导入本地音乐与歌词
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              支持 MP3 / FLAC / WAV / OGG / M4A 及同名 .lrc 歌词文件
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  )
}

export default App
