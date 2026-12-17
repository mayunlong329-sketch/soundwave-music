import { useState } from 'react'
import { ListMusic, Plus, X } from 'lucide-react'
import type { Playlist, Track } from '../types/music'

interface PlaylistModalProps {
  mode: 'create' | 'pick'
  playlists: Playlist[]
  targetTrack: Track | null
  onCreate: (name: string, description: string, initialTrack?: Track | null) => void
  onAddTrackToPlaylist: (playlistId: string, track: Track) => void
  onClose: () => void
}

export function PlaylistModal({
  mode,
  playlists,
  targetTrack,
  onCreate,
  onAddTrackToPlaylist,
  onClose,
}: PlaylistModalProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [creatingInline, setCreatingInline] = useState(mode === 'create')

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    onCreate(trimmed, description.trim(), targetTrack)
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="歌单管理">
      <div className="modal-card compact" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{creatingInline ? '新建自建歌单' : '添加到歌单'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        {targetTrack && !creatingInline && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
              marginBottom: 14,
              fontSize: 12.5,
              color: 'var(--text-secondary)',
            }}
          >
            当前曲目：<strong style={{ color: 'var(--text-primary)' }}>{targetTrack.title}</strong> —{' '}
            {targetTrack.artist}
          </div>
        )}

        {creatingInline ? (
          <form onSubmit={handleSubmitCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label
                htmlFor="playlist-name-input"
                style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}
              >
                歌单名称
              </label>
              <input
                id="playlist-name-input"
                type="text"
                className="text-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：深夜写代码、通勤轻音乐"
                autoFocus
                required
              />
            </div>

            <div>
              <label
                htmlFor="playlist-desc-input"
                style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}
              >
                简介（可选）
              </label>
              <input
                id="playlist-desc-input"
                type="text"
                className="text-input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="记录这个歌单的氛围或主题"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                取消
              </button>
              <button type="submit" className="btn btn-primary">
                创建歌单
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ justifyContent: 'flex-start', borderRadius: 'var(--radius-sm)' }}
              onClick={() => setCreatingInline(true)}
            >
              <Plus size={15} />
              <span>新建歌单并加入</span>
            </button>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 280, overflowY: 'auto' }}>
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  className="nav-item"
                  style={{ border: '1px solid var(--border-subtle)' }}
                  onClick={() => {
                    if (targetTrack) {
                      onAddTrackToPlaylist(pl.id, targetTrack)
                    }
                    onClose()
                  }}
                >
                  <ListMusic size={15} />
                  <span className="nav-item-label">{pl.name}</span>
                  <span className="nav-count">{pl.tracks.length} 首</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
