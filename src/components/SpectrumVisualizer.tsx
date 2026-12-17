import { useEffect, useRef } from 'react'
import type { SoundWaveAudioEngine } from '../engine/audioEngine'

interface SpectrumVisualizerProps {
  engine: SoundWaveAudioEngine | null
  isPlaying: boolean
  mode?: 'bars' | 'wave' | 'mini'
  barCount?: number
  height?: number
  className?: string
}

export function SpectrumVisualizer({
  engine,
  isPlaying,
  mode = 'bars',
  barCount = 40,
  height = 88,
  className = '',
}: SpectrumVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const peaksRef = useRef<Float32Array>(new Float32Array(barCount))
  const smoothRef = useRef<Float32Array>(new Float32Array(barCount))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    const bins = new Uint8Array(barCount)

    if (peaksRef.current.length !== barCount) {
      peaksRef.current = new Float32Array(barCount)
      smoothRef.current = new Float32Array(barCount)
    }

    const renderFrame = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      const targetW = Math.max(1, Math.floor(rect.width * dpr))
      const targetH = Math.max(1, Math.floor(rect.height * dpr))

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }

      ctx.save()
      ctx.scale(dpr, dpr)
      const w = rect.width
      const h = rect.height
      ctx.clearRect(0, 0, w, h)

      if (engine && isPlaying) {
        engine.getFrequencyData(bins)
      } else {
        bins.fill(0)
      }

      const style = getComputedStyle(document.documentElement)
      const accent = style.getPropertyValue('--accent').trim() || '#E85D3F'
      const accentSoft = style.getPropertyValue('--accent-muted').trim() || 'rgba(232, 93, 63, 0.35)'
      const trackLine = style.getPropertyValue('--border-subtle').trim() || 'rgba(255,255,255,0.08)'

      if (mode === 'wave') {
        ctx.beginPath()
        ctx.strokeStyle = trackLine
        ctx.lineWidth = 1
        ctx.moveTo(0, h / 2)
        ctx.lineTo(w, h / 2)
        ctx.stroke()

        ctx.beginPath()
        ctx.strokeStyle = accent
        ctx.lineWidth = 2
        ctx.lineJoin = 'round'
        const slice = w / Math.max(1, barCount - 1)
        for (let i = 0; i < barCount; i++) {
          const targetVal = bins[i] / 255
          smoothRef.current[i] += (targetVal - smoothRef.current[i]) * 0.25
          const amp = smoothRef.current[i] * (h * 0.42)
          const sign = i % 2 === 0 ? 1 : -1
          const x = i * slice
          const y = h / 2 + amp * sign
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      } else {
        const gap = mode === 'mini' ? 2 : 4
        const barW = Math.max(2, (w - gap * (barCount - 1)) / barCount)
        const minBarH = mode === 'mini' ? 2 : 3

        for (let i = 0; i < barCount; i++) {
          const targetVal = bins[i] / 255
          smoothRef.current[i] += (targetVal - smoothRef.current[i]) * 0.28
          const val = smoothRef.current[i]
          const barH = Math.max(minBarH, val * (h - (mode === 'mini' ? 2 : 10)))
          const x = i * (barW + gap)
          const y = h - barH

          if (mode === 'bars') {
            if (barH > peaksRef.current[i]) {
              peaksRef.current[i] = barH
            } else {
              peaksRef.current[i] = Math.max(minBarH, peaksRef.current[i] - 0.85)
            }
          }

          ctx.fillStyle = val > 0.04 ? accent : accentSoft
          const radius = Math.min(2, barW / 2)
          ctx.beginPath()
          ctx.roundRect(x, y, barW, barH, [radius, radius, 0, 0])
          ctx.fill()

          if (mode === 'bars' && peaksRef.current[i] > minBarH + 3) {
            ctx.fillStyle = 'rgba(245, 243, 239, 0.72)'
            ctx.fillRect(x, h - peaksRef.current[i] - 3, barW, 2)
          }
        }
      }

      ctx.restore()

      const stillSettling = smoothRef.current.some((v) => v > 0.008)
      if (isPlaying || stillSettling) {
        rafId = window.requestAnimationFrame(renderFrame)
      }
    }

    rafId = window.requestAnimationFrame(renderFrame)
    return () => window.cancelAnimationFrame(rafId)
  }, [engine, isPlaying, mode, barCount])

  return (
    <canvas
      ref={canvasRef}
      className={`spectrum-canvas ${className}`}
      style={{ height: `${height}px`, width: '100%', display: 'block' }}
      aria-label="实时音频频谱可视化"
    />
  )
}
