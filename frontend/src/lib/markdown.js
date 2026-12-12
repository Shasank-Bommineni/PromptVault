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

function findTextPosition(entries, offset) {
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i]
    if (offset >= entry.start && offset <= entry.end) {
      return { node: entry.node, offset: offset - entry.start }
    }
  }
  const last = entries[entries.length - 1]
  return { node: last.node, offset: last.node.nodeValue.length }
}

function replacePlaceholdersInContainer(
  container,
  { placeholders, entityLookup, isShadowTwin, viewMode, placeholderToOriginal }
) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  const entries = []
  let fullText = ''
  let node = walker.nextNode()
  while (node) {
    const len = node.nodeValue ? node.nodeValue.length : 0
    if (len > 0) {
      entries.push({
        node,
        start: fullText.length,
        end: fullText.length + len
      })
      fullText += node.nodeValue
    }
    node = walker.nextNode()
  }

  if (!fullText || entries.length === 0) {
    return { replacedCount: 0, uniqueIds: new Set() }
  }

  const segments =
    placeholders.length > 0
      ? splitByTerms(fullText, placeholders)
      : !isShadowTwin
        ? split(fullText)
        : [{ type: 'text', value: fullText }]

  const matches = []
  let cursor = 0
  for (const seg of segments) {
    const len = seg.value.length
    if (seg.type === 'match' || seg.type === 'placeholder') {
      matches.push({
        value: seg.value,
        start: cursor,
        end: cursor + len
      })
    }
    cursor += len
  }

  if (matches.length === 0) {
    return { replacedCount: 0, uniqueIds: new Set() }
  }

  let replacedCount = 0
  const uniqueIds = new Set()

  // Apply replacements in reverse document order so earlier offsets stay valid,
  // supporting both single-text-node matches and matches split across inline nodes.
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const m = matches[i]
    const ent = entityLookup.get(m.value)
    const entityId = ent?.placeholder ?? m.value

    let markText = m.value
    let markVariant = isShadowTwin ? 'decoy' : 'tag'

    if (viewMode === 'restored') {
      const restoredValue = placeholderToOriginal.get(m.value)
      if (!restoredValue) continue
      markText = restoredValue
      markVariant = 'restored'
    }

    const mark = document.createElement('mark')
    mark.setAttribute('data-entity-id', entityId)
    mark.setAttribute('data-type', ent?.entity_type || 'ENTITY')
    mark.setAttribute('data-variant', markVariant)
    mark.textContent = markText

    const startPos = findTextPosition(entries, m.start)
    const endPos = findTextPosition(entries, m.end)

    const range = document.createRange()
    range.setStart(startPos.node, startPos.offset)
    range.setEnd(endPos.node, endPos.offset)
    range.deleteContents()
    range.insertNode(mark)

    replacedCount += 1
    uniqueIds.add(entityId)
  }

  return { replacedCount, uniqueIds }
}

/**
 * Render markdown to a DOMPurify-sanitized DocumentFragment, then walk text nodes
 * (including placeholders split across inline markdown nodes) to apply
 * Masked (amber) or Restored (green) <mark> entity highlights.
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
  if (!rawMarkdown) {
    return {
      fragment: document.createDocumentFragment(),
      replacedCount: 0,
      uniqueReplacedCount: 0
    }
  }

  const dirtyHtml = md.parse(rawMarkdown)
  const fragment = DOMPurify.sanitize(String(dirtyHtml), PURIFY_CONFIG)
  if (!fragment) {
    return {
      fragment: document.createDocumentFragment(),
      replacedCount: 0,
      uniqueReplacedCount: 0
    }
  }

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

  let replacedCount = 0
  const uniqueIds = new Set()
  const children = Array.from(fragment.childNodes)
  for (const child of children) {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const res = replacePlaceholdersInContainer(child, {
        placeholders,
        entityLookup,
        isShadowTwin,
        viewMode,
        placeholderToOriginal
      })
      replacedCount += res.replacedCount
      for (const id of res.uniqueIds) uniqueIds.add(id)
    } else if (child.nodeType === Node.TEXT_NODE && child.nodeValue) {
      const wrap = document.createElement('span')
      wrap.appendChild(child.cloneNode(true))
      const res = replacePlaceholdersInContainer(wrap, {
        placeholders,
        entityLookup,
        isShadowTwin,
        viewMode,
        placeholderToOriginal
      })
      if (res.replacedCount > 0) {
        const frag = document.createDocumentFragment()
        while (wrap.firstChild) frag.appendChild(wrap.firstChild)
        fragment.replaceChild(frag, child)
        replacedCount += res.replacedCount
        for (const id of res.uniqueIds) uniqueIds.add(id)
      }
    }
  }

  return {
    fragment,
    replacedCount,
    uniqueReplacedCount: uniqueIds.size
  }
}
