import { Trash2, X } from 'lucide-react'
import { DEFAULT_COVER } from '../services/musicApis'
import type { Track } from '../types/music'
import { formatTime } from '../utils/format'

interface QueueDrawerProps {
  queue: Track[]
  currentTrackId: string | null
  isPlaying: boolean
  onPlayTrack: (track: Track) => void
  onRemoveFromQueue: (trackId: string) => void
  onClearQueue: () => void
  onClose: () => void
}

export function QueueDrawer({
  queue,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onRemoveFromQueue,
  onClearQueue,
  onClose,
}: QueueDrawerProps) {
  return (
    <aside className="queue-drawer" aria-label="播放队列">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>播放队列</div>
          <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>共 {queue.length} 首曲目</div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {queue.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onClearQueue}
            >
              清空
            </button>
          )}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭队列">
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="queue-list">
        {queue.length === 0 ? (
          <div className="state-box">
            <span>队列为空</span>
          </div>
        ) : (
          queue.map((track) => {
            const active = track.id === currentTrackId
            return (
              <div
                key={track.id}
                className={`queue-item ${active ? 'active' : ''}`}
                onClick={() => onPlayTrack(track)}
              >
                <img
                  src={track.artwork || DEFAULT_COVER}
                  alt={track.title}
                  className="track-thumb"
                  style={{ width: 36, height: 36 }}
                  onError={(e) => {
                    ;(e.currentTarget as HTMLImageElement).src = DEFAULT_COVER
                  }}
                />
                <div className="track-info" style={{ flex: 1 }}>
                  <span className="track-title" style={{ color: active ? 'var(--accent)' : undefined }}>
                    {track.title}
                  </span>
                  <span className="track-artist">{track.artist}</span>
                </div>
                {active && isPlaying ? (
                  <span className="eq-bars-anim">
                    <span />
                    <span />
                    <span />
                  </span>
                ) : (
                  <span className="timecode right" style={{ minWidth: 36 }}>
                    {track.isLive ? 'LIVE' : formatTime(track.duration)}
                  </span>
                )}
                <button
                  type="button"
                  className="track-action-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemoveFromQueue(track.id)
                  }}
                  title="移出队列"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )
          })
        )}
      </div>
    </aside>
  )
}
