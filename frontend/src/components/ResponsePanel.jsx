import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Copy,
  Loader2,
  RotateCcw,
  X
} from 'lucide-react'
import MarkdownOutput from './MarkdownOutput.jsx'
import Panel from './Panel.jsx'
import PlaceholderChip from './PlaceholderChip.jsx'
import { useReducedMotion } from '../hooks/useReducedMotion.js'
import { splitRestoredOutput } from '../lib/highlight.js'
import { buildPlaceholderRestoreMap } from '../lib/markdown.js'

export default function ResponsePanel({
  analyzeResult,
  analyzeResultSeq = 0,
  rawText,
  instruction,
  viewMode,
  onViewModeChange,
  onNotify,
  onRehydrateExternal,
  sessionEntities = [],
  stats,
  onRenderedStats
}) {
  const reducedMotion = useReducedMotion()
  const outputScrollRef = useRef(null)
  const [rehydrateOpen, setRehydrateOpen] = useState(false)
  const [externalText, setExternalText] = useState('')
  const [rehydrating, setRehydrating] = useState(false)
  const [rehydrateResult, setRehydrateResult] = useState(null)
  const [streamedMarkdown, setStreamedMarkdown] = useState('')
  const [restoreFlashing, setRestoreFlashing] = useState(false)

  useEffect(() => {
    if (outputScrollRef.current) {
      outputScrollRef.current.scrollTop = 0
    }
  }, [analyzeResultSeq])

  useEffect(() => {
    if (!rehydrateOpen) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setRehydrateOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [rehydrateOpen])

  useEffect(() => {
    const fullText = analyzeResult?.raw_response_text || ''
    if (!analyzeResult || !fullText) {
      setStreamedMarkdown('')
      setRestoreFlashing(false)
      return undefined
    }

    if (reducedMotion || !analyzeResultSeq) {
      setStreamedMarkdown(fullText)
      setRestoreFlashing(false)
      return undefined
    }

    setRestoreFlashing(false)
    const steps = Math.min(22, Math.max(8, Math.ceil(fullText.length / 40)))
    const chunkSize = Math.ceil(fullText.length / steps)
    let cursor = Math.min(fullText.length, chunkSize)
    setStreamedMarkdown(fullText.slice(0, cursor))

    let flashTimer = null
    const interval = setInterval(() => {
      cursor = Math.min(fullText.length, cursor + chunkSize)
      if (cursor < fullText.length) {
        const nextSpace = fullText.indexOf(' ', cursor)
        if (nextSpace !== -1 && nextSpace - cursor <= 18) {
          cursor = nextSpace + 1
        }
      }
      setStreamedMarkdown(fullText.slice(0, cursor))
      if (cursor >= fullText.length) {
        clearInterval(interval)
        setRestoreFlashing(true)
        flashTimer = setTimeout(() => {
          setRestoreFlashing(false)
        }, 650)
      }
    }, 28)

    return () => {
      clearInterval(interval)
      if (flashTimer) clearTimeout(flashTimer)
    }
  }, [analyzeResult, analyzeResultSeq, reducedMotion])

  const model = analyzeResult?.model
  const meta = model
    ? `${model.demo_mode ? 'Demo' : model.name}, ${model.latency_ms} ms`
    : undefined

  const isShadowTwin = analyzeResult?.masking_mode === 'SHADOW_TWIN'
  const entities = useMemo(
    () => analyzeResult?.entities || [],
    [analyzeResult]
  )

  const composedLocal = instruction?.trim()
    ? `${instruction.trim()}\n\n${rawText}`
    : rawText

  const placeholderToOriginal = useMemo(
    () =>
      buildPlaceholderRestoreMap(
        analyzeResult?.raw_response_text,
        analyzeResult?.restored_response_text,
        entities,
        composedLocal
      ),
    [analyzeResult, entities, composedLocal]
  )

  const restoredTotal = stats?.restoredTotal ?? 0
  const uniqueRestored = stats?.restoredUnique ?? 0
  const vaultEntries = stats?.vaultEntries ?? 0

  const restoredTerms = []
  const restoredMeta = new Map()
  if (analyzeResult && composedLocal) {
    for (const ent of entities) {
      const original = composedLocal.slice(ent.start, ent.end)
      if (original && original.length >= 2) {
        restoredTerms.push(original)
        restoredMeta.set(original, {
          entityType: ent.entity_type,
          entityId: ent.placeholder
        })
      }
    }
  }

  const handleCopy = async () => {
    if (!analyzeResult) return
    const val =
      viewMode === 'raw'
        ? analyzeResult.raw_response_text
        : analyzeResult.restored_response_text
    try {
      await navigator.clipboard.writeText(val)
      onNotify?.('Output copied', 'success')
    } catch {
      onNotify?.('Unable to copy', 'warn')
    }
  }

  const handleRehydrateExternal = async () => {
    if (!externalText.trim() || rehydrating || !onRehydrateExternal) return
    setRehydrating(true)
    try {
      const res = await onRehydrateExternal(externalText)
      if (res) {
        setRehydrateResult({
          inputText: externalText,
          restored_text: res.restored_text,
          rehydration: res.rehydration
        })
      }
    } finally {
      setRehydrating(false)
    }
  }

  const handleCopyRehydratedExternal = async () => {
    if (!rehydrateResult?.restored_text) return
    try {
      await navigator.clipboard.writeText(rehydrateResult.restored_text)
      onNotify?.('Restored output copied', 'success')
    } catch {
      onNotify?.('Unable to copy', 'warn')
    }
  }

  const externalSegments = rehydrateResult
    ? splitRestoredOutput(
        rehydrateResult.inputText,
        rehydrateResult.restored_text,
        {
          sessionEntities:
            sessionEntities.length > 0 ? sessionEntities : entities,
          knownTerms: restoredTerms,
          knownMeta: restoredMeta
        }
      )
    : []

  const outputTabs = ['restored', 'raw']
  const handleOutputTabKeyDown = (e) => {
    const idx = outputTabs.indexOf(viewMode)
    if (idx === -1) return
    let nextIdx = idx
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % outputTabs.length
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + outputTabs.length) % outputTabs.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = outputTabs.length - 1
    else return
    e.preventDefault()
    const nextTab = outputTabs[nextIdx]
    onViewModeChange(nextTab)
    document.getElementById(`output-tab-${nextTab}`)?.focus()
  }

  const renderBody = () => {
    const activeTabId =
      viewMode === 'restored' ? 'output-tab-restored' : 'output-tab-raw'

    if (!analyzeResult) {
      return (
        <div
          id="output-tabpanel"
          role="tabpanel"
          aria-labelledby={activeTabId}
          tabIndex={0}
          className="flex-1 min-h-0 flex items-center justify-center rounded-md bg-well p-6 text-center"
        >
          <p className="text-xs text-dim">
            Run Sanitize &amp; ask Gemini to view output.
          </p>
        </div>
      )
    }

    return (
      <div
        ref={outputScrollRef}
        id="output-tabpanel"
        role="tabpanel"
        aria-labelledby={activeTabId}
        tabIndex={0}
        className="flex-1 min-h-0 bg-well border border-line rounded-md p-3.5 overflow-y-auto overflow-x-hidden text-[var(--text)]"
      >
        <MarkdownOutput
          rawMarkdown={
            analyzeResultSeq > 0 && !reducedMotion
              ? streamedMarkdown
              : analyzeResult.raw_response_text
          }
          viewMode={viewMode}
          isShadowTwin={isShadowTwin}
          entities={entities}
          placeholderToOriginal={placeholderToOriginal}
          restoreFlashing={restoreFlashing}
          onRenderedStats={onRenderedStats}
          onNotify={onNotify}
        />
      </div>
    )
  }

  const warnings = (analyzeResult?.warnings || []).filter(
    (w) => w !== 'DEMO_MODE'
  )

  return (
    <Panel
      id="panel-response"
      title="Response, restored locally"
      statusText="Restored on this device"
      meta={meta}
      headerRight={
        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Output views"
            onKeyDown={handleOutputTabKeyDown}
            className="inline-flex items-center gap-3 border-b border-[var(--border)]"
          >
            <button
              id="output-tab-restored"
              type="button"
              role="tab"
              aria-selected={viewMode === 'restored'}
              aria-controls="output-tabpanel"
              tabIndex={viewMode === 'restored' ? 0 : -1}
              onClick={() => onViewModeChange('restored')}
              className={`pb-1.5 pt-0.5 text-xs font-medium border-b-2 -mb-px transition-colors duration-150 cursor-pointer ${
                viewMode === 'restored'
                  ? 'text-[var(--text)] border-[var(--amber)]'
                  : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text)]'
              }`}
            >
              Restored
            </button>
            <button
              id="output-tab-raw"
              type="button"
              role="tab"
              aria-selected={viewMode === 'raw'}
              aria-controls="output-tabpanel"
              tabIndex={viewMode === 'raw' ? 0 : -1}
              onClick={() => onViewModeChange('raw')}
              className={`pb-1.5 pt-0.5 text-xs font-medium border-b-2 -mb-px transition-colors duration-150 cursor-pointer ${
                viewMode === 'raw'
                  ? 'text-[var(--text)] border-[var(--amber)]'
                  : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text)]'
              }`}
            >
              Masked
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!analyzeResult}
            title="Copy output"
            aria-label="Copy output"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <div className="flex items-center gap-3 font-mono">
            {analyzeResult ? (
              restoredTotal === 0 ? (
                <span className="font-sans text-[var(--text-muted)]">
                  The response contained no placeholders
                </span>
              ) : (
                <>
                  <span className="text-muted">
                    {`${restoredTotal} ${
                      restoredTotal === 1 ? 'placeholder' : 'placeholders'
                    } restored (${uniqueRestored} unique)`}
                  </span>
                  <span className="text-sage font-medium">
                    0 real bytes leaked
                  </span>
                </>
              )
            ) : (
              <span className="text-dim">Idle</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setRehydrateOpen(true)}
            aria-expanded={rehydrateOpen}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[6px] border border-[var(--border)] bg-well hover:border-[var(--border-strong)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Show restore map</span>
            {vaultEntries > 0 && (
              <span className="font-mono text-dim">{`(${vaultEntries} in vault)`}</span>
            )}
          </button>
        </div>
      }
    >
      {warnings.length > 0 && (
        <div className="shrink-0 flex flex-wrap items-center gap-1.5 mb-2.5">
          {warnings.map((w) => (
            <span
              key={w}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accentTint border border-accent/40 text-accent text-xs font-mono"
            >
              <AlertTriangle className="w-3 h-3" />
              <span>{w}</span>
            </span>
          ))}
        </div>
      )}

      {renderBody()}

      {rehydrateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setRehydrateOpen(false)
            }
          }}
        >
          <div
            id="rehydrate-external-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Show restore map"
            className="w-full max-w-lg rounded-[6px] bg-[var(--panel-raised)] border border-[var(--border-strong)] p-4 shadow-[0_1px_0_rgba(0,0,0,0.4)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <div className="flex items-baseline gap-2">
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Show restore map
                </h3>
                {vaultEntries > 0 && (
                  <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                    {`${vaultEntries} in vault`}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRehydrateOpen(false)}
                aria-label="Close restore map"
                className="w-7 h-7 inline-flex items-center justify-center rounded-[6px] bg-transparent hover:bg-well text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              id="external-rehydrate-input"
              aria-label="External snippet to re-hydrate"
              rows={4}
              value={externalText}
              onChange={(e) => setExternalText(e.target.value)}
              placeholder="Paste output containing session tags or decoys..."
              className="w-full whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-xs leading-relaxed bg-well border border-line rounded-md p-2.5 text-[var(--text)] placeholder:text-dim resize-y overflow-y-auto overflow-x-hidden"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleRehydrateExternal}
                disabled={!externalText.trim() || rehydrating}
                aria-busy={rehydrating}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[6px] bg-[var(--amber)] text-[#0D0E10] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition-opacity duration-150 cursor-pointer"
              >
                {rehydrating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Restoring...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </>
                )}
              </button>

              {(externalText || rehydrateResult) && (
                <button
                  type="button"
                  onClick={() => {
                    setExternalText('')
                    setRehydrateResult(null)
                  }}
                  className="text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {rehydrateResult && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                  {(rehydrateResult.rehydration?.replaced ?? 0) > 0 ? (
                    <span className="text-sage font-medium">
                      {`Restored ${rehydrateResult.rehydration.replaced}`}
                    </span>
                  ) : (
                    <span className="text-accent font-medium">
                      0 matched in vault
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleCopyRehydratedExternal}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>

                <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[var(--code-size)] leading-relaxed bg-well border border-line rounded-md p-2.5 overflow-y-auto overflow-x-hidden max-h-[220px] text-[var(--text)]">
                  {externalSegments.map((seg, idx) => {
                    if (seg.type !== 'match') {
                      return <React.Fragment key={idx}>{seg.value}</React.Fragment>
                    }
                    return (
                      <PlaceholderChip
                        key={idx}
                        value={seg.value}
                        entityId={seg.entityId}
                        entityType={seg.entityType}
                        variant="restored"
                      />
                    )
                  })}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </Panel>
  )
}
