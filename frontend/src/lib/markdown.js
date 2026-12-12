import DOMPurify from 'dompurify'
import { Marked } from 'marked'
import { split, splitByTerms } from './highlight.js'

const md = new Marked({
  gfm: true,
  breaks: true,
  async: false
})

const PURIFY_CONFIG = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: [
    'style',
    'script',
    'iframe',
    'object',
    'embed',
    'form',
    'input',
    'textarea',
    'button',
    'select'
  ],
  FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick'],
  RETURN_DOM_FRAGMENT: true
}

/**
 * Derive placeholder -> original secret mapping from local input text,
 * falling back to raw/restored response alignment if input changed.
 */
export function buildPlaceholderRestoreMap(
  rawResponseText,
  restoredResponseText,
  entities,
  composedLocal
) {
  const map = new Map()
  const list = entities || []

  if (composedLocal) {
    for (const ent of list) {
      if (typeof ent?.start !== 'number' || typeof ent?.end !== 'number') continue
      if (ent.end <= composedLocal.length) {
        const slice = composedLocal.slice(ent.start, ent.end)
        if (slice && slice.length === ent.length) {
          map.set(ent.placeholder, slice)
        }
      }
    }
  }

  const missing = list.some((ent) => ent?.placeholder && !map.has(ent.placeholder))
  if (missing && rawResponseText && restoredResponseText && rawResponseText !== restoredResponseText) {
    const placeholders = list.map((e) => e.placeholder).filter(Boolean)
    const segs = splitByTerms(rawResponseText, placeholders)
    let cursor = 0
    for (let i = 0; i < segs.length; i += 1) {
      const seg = segs[i]
      if (seg.type === 'text') {
        if (!restoredResponseText.startsWith(seg.value, cursor)) break
        cursor += seg.value.length
        continue
      }
      const next = segs[i + 1]
      if (!next) {
        map.set(seg.value, restoredResponseText.slice(cursor))
        cursor = restoredResponseText.length
      } else if (next.type === 'text') {
        const nextIdx = restoredResponseText.indexOf(next.value, cursor)
        if (nextIdx === -1) break
        map.set(seg.value, restoredResponseText.slice(cursor, nextIdx))
        cursor = nextIdx
      }
    }
  }

  return map
}

/**
 * Render markdown to a DOMPurify-sanitized DocumentFragment, then walk text nodes
 * to apply Masked (amber) or Restored (green) <mark> entity highlights.
 */
export function renderMarkdownFragment(
  rawMarkdown,
  {
    viewMode = 'restored',
    isShadowTwin = true,
    entities = [],
    placeholderToOriginal = new Map()
  } = {}
) {
  if (!rawMarkdown) return document.createDocumentFragment()

  const dirtyHtml = md.parse(rawMarkdown)
  const fragment = DOMPurify.sanitize(String(dirtyHtml), PURIFY_CONFIG)
  if (!fragment) return document.createDocumentFragment()

  const entityLookup = new Map()
  const placeholders = []
  for (const ent of entities || []) {
    if (ent?.placeholder && !entityLookup.has(ent.placeholder)) {
      entityLookup.set(ent.placeholder, ent)
      placeholders.push(ent.placeholder)
    }
  }

  // Unwrap autolinked anchors that only wrap a masked placeholder (e.g. decoy emails),
  // and harden external links with rel="noopener noreferrer" + target="_blank".
  const anchors = Array.from(fragment.querySelectorAll('a'))
  for (const a of anchors) {
    const txt = (a.textContent || '').trim()
    if (entityLookup.has(txt)) {
      const parent = a.parentNode
      if (parent) {
        while (a.firstChild) {
          parent.insertBefore(a.firstChild, a)
        }
        parent.removeChild(a)
      }
    } else {
      a.setAttribute('target', '_blank')
      a.setAttribute('rel', 'noopener noreferrer')
    }
  }

  // Walk text nodes AFTER markdown rendering and HTML sanitization.
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT)
  const textNodes = []
  let current = walker.nextNode()
  while (current) {
    if (current.nodeValue) {
      textNodes.push(current)
    }
    current = walker.nextNode()
  }

  for (const textNode of textNodes) {
    const value = textNode.nodeValue
    const segments =
      placeholders.length > 0
        ? splitByTerms(value, placeholders)
        : !isShadowTwin
          ? split(value)
          : [{ type: 'text', value }]

    const hasToken = segments.some(
      (seg) => seg.type === 'match' || seg.type === 'placeholder'
    )
    if (!hasToken) continue

    const replacement = document.createDocumentFragment()
    for (const seg of segments) {
      const isToken = seg.type === 'match' || seg.type === 'placeholder'
      if (!isToken) {
        replacement.appendChild(document.createTextNode(seg.value))
        continue
      }

      const ent = entityLookup.get(seg.value)
      if (viewMode === 'restored') {
        const restoredValue = placeholderToOriginal.get(seg.value)
        if (!restoredValue) {
          replacement.appendChild(document.createTextNode(seg.value))
          continue
        }
        const mark = document.createElement('mark')
        mark.setAttribute('data-entity-id', ent?.placeholder ?? seg.value)
        mark.setAttribute('data-type', ent?.entity_type || 'ENTITY')
        mark.setAttribute('data-variant', 'restored')
        mark.textContent = restoredValue
        replacement.appendChild(mark)
      } else {
        const mark = document.createElement('mark')
        mark.setAttribute('data-entity-id', ent?.placeholder ?? seg.value)
        mark.setAttribute('data-type', ent?.entity_type || 'ENTITY')
        mark.setAttribute('data-variant', isShadowTwin ? 'decoy' : 'tag')
        mark.textContent = seg.value
        replacement.appendChild(mark)
      }
    }

    textNode.parentNode?.replaceChild(replacement, textNode)
  }

  return fragment
}
