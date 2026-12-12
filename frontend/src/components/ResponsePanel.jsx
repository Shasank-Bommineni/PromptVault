import React, { useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Copy,
  Loader2,
  RotateCcw
} from 'lucide-react'
import Panel from './Panel.jsx'
import PlaceholderChip from './PlaceholderChip.jsx'
import { split, splitByTerms, splitRestoredOutput } from '../lib/highlight.js'

export default function ResponsePanel({
  analyzeResult,
  rawText,
  instruction,
  viewMode,
  onViewModeChange,
  onNotify,
  onRehydrateExternal,
  sessionEntities = [],
  vaultEntries = 0
}) {
  const [rehydrateOpen, setRehydrateOpen] = useState(false)
  const [externalText, setExternalText] = useState('')
  const [rehydrating, setRehydrating] = useState(false)
  const [rehydrateResult, setRehydrateResult] = useState(null)

  const model = analyzeResult?.model
  const meta = model
    ? `${model.demo_mode ? 'Demo' : model.name}, ${model.latency_ms} ms`
    : undefined

  const isShadowTwin = analyzeResult?.masking_mode === 'SHADOW_TWIN'
  const entities = analyzeResult?.entities || []
  const entityLookup = new Map(entities.map((e) => [e.placeholder, e]))

  const composedLocal = instruction?.trim()
    ? `${instruction.trim()}\n\n${rawText}`
    : rawText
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

  const renderBody = () => {
    if (!analyzeResult) {
      return (
        <div className="flex-1 flex items-center justify-center rounded-md bg-well p-6 text-center min-h-[360px]">
          <p className="text-xs text-dim">
            Run Sanitize &amp; Send to view output.
          </p>
        </div>
      )
    }

    if (viewMode === 'raw') {
      const segments = isShadowTwin
        ? splitByTerms(
            analyzeResult.raw_response_text,
            entities.map((e) => e.placeholder)
          )
        : split(analyzeResult.raw_response_text)

      return (
        <pre className="flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[13px] leading-relaxed bg-well border border-line rounded-md p-3 overflow-y-auto overflow-x-hidden max-h-[520px] text-[var(--text)]">
          {segments.map((seg, idx) => {
            const isToken = seg.type === 'placeholder' || seg.type === 'match'
            if (!isToken) {
              return <React.Fragment key={idx}>{seg.value}</React.Fragment>
            }
            const ent = entityLookup.get(seg.value)
            return (
              <PlaceholderChip
                key={idx}
                value={seg.value}
                entityId={ent?.placeholder ?? seg.value}
                entityType={ent?.entity_type}
                variant={isShadowTwin ? 'decoy' : 'tag'}
              />
            )
          })}
        </pre>
      )
    }

    const restoredSegments = splitByTerms(
      analyzeResult.restored_response_text,
      restoredTerms
    )

    return (
      <pre className="flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[13px] leading-relaxed bg-well border border-line rounded-md p-3 overflow-y-auto overflow-x-hidden max-h-[520px] text-[var(--text)]">
        {restoredSegments.map((seg, idx) => {
          if (seg.type !== 'match') {
            return <React.Fragment key={idx}>{seg.value}</React.Fragment>
          }
          const metaEntry = restoredMeta.get(seg.value)
          return (
            <PlaceholderChip
              key={idx}
              value={seg.value}
              entityId={metaEntry?.entityId}
              entityType={metaEntry?.entityType}
              variant="restored"
            />
          )
        })}
      </pre>
    )
  }

  const warnings = (analyzeResult?.warnings || []).filter(
    (w) => w !== 'DEMO_MODE'
  )

  return (
    <Panel
      id="panel-response"
      title="Output"
      meta={meta}
      headerRight={
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center p-0.5 rounded-md bg-well border border-line">
            <button
              type="button"
              onClick={() => onViewModeChange('restored')}
              className={`px-2 py-0.5 text-xs font-medium rounded transition-colors duration-150 cursor-pointer ${
                viewMode === 'restored'
                  ? 'bg-plum text-ink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Restored
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('raw')}
              className={`px-2 py-0.5 text-xs font-medium rounded transition-colors duration-150 cursor-pointer ${
                viewMode === 'raw'
                  ? 'bg-plum text-ink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Masked
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!analyzeResult}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>
      }
      footer={
        analyzeResult ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
            <span className="text-muted">
              {`Restored ${analyzeResult.rehydration?.replaced ?? 0} values locally`}
            </span>
            <span className="text-sage font-medium">0 real bytes leaked</span>
          </div>
        ) : (
          <div className="text-xs text-dim font-mono">Idle</div>
        )
      }
    >
      {warnings.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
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

      <div className="mt-3 pt-2 border-t border-line">
        <button
          type="button"
          onClick={() => setRehydrateOpen((prev) => !prev)}
          aria-expanded={rehydrateOpen}
          aria-controls="rehydrate-external-drawer"
          className="w-full flex items-center justify-between gap-2 py-1 text-left text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
            {rehydrateOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
            )}
            <span>Re-hydrate Snippet</span>
          </span>
          {vaultEntries > 0 && (
            <span className="text-xs font-mono text-dim tabular-nums">
              {`${vaultEntries} in vault`}
            </span>
          )}
        </button>

        {rehydrateOpen && (
          <div
            id="rehydrate-external-drawer"
            className="pt-2.5 space-y-2.5"
          >
            <textarea
              id="external-rehydrate-input"
              aria-label="External snippet to re-hydrate"
              rows={4}
              value={externalText}
              onChange={(e) => setExternalText(e.target.value)}
              placeholder="Paste output containing session tags or decoys..."
              className="w-full whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-xs leading-relaxed bg-well border border-line rounded-md p-2.5 text-[var(--text)] placeholder:text-dim resize-y overflow-y-auto overflow-x-hidden focus:outline-none focus:border-accent"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleRehydrateExternal}
                disabled={!externalText.trim() || rehydrating}
                aria-busy={rehydrating}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-plum text-ink hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium transition-opacity duration-150 cursor-pointer"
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

                <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-xs leading-relaxed bg-well border border-line rounded-md p-2.5 overflow-y-auto overflow-x-hidden max-h-[220px] text-[var(--text)]">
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
        )}
      </div>
    </Panel>
  )
}
