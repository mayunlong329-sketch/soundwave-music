import { RotateCcw, X } from 'lucide-react'
import type { SoundWaveAudioEngine } from '../engine/audioEngine'
import { EQ_LABELS, EQ_PRESETS } from '../services/storageService'
import type { EqState } from '../types/music'
import { SpectrumVisualizer } from './SpectrumVisualizer'

interface EqualizerModalProps {
  eq: EqState
  engine: SoundWaveAudioEngine | null
  isPlaying: boolean
  onChange: (next: EqState) => void
  onClose: () => void
}

export function EqualizerModal({
  eq,
  engine,
  isPlaying,
  onChange,
  onClose,
}: EqualizerModalProps) {
  const handleSelectPreset = (presetId: string) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId)
    if (!found) return
    onChange({
      ...eq,
      enabled: true,
      preset: found.id,
      gains: [...found.gains],
    })
  }

  const handleBandChange = (idx: number, val: number) => {
    const nextGains = [...eq.gains]
    nextGains[idx] = val
    onChange({
      ...eq,
      enabled: true,
      preset: 'custom',
      gains: nextGains,
    })
  }

  const handleReset = () => {
    onChange({
      enabled: eq.enabled,
      preset: 'flat',
      preamp: 0,
      gains: new Array(10).fill(0),
    })
  }

  // Build SVG response curve points
  const curvePoints = eq.gains
    .map((g, idx) => {
      const x = 16 + (idx / 9) * 568
      const y = 36 - (g / 12) * 28
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="10 段均衡器">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h3>10 段参量均衡器 (EQ)</h3>
            <button
              id="btn-eq-bypass"
              type="button"
              className={`pill ${eq.enabled ? 'active' : ''}`}
              style={{ height: 26, padding: '0 10px', fontSize: 11.5 }}
              onClick={() => onChange({ ...eq, enabled: !eq.enabled })}
            >
              {eq.enabled ? '已开启' : '已旁路'}
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleReset}
              title="归零"
            >
              <RotateCcw size={13} />
              <span>重置</span>
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="eq-presets-grid">
          {EQ_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`pill ${eq.preset === preset.id ? 'active' : ''}`}
              onClick={() => handleSelectPreset(preset.id)}
            >
              {preset.name}
            </button>
          ))}
        </div>

        {/* SVG EQ Response Curve */}
        <div
          style={{
            background: 'var(--bg-canvas)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '8px 12px',
            marginBottom: 12,
          }}
        >
          <svg viewBox="0 0 600 72" style={{ width: '100%', height: 64, display: 'block' }}>
            <line x1="16" y1="36" x2="584" y2="36" stroke="var(--border-strong)" strokeDasharray="3 3" />
            <polyline
              fill="none"
              stroke={eq.enabled ? 'var(--accent)' : 'var(--text-tertiary)'}
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={curvePoints}
            />
            {eq.gains.map((g, idx) => {
              const x = 16 + (idx / 9) * 568
              const y = 36 - (g / 12) * 28
              return (
                <circle
                  key={idx}
                  cx={x}
                  cy={y}
                  r="3.5"
                  fill={eq.enabled ? 'var(--accent)' : 'var(--text-tertiary)'}
                />
              )
            })}
          </svg>
        </div>

        {/* 10 Vertical Faders */}
        <div className="eq-sliders-stage" style={{ opacity: eq.enabled ? 1 : 0.45 }}>
          {eq.gains.map((gain, idx) => (
            <div key={EQ_LABELS[idx]} className="eq-band">
              <span className="eq-db">{gain > 0 ? `+${gain}` : gain}dB</span>
              <div className="eq-vertical-wrap">
                <input
                  type="range"
                  className="eq-vertical-slider"
                  min={-12}
                  max={12}
                  step={1}
                  value={gain}
                  onChange={(e) => handleBandChange(idx, Number(e.target.value))}
                  aria-label={`${EQ_LABELS[idx]}Hz 增益`}
                />
              </div>
              <span className="eq-freq-label">{EQ_LABELS[idx]}</span>
            </div>
          ))}
        </div>

        {/* Preamp & Live Spectrum */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            marginBottom: 14,
            padding: '10px 14px',
            background: 'var(--bg-canvas)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', minWidth: 68 }}>
            前置增益
          </span>
          <input
            type="range"
            className="range-slider"
            min={-6}
            max={6}
            step={0.5}
            value={eq.preamp}
            onChange={(e) => onChange({ ...eq, preamp: Number(e.target.value) })}
          />
          <span className="timecode right" style={{ minWidth: 48 }}>
            {eq.preamp > 0 ? `+${eq.preamp}` : eq.preamp} dB
          </span>
        </div>

        <div
          style={{
            background: 'var(--bg-canvas)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
            padding: '10px 14px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 11.5,
              color: 'var(--text-tertiary)',
              marginBottom: 6,
            }}
          >
            <span>实时输出频谱</span>
            <span>Web Audio BiquadFilter 10-Band</span>
          </div>
          <SpectrumVisualizer
            engine={engine}
            isPlaying={isPlaying}
            mode="bars"
            barCount={44}
            height={54}
          />
        </div>
      </div>
    </div>
  )
}
