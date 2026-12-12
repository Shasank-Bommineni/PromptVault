import React from 'react'
import { Copy, Fingerprint, ShieldAlert, ShieldCheck } from 'lucide-react'
import Panel from './Panel.jsx'
import PlaceholderChip from './PlaceholderChip.jsx'
import { bytes, split, splitByTerms, truncateHash } from '../lib/highlight.js'

export default function SanitizedPanel({
  sanitizeResult,
  activeTab,
  onTabChange,
  onNotify
}) {
  const entities = sanitizeResult?.entities || []
  const entityLookup = new Map(entities.map((e) => [e.placeholder, e]))
  const isShadowTwin = sanitizeResult?.masking_mode === 'SHADOW_TWIN'

  const handleCopy = async () => {
    if (!sanitizeResult) return
    const textToCopy =
      activeTab === 'json'
        ? JSON.stringify(sanitizeResult.outbound_payload, null, 2)
        : sanitizeResult.sanitized_text
    try {
      await navigator.clipboard.writeText(textToCopy)
      onNotify?.('Masked payload copied', 'success')
    } catch {
      onNotify?.('Unable to copy to clipboard', 'warn')
    }
  }

  const jsonString = sanitizeResult
    ? JSON.stringify(sanitizeResult.outbound_payload, null, 2)
    : ''
  const payloadBytes = sanitizeResult ? bytes(new Blob([jsonString]).size) : '0 B'

  const renderMaskedBody = () => {
    if (!sanitizeResult) {
      return (
        <div className="flex-1 flex items-center justify-center rounded-lg border border-dashed border-lineStrong p-6 text-center min-h-[360px]">
          <p className="text-xs text-muted">
            No payload yet — click “Sanitize &amp; Send”.
          </p>
        </div>
      )
    }

    if (activeTab === 'json') {
      return (
        <pre className="flex-1 whitespace-pre-wrap font-mono text-[12px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-3 overflow-auto max-h-[520px] text-cyan/90 break-words">
          {jsonString}
        </pre>
      )
    }

    const segments = isShadowTwin
      ? splitByTerms(
          sanitizeResult.sanitized_text,
          entities.map((e) => e.placeholder)
        )
      : split(sanitizeResult.sanitized_text)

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

  const leakPassed = sanitizeResult?.leak_guard?.passed
  const scanned = sanitizeResult?.leak_guard?.scanned_values ?? 0

  return (
    <Panel
      id="panel-sanitized"
      title="2 · SANITIZED NETWORK PAYLOAD"
      dotColor="cyan"
      meta="what actually leaves this machine"
      headerRight={
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-md bg-bg border border-line">
            <button
              type="button"
              onClick={() => onTabChange('masked')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors duration-150 cursor-pointer ${
                activeTab === 'masked'
                  ? 'bg-cyan/15 text-cyan'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Masked text
            </button>
            <button
              type="button"
              onClick={() => onTabChange('json')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors duration-150 cursor-pointer ${
                activeTab === 'json'
                  ? 'bg-cyan/15 text-cyan'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Raw JSON
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!sanitizeResult}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <div className="flex items-center gap-1.5 text-muted">
            <Fingerprint className="w-3.5 h-3.5 text-cyan" />
            <span>{truncateHash(sanitizeResult?.payload_sha256, 16)}</span>
          </div>

          {sanitizeResult ? (
            leakPassed ? (
              <span className="inline-flex items-center gap-1 text-emerald font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  Leak guard: PASSED ({scanned}/{scanned})
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-crimson font-medium">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Leak guard: TRIPPED (LEAK_GUARD_TRIPPED)</span>
              </span>
            )
          ) : (
            <span className="text-dim">Leak guard: IDLE</span>
          )}

          <span className="text-muted">{payloadBytes}</span>
        </div>
      }
    >
      {renderMaskedBody()}
    </Panel>
  )
}
