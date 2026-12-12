import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, CheckCircle2, Copy, Search, ShieldCheck, X } from 'lucide-react'
import { splitByTerms } from '../lib/highlight.js'

const JSON_TOKEN_RE =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g

function tokenizeJson(jsonString) {
  if (!jsonString) return []
  const tokens = []
  let lastIndex = 0
  for (const match of jsonString.matchAll(JSON_TOKEN_RE)) {
    const idx = match.index ?? 0
    if (idx > lastIndex) {
      tokens.push({ kind: 'punct', value: jsonString.slice(lastIndex, idx) })
    }
    const raw = match[0]
    let kind = 'number'
    if (raw.startsWith('"')) {
      kind = raw.endsWith(':') ? 'key' : 'string'
    } else if (raw === 'true' || raw === 'false' || raw === 'null') {
      kind = 'literal'
    }
    tokens.push({ kind, value: raw })
    lastIndex = idx + raw.length
  }
  if (lastIndex < jsonString.length) {
    tokens.push({ kind: 'punct', value: jsonString.slice(lastIndex) })
  }
  return tokens
}

const TOKEN_CLASSES = {
  key: 'text-[var(--text)] font-medium',
  string: 'text-[var(--green)]',
  number: 'text-[var(--amber)]',
  literal: 'text-[var(--amber)]',
  punct: 'text-[var(--text-muted)]'
}

function countOccurrences(haystack, needle) {
  if (!haystack || !needle) return 0
  let count = 0
  let pos = 0
  while (true) {
    const idx = haystack.indexOf(needle, pos)
    if (idx === -1) break
    count += 1
    pos = idx + needle.length
  }
  return count
}

export default function OutboundDrawer({
  open,
  onClose,
  sanitizeResult,
  onNotify
}) {
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState(false)
  const searchInputRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const timer = setTimeout(() => {
      searchInputRef.current?.focus()
    }, 20)
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  const jsonString = useMemo(() => {
    if (!sanitizeResult?.outbound_payload) return ''
    return JSON.stringify(sanitizeResult.outbound_payload, null, 2)
  }, [sanitizeResult])

  const byteCount = useMemo(() => {
    if (!jsonString) return 0
    return new Blob([jsonString]).size
  }, [jsonString])

  const tokens = useMemo(() => tokenizeJson(jsonString), [jsonString])

  const trimmedQuery = query.trim()
  const matchCount = useMemo(() => {
    if (!trimmedQuery || !jsonString) return 0
    return countOccurrences(jsonString, trimmedQuery)
  }, [jsonString, trimmedQuery])

  if (!open) return null

  const leakPassed = sanitizeResult?.leak_guard?.passed !== false

  const handleCopy = async () => {
    if (!jsonString) return
    try {
      await navigator.clipboard.writeText(jsonString)
      setCopied(true)
      onNotify?.('Outbound request copied', 'success')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      onNotify?.('Unable to copy', 'warn')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose?.()
        }
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="outbound-drawer-title"
        className="w-full max-w-[420px] h-full flex flex-col bg-[var(--panel-raised)] border-l border-[var(--border-strong)] shadow-[0_1px_0_rgba(0,0,0,0.4)] overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border)]">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2
              id="outbound-drawer-title"
              className="text-sm font-semibold text-[var(--text)] truncate"
            >
              Outbound request
            </h2>
            <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap">
              {`${byteCount.toLocaleString()} bytes`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!jsonString}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-well border border-[var(--border)] hover:border-[var(--border-strong)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-40 transition-colors duration-150 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[var(--green)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close outbound request drawer"
              title="Close"
              className="w-7 h-7 inline-flex items-center justify-center rounded-[6px] bg-transparent hover:bg-well text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3 border-b border-[var(--border)]">
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-[6px] border text-xs font-medium ${
              leakPassed
                ? 'bg-[var(--green-bg)] border-[var(--green)]/40 text-[var(--green)]'
                : 'bg-[var(--red-bg)] border-[var(--red)]/40 text-[var(--red)]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {leakPassed
                ? 'Scanned: 0 real secrets found in this request'
                : 'Leak check failed in outbound payload'}
            </span>
          </div>

          <div>
            <label
              htmlFor="outbound-secret-search"
              className="block font-sans text-[11px] uppercase tracking-[0.06em] font-semibold text-[var(--text-muted)] mb-1.5"
            >
              Search for a secret
            </label>
            <div className="relative flex items-center">
              <Search
                className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="outbound-secret-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste any original secret value..."
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                autoComplete="off"
                className="w-full bg-well border border-[var(--border)] rounded-[6px] pl-8 pr-8 py-1.5 font-mono text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear secret search"
                  className="absolute right-1.5 w-6 h-6 inline-flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {trimmedQuery && (
              <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                {matchCount === 0 ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--green)]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Not present</span>
                  </span>
                ) : (
                  <span className="font-mono text-[var(--amber)] tabular-nums">
                    {`${matchCount} ${matchCount === 1 ? 'match' : 'matches'} found`}
                  </span>
                )}
                <span className="font-mono text-[var(--text-muted)] tabular-nums">
                  {`${byteCount.toLocaleString()} B scanned`}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 p-4 overflow-y-auto overflow-x-hidden">
          {!jsonString ? (
            <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
              No outbound payload yet.
            </div>
          ) : (
            <pre
              tabIndex={0}
              className="whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[12.5px] leading-[1.6] bg-well border border-[var(--border)] rounded-[6px] p-3 text-[var(--text)]"
            >
              {tokens.map((tok, idx) => {
                const cls = TOKEN_CLASSES[tok.kind] || 'text-[var(--text)]'
                if (!trimmedQuery || !tok.value.includes(trimmedQuery)) {
                  return (
                    <span key={idx} className={cls}>
                      {tok.value}
                    </span>
                  )
                }
                const parts = splitByTerms(tok.value, [trimmedQuery])
                return (
                  <span key={idx} className={cls}>
                    {parts.map((part, pIdx) =>
                      part.type === 'match' ? (
                        <mark
                          key={pIdx}
                          className="bg-[var(--amber-bg-active)] text-[var(--amber)] rounded-[3px] px-[1px]"
                        >
                          {part.value}
                        </mark>
                      ) : (
                        <React.Fragment key={pIdx}>{part.value}</React.Fragment>
                      )
                    )}
                  </span>
                )
              })}
            </pre>
          )}
        </div>
      </aside>
    </div>
  )
}
