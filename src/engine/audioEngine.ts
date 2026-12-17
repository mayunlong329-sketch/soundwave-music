import { EQ_FREQUENCIES } from '../services/storageService'
import type { EqState } from '../types/music'

export type EnginePlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

export interface AudioEngineCallbacks {
  onTimeUpdate: (currentTime: number, duration: number) => void
  onStateChange: (state: EnginePlaybackState) => void
  onEnded: () => void
  onError: (message: string) => void
}

export class SoundWaveAudioEngine {
  private corsAudio: HTMLAudioElement
  private directAudio: HTMLAudioElement
  private activeAudio: HTMLAudioElement
  private usingDirectFallback = false

  private audioCtx: AudioContext | null = null
  private sourceNode: MediaElementAudioSourceNode | null = null
  private preampNode: GainNode | null = null
  private eqNodes: BiquadFilterNode[] = []
  private analyser: AnalyserNode | null = null
  private eqState: EqState = {
    enabled: true,
    preset: 'flat',
    preamp: 0,
    gains: new Array(10).fill(0),
  }

  private volume = 0.82
  private currentUrl = ''
  private loadGeneration = 0
  private callbacks: AudioEngineCallbacks

  constructor(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks

    this.corsAudio = new Audio()
    this.corsAudio.crossOrigin = 'anonymous'
    this.corsAudio.preload = 'auto'

    this.directAudio = new Audio()
    this.directAudio.preload = 'auto'

    this.activeAudio = this.corsAudio
    this.bindAudioEvents(this.corsAudio, false)
    this.bindAudioEvents(this.directAudio, true)
  }

  private bindAudioEvents(el: HTMLAudioElement, isDirect: boolean): void {
    el.addEventListener('timeupdate', () => {
      if (this.activeAudio !== el) return
      const dur = Number.isFinite(el.duration) ? el.duration : 0
      this.callbacks.onTimeUpdate(el.currentTime || 0, dur)
    })

    el.addEventListener('durationchange', () => {
      if (this.activeAudio !== el) return
      const dur = Number.isFinite(el.duration) ? el.duration : 0
      this.callbacks.onTimeUpdate(el.currentTime || 0, dur)
    })

    el.addEventListener('playing', () => {
      if (this.activeAudio !== el) return
      this.callbacks.onStateChange('playing')
    })

    el.addEventListener('pause', () => {
      if (this.activeAudio !== el) return
      if (!el.ended) {
        this.callbacks.onStateChange('paused')
      }
    })

    el.addEventListener('waiting', () => {
      if (this.activeAudio !== el) return
      this.callbacks.onStateChange('loading')
    })

    el.addEventListener('ended', () => {
      if (this.activeAudio !== el) return
      this.callbacks.onEnded()
    })

    el.addEventListener('error', () => {
      if (this.activeAudio !== el) return
      // If CORS-enabled element failed (common for live radio streams in browser preview),
      // transparently retry on direct audio element without CORS restrictions.
      if (!isDirect && this.currentUrl && !this.usingDirectFallback) {
        this.usingDirectFallback = true
        this.switchToDirectAndPlay(this.currentUrl, this.loadGeneration)
        return
      }
      this.callbacks.onStateChange('error')
      this.callbacks.onError('音频流加载失败或该源暂不可访问，请尝试切换其他曲目或电台')
    })
  }

  private ensureWebAudioGraph(): void {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume()
      }
      return
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return

    const ctx = new AudioCtx()
    const source = ctx.createMediaElementSource(this.corsAudio)
    const preamp = ctx.createGain()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.82

