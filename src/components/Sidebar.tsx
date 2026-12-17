import {
  Archive,
  Clock,
  Compass,
  FolderOpen,
  Heart,
  ListMusic,
  Plus,
  Radio,
  Upload,
} from 'lucide-react'
import type { Playlist } from '../types/music'

export type NavView =
  | 'discover'
  | 'radio'
  | 'archive'
  | 'search'
  | 'local'
  | 'favorites'
  | 'history'
  | `playlist:${string}`

interface SidebarProps {
  activeView: NavView
  onNavigate: (view: NavView) => void
  favoritesCount: number
  historyCount: number
  localCount: number
  playlists: Playlist[]
  onCreatePlaylist: () => void
  onQuickImportLocal: () => void
}

export function Sidebar({
  activeView,
  onNavigate,
  favoritesCount,
  historyCount,
  localCount,
  playlists,
  onCreatePlaylist,
  onQuickImportLocal,
}: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="主导航">
      <div>
        <div className="sidebar-section-header">发现免费音源</div>
        <nav className="sidebar-nav">
          <button
            id="nav-discover"
            type="button"
            className={`nav-item ${activeView === 'discover' ? 'active' : ''}`}
            onClick={() => onNavigate('discover')}
          >
            <Compass size={16} />
            <span className="nav-item-label">发现精选</span>
          </button>

          <button
            id="nav-radio"
            type="button"
            className={`nav-item ${activeView === 'radio' ? 'active' : ''}`}
            onClick={() => onNavigate('radio')}
          >
            <Radio size={16} />
            <span className="nav-item-label">全球音乐电台</span>
          </button>

          <button
            id="nav-archive"
            type="button"
            className={`nav-item ${activeView === 'archive' ? 'active' : ''}`}
            onClick={() => onNavigate('archive')}
          >
            <Archive size={16} />
            <span className="nav-item-label">开放音乐档案</span>
          </button>
        </nav>
      </div>

      <div>
        <div className="sidebar-section-header">我的音乐库</div>
        <nav className="sidebar-nav">
          <button
            id="nav-local"
            type="button"
            className={`nav-item ${activeView === 'local' ? 'active' : ''}`}
            onClick={() => onNavigate('local')}
          >
            <FolderOpen size={16} />
            <span className="nav-item-label">本地音乐</span>
            {localCount > 0 && <span className="nav-count">{localCount}</span>}
          </button>

          <button
            id="nav-favorites"
            type="button"
            className={`nav-item ${activeView === 'favorites' ? 'active' : ''}`}
            onClick={() => onNavigate('favorites')}
          >
            <Heart size={16} />
            <span className="nav-item-label">我喜欢的音乐</span>
            {favoritesCount > 0 && <span className="nav-count">{favoritesCount}</span>}
          </button>

          <button
            id="nav-history"
            type="button"
            className={`nav-item ${activeView === 'history' ? 'active' : ''}`}
            onClick={() => onNavigate('history')}
          >
            <Clock size={16} />
            <span className="nav-item-label">最近播放</span>
            {historyCount > 0 && <span className="nav-count">{historyCount}</span>}
          </button>
        </nav>
      </div>

      <div>
        <div className="sidebar-section-header">
          <span>自建歌单</span>
          <button
            id="btn-new-playlist"
            type="button"
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            onClick={onCreatePlaylist}
            title="新建歌单"
          >
            <Plus size={14} />
          </button>
        </div>
        <nav className="sidebar-nav">
          {playlists.map((pl) => {
            const viewKey: NavView = `playlist:${pl.id}`
            return (
              <button
                key={pl.id}
                type="button"
                className={`nav-item ${activeView === viewKey ? 'active' : ''}`}
                onClick={() => onNavigate(viewKey)}
              >
                <ListMusic size={15} />
                <span className="nav-item-label">{pl.name}</span>
                <span className="nav-count">{pl.tracks.length}</span>
              </button>
            )
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        <button type="button" className="sidebar-import-btn" onClick={onQuickImportLocal}>
          <Upload size={14} />
          <span>导入本地 MP3 / FLAC</span>
        </button>
        <span>100% 合法免费开放音源 · 支持拖放导入</span>
      </div>
    </aside>
  )
}
