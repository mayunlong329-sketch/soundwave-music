export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const mm = String(mins).padStart(2, '0')
  const ss = String(secs).padStart(2, '0')
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`
}

export function formatPlayCount(count?: number): string {
  if (!count || count <= 0) return ''
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`
  return String(count)
}

export function sourceLabel(source: 'audius' | 'archive' | 'radio' | 'local'): string {
  switch (source) {
    case 'audius':
      return 'Audius'
    case 'archive':
      return '开放档案'
    case 'radio':
      return '在线电台'
    case 'local':
      return '本地音频'
  }
}