    const filters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = ctx.createBiquadFilter()
      if (idx === 0) {
        filter.type = 'lowshelf'
      } else if (idx === EQ_FREQUENCIES.length - 1) {
        filter.type = 'highshelf'
      } else {
        filter.type = 'peaking'
        filter.Q.value = 1.4
      }
      filter.frequency.value = freq
      filter.gain.value = 0
      return filter
    })

    source.connect(preamp)
    let prev: AudioNode = preamp
    for (const f of filters) {
      prev.connect(f)
      prev = f
    }
    prev.connect(analyser)
    analyser.connect(ctx.destination)

    this.audioCtx = ctx
    this.sourceNode = source
    this.preampNode = preamp
    this.eqNodes = filters
    this.analyser = analyser

    this.applyEq(this.eqState)
  }

  private stopBoth(): void {
    this.corsAudio.pause()
    this.directAudio.pause()
    this.corsAudio.removeAttribute('src')
    this.directAudio.removeAttribute('src')
    this.corsAudio.load()
    this.directAudio.load()
  }

  private switchToDirectAndPlay(url: string, gen: number): void {
    if (gen !== this.loadGeneration) return
    this.corsAudio.pause()
    this.corsAudio.removeAttribute('src')
    this.corsAudio.load()

    this.activeAudio = this.directAudio
    this.directAudio.volume = this.volume
    this.directAudio.src = url
    this.directAudio.load()

    this.callbacks.onStateChange('loading')
    this.directAudio.play().catch(() => {
      if (gen !== this.loadGeneration) return
      this.callbacks.onStateChange('error')
      this.callbacks.onError('无法播放该音频源，请检查网络或尝试下一首')
    })
  }

  public async loadAndPlay(url: string, preferDirect = false): Promise<void> {
    this.loadGeneration += 1
    const gen = this.loadGeneration
    this.currentUrl = url
    this.stopBoth()
    this.callbacks.onStateChange('loading')

    const isElectron = Boolean(window.soundwaveDesktop?.isElectron)
    const shouldUseDirect = preferDirect && !isElectron

    if (shouldUseDirect) {
      this.usingDirectFallback = true
      this.switchToDirectAndPlay(url, gen)
      return
    }

    this.usingDirectFallback = false
    this.activeAudio = this.corsAudio
    this.ensureWebAudioGraph()
    this.corsAudio.volume = this.volume
    this.corsAudio.src = url
    this.corsAudio.load()

    try {
      await this.corsAudio.play()
    } catch (err) {
      if (gen !== this.loadGeneration) return
      // Retry via direct audio if play rejected due to CORS/source error
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        this.callbacks.onStateChange('paused')
        return
      }
      this.usingDirectFallback = true
      this.switchToDirectAndPlay(url, gen)
    }
  }

  public async play(): Promise<void> {
    if (!this.currentUrl) return
    if (!this.usingDirectFallback) {
      this.ensureWebAudioGraph()
    }
    try {
      await this.activeAudio.play()
    } catch {
      this.callbacks.onError('播放未能启动，请点击重试')
    }
  }

  public pause(): void {
    this.activeAudio.pause()
  }

  public seek(seconds: number): void {
    if (!Number.isFinite(seconds)) return
    const dur = this.activeAudio.duration
    if (Number.isFinite(dur) && dur > 0) {
      this.activeAudio.currentTime = Math.max(0, Math.min(seconds, dur))
    }
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v))
    this.corsAudio.volume = this.volume
    this.directAudio.volume = this.volume
  }

  public fadeOutAndPause(durationMs = 2000): void {
    const startVol = this.volume
    const steps = 20
    const interval = durationMs / steps
    let step = 0
    const timer = window.setInterval(() => {
      step += 1
      const ratio = Math.max(0, 1 - step / steps)
      this.activeAudio.volume = startVol * ratio
      if (step >= steps) {
        window.clearInterval(timer)
        this.pause()
        this.activeAudio.volume = startVol
      }
    }, interval)
  }

  public applyEq(eq: EqState): void {
    this.eqState = eq
    if (!this.audioCtx || this.eqNodes.length !== 10 || !this.preampNode) return

    const now = this.audioCtx.currentTime
    const dbToLinear = (db: number) => Math.pow(10, db / 20)

    this.preampNode.gain.setTargetAtTime(eq.enabled ? dbToLinear(eq.preamp) : 1, now, 0.02)
    this.eqNodes.forEach((node, idx) => {
      const gain = eq.enabled ? eq.gains[idx] || 0 : 0
      node.gain.setTargetAtTime(gain, now, 0.02)
    })
  }

  public isEqActiveOnCurrentStream(): boolean {
    return !this.usingDirectFallback && this.eqState.enabled
  }

  public getFrequencyData(target: Uint8Array): { hasRealFft: boolean } {
    if (!this.usingDirectFallback && this.analyser && !this.corsAudio.paused) {
      const buf = new Uint8Array(this.analyser.frequencyBinCount)
      this.analyser.getByteFrequencyData(buf)
      const hasSignal = buf.some((v) => v > 2)
      if (hasSignal) {
        const step = buf.length / target.length
        for (let i = 0; i < target.length; i++) {
          target[i] = buf[Math.min(buf.length - 1, Math.floor(i * step))]
        }
        return { hasRealFft: true }
      }
    }

    // Gentle acoustic envelope fallback when direct non-CORS stream is playing
    if (!this.activeAudio.paused) {
      const t = performance.now() / 1000
      for (let i = 0; i < target.length; i++) {
        const norm = i / target.length
        const bassWeight = Math.exp(-norm * 1.4)
        const wave =
          0.48 +
          0.26 * Math.sin(t * 4.2 + i * 0.55) +
          0.18 * Math.cos(t * 7.1 - i * 0.85) +
          0.08 * Math.sin(t * 11.3 + i * 1.4)
        target[i] = Math.max(12, Math.min(235, Math.round(wave * bassWeight * 230)))
      }
      return { hasRealFft: false }
    }

    target.fill(0)
    return { hasRealFft: false }
  }

  public destroy(): void {
    this.stopBoth()
    this.sourceNode?.disconnect()
    this.preampNode?.disconnect()
    this.eqNodes.forEach((n) => n.disconnect())
    this.analyser?.disconnect()
    if (this.audioCtx) {
      void this.audioCtx.close()
    }
  }
}
