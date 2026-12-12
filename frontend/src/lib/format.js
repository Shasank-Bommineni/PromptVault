export function formatTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
}

export function formatPercent(ratio) {
  const num = Number(ratio || 0) * 100
  return `${num.toFixed(1)}%`
}

export function countLines(text) {
  if (!text) return 0
  return text.split(/\r\n|\r|\n/).length
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds || 0)))
  const mins = Math.floor(s / 60)
  const secs = s % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}
