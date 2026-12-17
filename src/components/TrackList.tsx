import { Heart, ListPlus, Play, Trash2 } from 'lucide-react'
import { DEFAULT_COVER } from '../services/musicApis'
import type { Track } from '../types/music'
import { formatTime, sourceLabel } from '../utils/format'

interface TrackListProps {
  tracks: Track[]
  currentTrackId: string | null
  isPlaying: boolean
  favoriteIds: Set<string>
  onPlayTrack: (track: Track, list: Track[]) => void
  onToggleFavorite: (track: Track) => void
  onAddToPlaylist: (track: Track) => void
  onRemoveTrack?: (track: Track) => void
  emptyText?: string
}

export function TrackList({
  tracks,
  currentTrackId,
  isPlaying,
  favoriteIds,
  onPlayTrack,
  onToggleFavorite,
  onAddToPlaylist,
  onRemoveTrack,
  emptyText = '暂无曲目',
}: TrackListProps) {
  if (tracks.length === 0) {
    return (
      <div className="state-box">
        <span>{emptyText}</span>
      </div>
    )
  }

  return (
    <div className="track-table" role="list">
      <div className="track-table-head">
        <span style={{ textAlign: 'center' }}>#</span>
        <span>曲目 / 艺术家</span>
        <span className="col-album">专辑 / 分类</span>
        <span>来源</span>
        <span style={{ textAlign: 'right' }}>时长</span>
        <span style={{ textAlign: 'right' }}>操作</span>
      </div>

      {tracks.map((track, idx) => {
        const active = currentTrackId === track.id
        const liked = favoriteIds.has(track.id)

        return (
          <div
            key={track.id}
            role="listitem"
            className={`track-row ${active ? 'active' : ''}`}
            onClick={() => onPlayTrack(track, tracks)}
          >
            <div className="track-idx">
              {active && isPlaying ? (
                <span className="eq-bars-anim" aria-label="正在播放">
                  <span />
                  <span />
                  <span />
                </span>
              ) : active ? (
                <Play size={13} fill="currentColor" style={{ margin: '0 auto' }} />
              ) : (
                String(idx + 1).padStart(2, '0')
              )}
            </div>

            <div className="track-main">
              <img
                src={track.artwork || DEFAULT_COVER}
                alt={track.title}
                className="track-thumb"
                loading="lazy"
                onError={(e) => {
                  ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
                }}
              />
              <div className="track-info">
                <span className="track-title" title={track.title}>
                  {track.title}
                </span>
                <span className="track-artist" title={track.artist}>
                  {track.artist}
                </span>
              </div>
            </div>

            <div className="track-album" title={track.album || ''}>
              {track.album || '—'}
            </div>

            <div>
              <span className={`badge ${track.isLive ? 'badge-live' : ''}`}>
                {track.isLive ? 'LIVE' : track.format || sourceLabel(track.source)}
              </span>
            </div>

            <div className="track-duration">
              {track.isLive ? '直播中' : track.duration > 0 ? formatTime(track.duration) : '--:--'}
            </div>

            <div className="track-actions" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={`track-action-btn ${liked ? 'liked' : ''}`}
                onClick={() => onToggleFavorite(track)}
                title={liked ? '取消收藏' : '收藏到我喜欢'}
                aria-label={liked ? '取消收藏' : '收藏到我喜欢'}
              >
                <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
              </button>

              <button
                type="button"
                className="track-action-btn"
                onClick={() => onAddToPlaylist(track)}
                title="添加到歌单"
                aria-label="添加到歌单"
              >
                <ListPlus size={15} />
              </button>

              {onRemoveTrack && (
                <button
                  type="button"
                  className="track-action-btn"
                  onClick={() => onRemoveTrack(track)}
                  title="移出列表"
                  aria-label="移出列表"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
