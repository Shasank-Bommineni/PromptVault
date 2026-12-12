export const PLACEHOLDER_RE = /(\[\[[A-Z0-9_]+\]\])/g

export function split(text) {
  if (!text) return []
  const parts = text.split(PLACEHOLDER_RE)
  const out = []
  for (let i = 0; i < parts.length; i += 1) {
    const val = parts[i]
    if (!val) continue
    if (i % 2 === 1) {
      out.push({ type: 'placeholder', value: val })
    } else {
      out.push({ type: 'text', value: val })
    }
  }
  return out
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function splitByTerms(text, terms) {
  if (!text) return []
  const unique = Array.from(new Set((terms || []).filter((t) => typeof t === 'string' && t.length > 0)))
  if (unique.length === 0) return [{ type: 'text', value: text }]

  unique.sort((a, b) => b.length - a.length)
  const pattern = new RegExp(`(${unique.map(escapeRegExp).join('|')})`, 'g')
  const parts = text.split(pattern)
  const termSet = new Set(unique)

  return parts
    .filter((val) => val.length > 0)
    .map((val) => ({
      type: termSet.has(val) ? 'match' : 'text',
      value: val
    }))
}

export function truncateHash(h, n = 16) {
  if (!h) return '—'
  return h.length > n ? `${h.slice(0, n)}…` : h
}

export function bytes(n) {
  const num = Number(n || 0)
  if (num < 1024) return `${num} B`
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} kB`
  return `${(num / (1024 * 1024)).toFixed(2)} MB`
}
