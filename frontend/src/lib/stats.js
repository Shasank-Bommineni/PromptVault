import { splitByTerms } from './highlight.js'

/**
 * Single source of truth for all entity, vault, and restoration counts shown in the UI.
 * - matches: total detected entity occurrences
 * - unique: distinct original values (= vault size)
 */
export function getStats(
  sanitizeResult,
  analyzeResult,
  vaultStats,
  renderedStats = null
) {
  const entities = sanitizeResult?.entities || analyzeResult?.entities || []
  const matches = entities.length

  const uniqueMap = new Map()
  const occurrencesByPlaceholder = new Map()

  for (const ent of entities) {
    const key =
      ent?.placeholder || `${ent?.entity_type}:${ent?.start}:${ent?.end}`
    const existing = uniqueMap.get(key)
    if (existing) {
      existing.occurrences += 1
    } else {
      uniqueMap.set(key, {
        ...ent,
        occurrences: 1
      })
    }
    if (ent?.placeholder) {
      occurrencesByPlaceholder.set(
        ent.placeholder,
        (occurrencesByPlaceholder.get(ent.placeholder) || 0) + 1
      )
    }
  }

  const uniqueEntities = Array.from(uniqueMap.values())
  const unique = uniqueEntities.length

  const restoredTotal =
    renderedStats && typeof renderedStats.replacedCount === 'number'
      ? renderedStats.replacedCount
      : analyzeResult?.rehydration?.replaced ?? 0
  let restoredUnique =
    renderedStats && typeof renderedStats.uniqueReplacedCount === 'number'
      ? renderedStats.uniqueReplacedCount
      : 0

  if (
    !(renderedStats && typeof renderedStats.uniqueReplacedCount === 'number') &&
    analyzeResult &&
    restoredTotal > 0
  ) {
    const raw = analyzeResult.raw_response_text || ''
    const isShadowTwin = analyzeResult.masking_mode === 'SHADOW_TWIN'
    const analyzePlaceholders = Array.from(
      new Set(
        (analyzeResult.entities || [])
          .map((e) => e.placeholder)
          .filter(Boolean)
      )
    )

    if (analyzePlaceholders.length > 0) {
      const matched = new Set()
      for (const seg of splitByTerms(raw, analyzePlaceholders)) {
        if (seg.type === 'match') {
          matched.add(seg.value)
        }
      }
      if (!isShadowTwin && matched.size < analyzePlaceholders.length) {
        const normLookup = new Map(
          analyzePlaceholders.map((p) => [
            p.startsWith('[[') && p.endsWith(']]')
              ? p.slice(2, -2).trim().toUpperCase()
              : p.trim().toUpperCase(),
            p
          ])
        )
        const tolerantRe =
          /\[\s*\[\s*[A-Za-z0-9_]+?\s*\]\s*\]|\[\s*[A-Za-z0-9_]+_\d+\s*\]|\b[A-Za-z][A-Za-z0-9_]*_\d+\b/g
        for (const m of raw.matchAll(tolerantRe)) {
          const inner = m[0]
            .replace(/^\[+\s*|\s*\]+$/g, '')
            .trim()
            .toUpperCase()
          const canonical = normLookup.get(inner)
          if (canonical) matched.add(canonical)
        }
      }
      restoredUnique = Math.min(matched.size, restoredTotal)
    }
  }

  const vaultEntries = vaultStats?.entries ?? 0

  return {
    matches,
    unique,
    uniqueEntities,
    occurrencesByPlaceholder,
    restoredTotal,
    restoredUnique,
    vaultEntries
  }
}
