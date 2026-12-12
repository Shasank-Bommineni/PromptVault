import React, { useEffect, useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import PlaceholderChip from './PlaceholderChip.jsx'
import { renderMarkdownFragment } from '../lib/markdown.js'

const VOID_TAGS = new Set(['br', 'hr', 'img', 'wbr'])

function FencedCodeBlock({ codeText, children, onNotify }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText)
      setCopied(true)
      onNotify?.('Code block copied', 'success')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      onNotify?.('Unable to copy', 'warn')
    }
  }

  return (
    <div className="relative group my-2.5">
      <button
        type="button"
        onClick={handleCopy}
        title="Copy code"
        aria-label="Copy code"
        className="absolute top-2 right-2 w-7 h-7 inline-flex items-center justify-center rounded-md bg-[var(--panel-raised)] border border-[var(--border)] text-muted hover:text-ink opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity duration-150 cursor-pointer"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-[var(--green)]" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>
      <pre>{children}</pre>
    </div>
  )
}

function domNodeToReact(node, key, onNotify, restoreFlashing) {
  if (!node) return null

  if (node.nodeType === Node.TEXT_NODE) {
    return node.nodeValue
  }

  if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
    return Array.from(node.childNodes).map((child, idx) =>
      domNodeToReact(child, `${key}-${idx}`, onNotify, restoreFlashing)
    )
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null
  }

  const tag = node.tagName.toLowerCase()

  if (tag === 'mark') {
    const entityId = node.getAttribute('data-entity-id') || undefined
    const entityType = node.getAttribute('data-type') || undefined
    const variant = node.getAttribute('data-variant') || 'tag'
    return (
      <PlaceholderChip
        key={key}
        value={node.textContent || ''}
        entityId={entityId}
        entityType={entityType}
        variant={variant}
        restoreFlashing={variant === 'restored' ? restoreFlashing : false}
      />
    )
  }

  const children = VOID_TAGS.has(tag)
    ? undefined
    : Array.from(node.childNodes).map((child, idx) =>
        domNodeToReact(child, `${key}-${idx}`, onNotify, restoreFlashing)
      )

  if (tag === 'pre') {
    return (
      <FencedCodeBlock
        key={key}
        codeText={node.textContent || ''}
        onNotify={onNotify}
      >
        {children}
      </FencedCodeBlock>
    )
  }

  const props = { key }
  if (tag === 'a') {
    const href = node.getAttribute('href')
    if (href) props.href = href
    props.target = '_blank'
    props.rel = 'noopener noreferrer'
  } else if (tag === 'th' || tag === 'td') {
    const colspan = node.getAttribute('colspan')
    const rowspan = node.getAttribute('rowspan')
    const align = node.getAttribute('align')
    if (colspan) props.colSpan = Number(colspan)
    if (rowspan) props.rowSpan = Number(rowspan)
    if (align) props.align = align
  } else if (tag === 'ol') {
    const start = node.getAttribute('start')
    if (start) props.start = Number(start)
  }

  return React.createElement(tag, props, children)
}

export default function MarkdownOutput({
  rawMarkdown,
  viewMode,
  isShadowTwin,
  entities,
  placeholderToOriginal,
  restoreFlashing = false,
  onRenderedStats,
  onNotify
}) {
  const { rendered, replacedCount, uniqueReplacedCount } = useMemo(() => {
    const result = renderMarkdownFragment(rawMarkdown, {
      viewMode,
      isShadowTwin,
      entities,
      placeholderToOriginal
    })
    return {
      rendered: domNodeToReact(result.fragment, 'md', onNotify, restoreFlashing),
      replacedCount: result.replacedCount,
      uniqueReplacedCount: result.uniqueReplacedCount
    }
  }, [
    rawMarkdown,
    viewMode,
    isShadowTwin,
    entities,
    placeholderToOriginal,
    restoreFlashing,
    onNotify
  ])

  useEffect(() => {
    onRenderedStats?.({ replacedCount, uniqueReplacedCount })
  }, [replacedCount, uniqueReplacedCount, onRenderedStats])

  return <div className="pv-markdown">{rendered}</div>
}
