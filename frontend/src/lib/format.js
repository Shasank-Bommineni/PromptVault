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
