import { useState } from 'react'
import { Moon, TimerOff, X } from 'lucide-react'
import type { SleepTimerState } from '../types/music'
import { formatTime } from '../utils/format'

interface SleepTimerModalProps {
  timer: SleepTimerState
  onSetMinutes: (minutes: number) => void
  onSetEndOfTrack: () => void
  onCancel: () => void
  onClose: () => void
}

const PRESET_MINUTES = [15, 30, 45, 60, 90, 120]

export function SleepTimerModal({
  timer,
  onSetMinutes,
  onSetEndOfTrack,
  onCancel,
  onClose,
}: SleepTimerModalProps) {
  const [customMinutes, setCustomMinutes] = useState('25')

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="定时关闭">
      <div className="modal-card compact" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Moon size={17} color="var(--accent)" />
            <h3>定时关闭</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        {timer.mode !== 'off' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-muted)',
              color: 'var(--accent)',
              marginBottom: 16,
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <span>
              {timer.mode === 'end-of-track'
                ? '将在播完当前曲目后自动停止'
                : `剩余 ${formatTime(timer.remainingSec)} 后柔和淡出停止`}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
              <TimerOff size={13} />
              <span>取消</span>
            </button>
          </div>
        )}

        <div className="timer-grid">
          {PRESET_MINUTES.map((mins) => (
            <button
              key={mins}
              type="button"
              className="timer-option"
              onClick={() => {
                onSetMinutes(mins)
                onClose()
              }}
            >
              {mins} 分钟
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`timer-option ${timer.mode === 'end-of-track' ? 'active' : ''}`}
          style={{ width: '100%', marginBottom: 14 }}
          onClick={() => {
            onSetEndOfTrack()
            onClose()
          }}
        >
          播完当前曲目后自动停止
        </button>

        <form
          style={{ display: 'flex', gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault()
            const mins = Number.parseInt(customMinutes, 10)
            if (Number.isFinite(mins) && mins > 0 && mins <= 480) {
              onSetMinutes(mins)
              onClose()
            }
          }}
        >
          <input
            type="number"
            min={1}
            max={480}
            className="text-input"
            value={customMinutes}
            onChange={(e) => setCustomMinutes(e.target.value)}
            placeholder="自定义分钟数 (1-480)"
          />
          <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>
            设定
          </button>
        </form>
      </div>
    </div>
  )
}
