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

const TOLERANT_TAG_RE =
  /\[\s*\[\s*[A-Za-z0-9_]+?\s*\]\s*\]|\[\s*[A-Za-z0-9_]+_\d+\s*\]|\b[A-Za-z][A-Za-z0-9_]*_\d+\b/g

function alignSegments(
  inputSegments,
  restoredText,
  entityTypeByPlaceholder,
  sortedKnownTerms,
  knownMeta
) {
  const out = []
  let cursor = 0

  for (let i = 0; i < inputSegments.length; i += 1) {
    const seg = inputSegments[i]
    if (seg.type === 'text') {
      if (!restoredText.startsWith(seg.value, cursor)) return null
      out.push({ type: 'text', value: seg.value })
      cursor += seg.value.length
      continue
    }

    const next = inputSegments[i + 1]
    let restoredVal = null

    if (!next) {
      restoredVal = restoredText.slice(cursor)
      cursor = restoredText.length
    } else if (next.type === 'text') {
      const matchedKnown = sortedKnownTerms.find(
        (term) =>
          restoredText.startsWith(term, cursor) &&
          restoredText.startsWith(next.value, cursor + term.length)
      )
      if (matchedKnown !== undefined) {
        restoredVal = matchedKnown
        cursor += matchedKnown.length
      } else {
        const nextIdx = restoredText.indexOf(next.value, cursor)
        if (nextIdx === -1) return null
        restoredVal = restoredText.slice(cursor, nextIdx)
        cursor = nextIdx
      }
    } else if (restoredText.startsWith(seg.value, cursor)) {
      restoredVal = seg.value
      cursor += seg.value.length
    } else {
      const matchedKnown = sortedKnownTerms.find((term) =>
        restoredText.startsWith(term, cursor)
      )
      if (!matchedKnown) return null
      restoredVal = matchedKnown
      cursor += matchedKnown.length
    }

    if (!restoredVal) continue
    if (restoredVal === seg.value) {
      out.push({ type: 'text', value: restoredVal })
    } else {
      const knownInfo = knownMeta.get(restoredVal)
      const entityType =
        entityTypeByPlaceholder.get(seg.value) ||
        (typeof knownInfo === 'string' ? knownInfo : knownInfo?.entityType)
      const entityId =
        (entityTypeByPlaceholder.has(seg.value) ? seg.value : undefined) ||
        (typeof knownInfo === 'object' ? knownInfo?.entityId : undefined) ||
        seg.value
      out.push({ type: 'match', value: restoredVal, entityType, entityId })
    }
  }

  if (cursor !== restoredText.length) return null
  if (out.map((s) => s.value).join('') !== restoredText) return null
  return out
}

/**
 * Segment restored external output so restored placeholders/decoys can be highlighted
 * without persisting raw secret mappings in client state.
 */
export function splitRestoredOutput(
  inputText,
  restoredText,
  { sessionEntities = [], knownTerms = [], knownMeta = new Map() } = {}
) {
  if (!restoredText) return []
  if (!inputText || inputText === restoredText) {
    return [{ type: 'text', value: restoredText }]
  }

  const sortedKnownTerms = Array.from(
    new Set((knownTerms || []).filter((t) => typeof t === 'string' && t.length > 0))
  ).sort((a, b) => b.length - a.length)

  const entityTypeByPlaceholder = new Map()
  const candidateTokens = []
  for (const ent of sessionEntities) {
    if (ent?.placeholder) {
      entityTypeByPlaceholder.set(ent.placeholder, ent.entity_type)
      candidateTokens.push(ent.placeholder)
    }
  }
  for (const match of inputText.matchAll(TOLERANT_TAG_RE)) {
    if (match[0]) candidateTokens.push(match[0])
  }

  const inputSegments = splitByTerms(inputText, candidateTokens)
  if (inputSegments.some((s) => s.type === 'match')) {
    const aligned = alignSegments(
      inputSegments,
      restoredText,
      entityTypeByPlaceholder,
      sortedKnownTerms,
      knownMeta
    )
    if (aligned) return aligned
  }

  if (sortedKnownTerms.length > 0) {
    return splitByTerms(restoredText, sortedKnownTerms).map((seg) => {
      if (seg.type !== 'match') return seg
      const knownInfo = knownMeta.get(seg.value)
      return {
        ...seg,
        entityType:
          typeof knownInfo === 'string' ? knownInfo : knownInfo?.entityType,
        entityId: typeof knownInfo === 'object' ? knownInfo?.entityId : undefined
      }
    })
  }

  return [{ type: 'text', value: restoredText }]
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

const ENTITY_TYPE_LABELS = {
  PRIVATE_KEY: 'Private key',
  AWS_SECRET_ACCESS_KEY: 'AWS secret access key',
  AWS_ACCESS_KEY_ID: 'AWS access key',
  DB_URI_POSTGRES: 'Postgres URI',
  DB_URI_MONGO: 'MongoDB URI',
  DB_URI_MYSQL: 'MySQL URI',
  DB_URI_REDIS: 'Redis URI',
  DB_URI_AMQP: 'AMQP URI',
  DB_URI_MSSQL: 'MSSQL URI',
  DB_URI_COCKROACH: 'CockroachDB URI',
  PASSWORD: 'Password',
  BEARER_TOKEN: 'Bearer token',
  JWT: 'JWT token',
  ANTHROPIC_API_KEY: 'Anthropic API key',
  GCP_API_KEY: 'GCP API key',
  OPENAI_API_KEY: 'OpenAI API key',
  STRIPE_KEY: 'Stripe key',
  GITHUB_TOKEN: 'GitHub token',
  SLACK_TOKEN: 'Slack token',
  CREDIT_CARD: 'Credit card',
  SSN: 'SSN',
  AADHAAR: 'Aadhaar',
  PAN_CARD: 'PAN card',
  EMAIL: 'Email address',
  PHONE: 'Phone number',
  IPV4: 'IPv4 address',
  ACCOUNT_NUMBER: 'Account number',
  MRN: 'MRN',
  NAME: 'Name',
  DATE_OF_BIRTH: 'Date of birth',
  ADDRESS: 'Address'
}

export function formatEntityLabel(entityType) {
  if (!entityType) return 'Protected entity'
  if (ENTITY_TYPE_LABELS[entityType]) return ENTITY_TYPE_LABELS[entityType]
  const raw = entityType.startsWith('CUSTOM_')
    ? entityType.slice(7)
    : entityType
  const words = raw.toLowerCase().replace(/_/g, ' ').trim()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Protected entity'
}

export function maskSecretPreview(value) {
  if (!value) return '••••'
  const str = String(value)
  if (str.length <= 4) return '•'.repeat(str.length)
  if (str.length <= 9) return `${str.slice(0, 2)}…${str.slice(-2)}`
  return `${str.slice(0, 4)}…${str.slice(-5)}`
}
