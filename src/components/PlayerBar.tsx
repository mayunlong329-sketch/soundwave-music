import {
  ChevronUp,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { EnginePlaybackState, SoundWaveAudioEngine } from '../engine/audioEngine'
import { DEFAULT_COVER } from '../services/musicApis'
import type { PlayMode, SleepTimerState, Track } from '../types/music'
import { formatTime, sourceLabel } from '../utils/format'
import { SpectrumVisualizer } from './SpectrumVisualizer'

interface PlayerBarProps {
  engine: SoundWaveAudioEngine | null
  currentTrack: Track | null
  playbackState: EnginePlaybackState
  currentTime: number
  duration: number
  volume: number
  playMode: PlayMode
  isFavorite: boolean
  eqEnabled: boolean
  sleepTimer: SleepTimerState
  immersiveOpen: boolean
  queueOpen: boolean
  onTogglePlay: () => void
  onPrev: () => void
  onNext: () => void
  onSeek: (sec: number) => void
  onVolumeChange: (v: number) => void
  onCyclePlayMode: () => void
  onToggleFavorite: () => void
  onToggleImmersive: () => void
  onOpenEq: () => void
  onOpenTimer: () => void
  onToggleQueue: () => void
}

export function PlayerBar({
  engine,
  currentTrack,
  playbackState,
  currentTime,
  duration,
  volume,
  playMode,
  isFavorite,
  eqEnabled,
  sleepTimer,
  immersiveOpen,
  queueOpen,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onCyclePlayMode,
  onToggleFavorite,
  onToggleImmersive,
  onOpenEq,
  onOpenTimer,
  onToggleQueue,
}: PlayerBarProps) {
  const isPlaying = playbackState === 'playing'
  const isLoading = playbackState === 'loading'
  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0

  const modeLabel =
    playMode === 'order' ? '列表循环' : playMode === 'repeat-one' ? '单曲循环' : '随机播放'

  return (
    <footer className="player-bar" aria-label="播放控制栏">
      {/* Left: Now Playing Info */}
      <div className="player-now">
        <button
          id="btn-open-immersive"
          type="button"
          className="player-cover-btn"
          onClick={onToggleImmersive}
          disabled={!currentTrack}
          title={immersiveOpen ? '收起沉浸播放页' : '展开唱片与歌词页'}
        >
          <img
            src={currentTrack?.artwork || DEFAULT_COVER}
            alt={currentTrack?.title || '未播放'}
            className="player-cover"
            onError={(e) => {
              ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
            }}
          />
          {currentTrack && (
            <span className="player-cover-expand">
              <ChevronUp
                size={18}
                style={{ transform: immersiveOpen ? 'rotate(180deg)' : 'none' }}
              />
            </span>
          )}
        </button>

        <div className="player-track-meta">
          <div
            className="player-track-title"
            onClick={() => currentTrack && onToggleImmersive()}
            title={currentTrack?.title || '等待播放'}
          >
            {currentTrack ? currentTrack.title : '声浪已就绪'}
          </div>
          <div className="player-track-sub">
            <span>{currentTrack ? currentTrack.artist : '选择任意曲目或在线电台开始聆听'}</span>
            {currentTrack && (
              <span className={`badge ${currentTrack.isLive ? 'badge-live' : ''}`}>
                {currentTrack.isLive ? 'LIVE' : sourceLabel(currentTrack.source)}
              </span>
            )}
          </div>
        </div>

        {currentTrack && (
          <>
            <button
              type="button"
              className={`track-action-btn ${isFavorite ? 'liked' : ''}`}
              onClick={onToggleFavorite}
              title={isFavorite ? '取消收藏' : '收藏'}
            >
              <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
            <div className="player-mini-spec">
              <SpectrumVisualizer
                engine={engine}
                isPlaying={isPlaying}
                mode="mini"
                barCount={12}
                height={24}
              />
            </div>
          </>
        )}
      </div>

      {/* Center: Playback Controls & Progress */}
      <div className="player-center">
        <div className="player-controls">
          <button
            id="btn-play-mode"
            type="button"
            className={`icon-btn ${playMode !== 'order' ? 'active' : ''}`}
            onClick={onCyclePlayMode}
            title={`播放模式：${modeLabel}`}
          >
            {playMode === 'repeat-one' ? (
              <Repeat1 size={16} />
            ) : playMode === 'shuffle' ? (
              <Shuffle size={16} />
            ) : (
              <Repeat size={16} />
            )}
          </button>

          <button
            id="btn-prev-track"
            type="button"
            className="icon-btn"
            onClick={onPrev}
            disabled={!currentTrack}
            title="上一首"
          >
            <SkipBack size={18} />
          </button>

          <button
            id="btn-toggle-play"
            type="button"
            className="play-main-btn"
            onClick={onTogglePlay}
            disabled={!currentTrack}
            title={isPlaying ? '暂停 (Space)' : '播放 (Space)'}
          >
            {isLoading ? (
              <Loader2 size={18} className="spinner" style={{ border: 'none' }} />
            ) : isPlaying ? (
              <Pause size={18} fill="currentColor" />
            ) : (
              <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />
            )}
          </button>

          <button
            id="btn-next-track"
            type="button"
            className="icon-btn"
            onClick={onNext}
            disabled={!currentTrack}
            title="下一首"
          >
            <SkipForward size={18} />
          </button>

          <button
            id="btn-lyrics-toggle"
            type="button"
            className={`icon-btn ${immersiveOpen ? 'active' : ''}`}
            onClick={onToggleImmersive}
            disabled={!currentTrack}
            title="唱片与实时歌词"
            style={{ fontSize: 12, fontWeight: 700 }}
          >
            词
          </button>
        </div>

        <div className="progress-row">
          <span className="timecode">
            {currentTrack?.isLive ? 'LIVE' : formatTime(currentTime)}
          </span>
          {currentTrack?.isLive ? (
            <div
              style={{
                flex: 1,
                height: 4,
                borderRadius: 999,
                background: 'var(--live-green)',
                opacity: isPlaying ? 0.85 : 0.35,
              }}
            />
          ) : (
            <input
              id="player-seek-slider"
              type="range"
              className="range-slider"
              min={0}
              max={effectiveDuration || 100}
              step={0.5}
              value={Math.min(currentTime, effectiveDuration || 100)}
              disabled={!currentTrack || effectiveDuration <= 0}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="播放进度"
            />
          )}
          <span className="timecode right">
            {currentTrack?.isLive ? '实时' : formatTime(effectiveDuration)}
          </span>
        </div>
      </div>

      {/* Right: Timer, EQ, Queue, Volume */}
      <div className="player-right">
        {sleepTimer.mode !== 'off' ? (
          <button type="button" className="timer-pill" onClick={onOpenTimer} title="点击修改定时关闭">
            <Timer size={13} />
            <span>
              {sleepTimer.mode === 'end-of-track' ? '播完停' : formatTime(sleepTimer.remainingSec)}
            </span>
          </button>
        ) : (
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenTimer}
            title="定时关闭"
          >
            <Timer size={16} />
          </button>
        )}

        <button
          type="button"
          className={`icon-btn ${eqEnabled ? 'active' : ''}`}
          onClick={onOpenEq}
          title="10 段均衡器"
        >
          <Sliders size={16} />
        </button>

        <button
          type="button"
          className={`icon-btn ${queueOpen ? 'active' : ''}`}
          onClick={onToggleQueue}
          title="播放队列"
        >
          <ListMusic size={16} />
        </button>

        <div className="volume-wrap">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onVolumeChange(volume > 0 ? 0 : 0.82)}
            title={volume > 0 ? '静音' : '恢复音量'}
          >
            {volume <= 0.01 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            id="player-volume-slider"
            type="range"
            className="range-slider"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="音量"
          />
        </div>
      </div>
    </footer>
  )
}
