import { useEffect, useRef, useState } from 'react'
import {
  ListMusic,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Search,
  Sliders,
  Sun,
  Timer,
  X,
} from 'lucide-react'
import type { SleepTimerState, ThemeMode } from '../types/music'
import { formatTime } from '../utils/format'

interface TitleBarProps {
  searchQuery: string
  onSearchChange: (q: string) => void
  onSearchSubmit: (q: string) => void
  theme: ThemeMode
  onToggleTheme: () => void
  eqEnabled: boolean
  onOpenEq: () => void
  sleepTimer: SleepTimerState
  onOpenTimer: () => void
  queueOpen: boolean
  onToggleQueue: () => void
}

export function TitleBar({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  theme,
  onToggleTheme,
  eqEnabled,
  onOpenEq,
  sleepTimer,
  onOpenTimer,
  queueOpen,
  onToggleQueue,
}: TitleBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const desktop = window.soundwaveDesktop
  const isMac = desktop?.platform === 'darwin'
  const showWinControls = Boolean(desktop?.isElectron && !isMac)
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    if (!desktop?.window) return
    void desktop.window.isMaximized().then(setIsMaximized)
    return desktop.window.onMaximizedChange(setIsMaximized)
  }, [desktop])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header className={`titlebar ${isMac ? 'is-mac' : ''}`}>
      <div className="titlebar-brand">
        <img src="./app-icon.png" alt="声浪音乐" className="brand-icon" />
        <div className="brand-text">
          <span className="brand-name">声浪音乐</span>
          <span className="brand-sub">SOUNDWAVE HI-FI</span>
        </div>
      </div>

      <form
        className="titlebar-search"
        onSubmit={(e) => {
          e.preventDefault()
          onSearchSubmit(searchQuery)
        }}
      >
        <Search size={15} className="titlebar-search-icon" />
        <input
          id="global-search-input"
          ref={inputRef}
          type="text"
          className="titlebar-search-input"
          placeholder="搜索免费正版曲库、全球音乐电台、开放档案或本地歌曲 (Ctrl+K)"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        {searchQuery && (
          <button
            type="button"
            className="titlebar-search-clear"
            onClick={() => onSearchChange('')}
            aria-label="清空搜索"
          >
            <X size={13} />
          </button>
        )}
      </form>

      <div className="titlebar-actions">
        <button
          id="btn-titlebar-timer"
          type="button"
          className={`icon-btn ${sleepTimer.mode !== 'off' ? 'active' : ''}`}
          onClick={onOpenTimer}
          title={
            sleepTimer.mode === 'minutes'
              ? `定时关闭：剩余 ${formatTime(sleepTimer.remainingSec)}`
              : sleepTimer.mode === 'end-of-track'
                ? '定时关闭：播完当前曲目后停止'
                : '定时关闭'
          }
        >
          <Timer size={16} />
        </button>

        <button
          id="btn-titlebar-eq"
          type="button"
          className={`icon-btn ${eqEnabled ? 'active' : ''}`}
          onClick={onOpenEq}
          title="10 段均衡器 (EQ)"
        >
          <Sliders size={16} />
        </button>

        <button
          id="btn-titlebar-queue"
          type="button"
          className={`icon-btn ${queueOpen ? 'active' : ''}`}
          onClick={onToggleQueue}
          title="播放队列"
        >
          <ListMusic size={16} />
        </button>

        <button
          id="btn-titlebar-theme"
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        {showWinControls && (
          <div className="window-controls">
            <button
              type="button"
              className="window-btn"
              onClick={() => void desktop?.window.minimize()}
              aria-label="最小化"
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              className="window-btn"
              onClick={() => void desktop?.window.toggleMaximize()}
              aria-label={isMaximized ? '还原窗口' : '最大化'}
            >
              {isMaximized ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
            <button
              type="button"
              className="window-btn close"
              onClick={() => void desktop?.window.close()}
              aria-label="关闭窗口"
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
