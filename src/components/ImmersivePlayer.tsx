import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  BarChart3,
  ChevronDown,
  FileText,
  Radio,
  RefreshCw,
} from 'lucide-react'
import type { SoundWaveAudioEngine } from '../engine/audioEngine'
import { DEFAULT_COVER } from '../services/musicApis'
import type { LyricsResult, Track } from '../types/music'
import { sourceLabel } from '../utils/format'
import { SpectrumVisualizer } from './SpectrumVisualizer'

interface ImmersivePlayerProps {
  engine: SoundWaveAudioEngine | null
  track: Track
  isPlaying: boolean
  currentTime: number
  lyrics: LyricsResult
  lyricsLoading: boolean
  onClose: () => void
  onSeek: (sec: number) => void
  onImportLrc: () => void
  onRefetchLyrics: () => void
}

export function ImmersivePlayer({
  engine,
  track,
  isPlaying,
  currentTime,
  lyrics,
  lyricsLoading,
  onClose,
  onSeek,
  onImportLrc,
  onRefetchLyrics,
}: ImmersivePlayerProps) {
  const [visMode, setVisMode] = useState<'bars' | 'wave'>('bars')
  const activeLineRef = useRef<HTMLButtonElement | null>(null)

  const activeIndex = useMemo(() => {
    if (lyrics.synced.length === 0) return -1
    let idx = -1
    for (let i = 0; i < lyrics.synced.length; i++) {
      if (currentTime + 0.15 >= lyrics.synced[i].time) {
        idx = i
      } else {
        break
      }
    }
    return idx
  }, [lyrics.synced, currentTime])

  useEffect(() => {
    if (activeIndex >= 0 && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
    }
  }, [activeIndex])

  return (
    <section className="immersive-overlay" aria-label="沉浸式唱片与歌词播放页">
      <div
        className="immersive-backdrop"
        style={{ backgroundImage: `url("${track.artwork || DEFAULT_COVER}")` }}
      />

      <div className="immersive-topbar">
        <button id="btn-close-immersive" type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
          <ChevronDown size={15} />
          <span>收起播放页</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={`badge ${track.isLive ? 'badge-live' : ''}`}>
            {track.isLive ? 'LIVE 电台直播' : track.format || sourceLabel(track.source)}
          </span>
          {!track.isLive && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onImportLrc}
                title="从本地加载 .lrc 歌词文件"
              >
                <FileText size={13} />
                <span>导入 .lrc 歌词</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={onRefetchLyrics}
                title="重新匹配在线歌词"
              >
                <RefreshCw size={14} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="immersive-grid">
        {/* Left: Vinyl Turntable & Live Spectrum */}
        <div className="vinyl-column">
          <div className="turntable-stage">
            <div className={`vinyl-disc ${isPlaying ? 'spinning' : ''}`}>
              <img
                src={track.artwork || DEFAULT_COVER}
                alt={track.title}
                className="vinyl-label"
                onError={(e) => {
                  ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
                }}
              />
              <div className="vinyl-spindle" />
            </div>

            <div className={`tonearm ${isPlaying ? 'engaged' : ''}`} aria-hidden="true">
              <div className="tonearm-pivot" />
              <div className="tonearm-rod" />
              <div className="tonearm-head" />
            </div>
          </div>

          <div className="immersive-spec-box">
            <div className="immersive-spec-head">
              <span>实时音频频谱分析</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`icon-btn ${visMode === 'bars' ? 'active' : ''}`}
                  style={{ width: 26, height: 26 }}
                  onClick={() => setVisMode('bars')}
                  title="柱状频谱"
                >
                  <BarChart3 size={14} />
                </button>
                <button
                  type="button"
                  className={`icon-btn ${visMode === 'wave' ? 'active' : ''}`}
                  style={{ width: 26, height: 26 }}
                  onClick={() => setVisMode('wave')}
                  title="波形示波器"
                >
                  <Activity size={14} />
                </button>
              </div>
            </div>
            <SpectrumVisualizer
              engine={engine}
              isPlaying={isPlaying}
              mode={visMode}
              barCount={36}
              height={72}
            />
          </div>
        </div>

        {/* Right: Synced Lyrics */}
        <div className="lyrics-column">
          <div className="lyrics-header">
            <h2>{track.title}</h2>
            <div className="lyrics-header-meta">
              <span>{track.artist}</span>
              {track.album && <span>· {track.album}</span>}
              {lyrics.source === 'lrclib' && <span className="badge">LRCLIB 同步歌词</span>}
              {lyrics.source === 'local' && <span className="badge">本地 LRC 歌词</span>}
            </div>
          </div>

          <div className="lyrics-scroll">
            {track.isLive ? (
              <div className="lyric-empty">
                <Radio size={26} color="var(--live-green)" />
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  正在收听全球实时音乐电台
                </div>
                <div>
                  当前频道：{track.title}
                  {track.country ? ` · ${track.country}` : ''}
                  {track.bitrate ? ` · ${track.bitrate} kbps` : ''}
                </div>
                {track.tags && track.tags.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {track.tags.map((tag) => (
                      <span key={tag} className="badge">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : lyricsLoading ? (
              <div className="state-box" style={{ alignItems: 'flex-start', textAlign: 'left' }}>
                <div className="spinner" />
                <span>正在从 LRCLIB 匹配同步歌词...</span>
              </div>
            ) : lyrics.synced.length > 0 ? (
              lyrics.synced.map((line, idx) => (
                <button
                  key={`${line.time}-${idx}`}
                  ref={idx === activeIndex ? activeLineRef : null}
                  type="button"
                  className={`lyric-line ${idx === activeIndex ? 'active' : ''}`}
                  onClick={() => onSeek(line.time)}
                  title="点击跳转到该句"
                >
                  {line.text}
                </button>
              ))
            ) : lyrics.plain ? (
              <div className="lyric-plain">{lyrics.plain}</div>
            ) : (
              <div className="lyric-empty">
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  纯音乐或暂未匹配到在线同步歌词
                </div>
                <div>
                  许多独立音乐与开放曲库作品为纯器乐演奏。您也可以手动导入本地 <code>.lrc</code>{' '}
                  歌词文件实现精准逐行滚动与点击跳转。
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={onImportLrc}>
                  <FileText size={14} />
                  <span>导入本地 .lrc 歌词</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
