import React, { useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Copy,
  Loader2,
  RotateCcw,
  ShieldCheck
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
    ? `${model.demo_mode ? 'DEMO MODE' : model.name} · ${model.latency_ms} ms`
    : 'Real values are re-injected locally after the model responds.'

  const isShadowTwin = analyzeResult?.masking_mode === 'SHADOW_TWIN'
  const entities = analyzeResult?.entities || []
  const entityLookup = new Map(entities.map((e) => [e.placeholder, e]))

  // Derive restored strings ephemerally during render from the user's already-present local input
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
        restoredMeta.set(original, ent.entity_type)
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
      onNotify?.('Response copied', 'success')
    } catch {
      onNotify?.('Unable to copy to clipboard', 'warn')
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
      onNotify?.('Restored external output copied', 'success')
    } catch {
      onNotify?.('Unable to copy to clipboard', 'warn')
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
        <div className="flex-1 flex items-center justify-center rounded-lg border border-dashed border-lineStrong p-6 text-center min-h-[360px]">
          <p className="text-xs text-muted max-w-xs">
            The model&apos;s answer will appear here with real values safely re-injected locally.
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
        <pre className="flex-1 whitespace-pre-wrap font-mono text-[13px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-3 overflow-auto max-h-[520px] text-ink break-words">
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
                entityType={ent?.entity_type}
                length={ent?.length}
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
      <pre className="flex-1 whitespace-pre-wrap font-mono text-[13px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-3 overflow-auto max-h-[520px] text-ink break-words">
        {restoredSegments.map((seg, idx) => {
          if (seg.type !== 'match') {
            return <React.Fragment key={idx}>{seg.value}</React.Fragment>
          }
          return (
            <PlaceholderChip
              key={idx}
              value={seg.value}
              entityType={restoredMeta.get(seg.value)}
              variant="restored"
            />
          )
        })}
      </pre>
    )
  }

  const warnings = analyzeResult?.warnings || []

  return (
    <Panel
      id="panel-response"
      title="3 · RESTORED AI RESPONSE"
      dotColor="emerald"
      meta={meta}
      headerRight={
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-md bg-bg border border-line">
            <button
              type="button"
              onClick={() => onViewModeChange('restored')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors duration-150 cursor-pointer ${
                viewMode === 'restored'
                  ? 'bg-emerald/15 text-emerald'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Restored
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('raw')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors duration-150 cursor-pointer ${
                viewMode === 'raw'
                  ? 'bg-emerald/15 text-emerald'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Raw (placeholder view)
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!analyzeResult}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>
      }
      footer={
        analyzeResult ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-muted">
              Re-injected {analyzeResult.rehydration?.replaced ?? 0} values locally
            </span>
            <span className="inline-flex items-center gap-1 text-emerald font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>0 Real Bytes Leaked</span>
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-dim font-mono">
            Awaiting response…
          </div>
        )
      }
    >
      {analyzeResult && (
        <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-mono">
            <ShieldCheck className="w-3 h-3" />
            <span>0 Real Bytes Leaked</span>
          </span>
          {warnings.map((w) => (
            <span
              key={w}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber/15 border border-amber/40 text-amber-300 text-[11px] font-mono"
            >
              <AlertTriangle className="w-3 h-3" />
              <span>{w}</span>
            </span>
          ))}
        </div>
      )}
      {renderBody()}

      <div className="mt-3 rounded-lg border border-line bg-raised/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setRehydrateOpen((prev) => !prev)}
          aria-expanded={rehydrateOpen}
          aria-controls="rehydrate-external-drawer"
          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-raised/70 transition-colors duration-150 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
            {rehydrateOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
            )}
            <span>Re-hydrate External Output</span>
          </span>
          <span className="text-[11px] font-mono text-muted">
            {vaultEntries > 0 ? `${vaultEntries} vaulted` : 'multi-turn'}
          </span>
        </button>

        {rehydrateOpen && (
          <div
            id="rehydrate-external-drawer"
            className="px-3 pb-3 pt-2 border-t border-line space-y-2.5 bg-bg/40"
          >
            <div>
              <label
                htmlFor="external-rehydrate-input"
                className="block text-[11px] text-muted mb-1"
              >
                Paste external AI snippet with [[TYPE_N]] or Shadow Twin decoys
              </label>
              <textarea
                id="external-rehydrate-input"
                rows={4}
                value={externalText}
                onChange={(e) => setExternalText(e.target.value)}
                placeholder="Paste ChatGPT / Claude / external output containing placeholders or decoys from this session…"
                className="w-full font-mono text-[12px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-2.5 text-ink placeholder:text-dim resize-y focus:outline-none focus:border-emerald/60"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleRehydrateExternal}
                disabled={!externalText.trim() || rehydrating}
                aria-busy={rehydrating}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald/15 border border-emerald/50 text-emerald hover:bg-emerald/25 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium transition-colors duration-150 cursor-pointer"
              >
                {rehydrating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Re-hydrating…</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Re-hydrate Locally</span>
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
                  className="text-[11px] text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {rehydrateResult && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  {(rehydrateResult.rehydration?.replaced ?? 0) > 0 ? (
                    <span className="text-emerald font-medium">
                      Restored {rehydrateResult.rehydration.replaced} values locally
                    </span>
                  ) : (
                    <span className="text-amber-300 font-medium">
                      0 values matched in active session vault
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleCopyRehydratedExternal}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>

                <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-2.5 overflow-auto max-h-[220px] text-ink break-words">
                  {externalSegments.map((seg, idx) => {
                    if (seg.type !== 'match') {
                      return <React.Fragment key={idx}>{seg.value}</React.Fragment>
                    }
                    return (
                      <PlaceholderChip
                        key={idx}
                        value={seg.value}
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
