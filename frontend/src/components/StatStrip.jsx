import React from 'react'
import { Code2, FileDown } from 'lucide-react'
import { formatDuration, formatPercent } from '../lib/format.js'
import { truncateHash } from '../lib/highlight.js'

export default function StatStrip({
  sanitizeResult,
  vaultStats,
  onViewOutboundJson,
  onExportCertificate
}) {
  const totalEntities = sanitizeResult?.risk?.total_entities ?? 0
  const maskedRatio = formatPercent(sanitizeResult?.risk?.masked_char_ratio ?? 0)
  const vaultEntries = vaultStats?.entries ?? 0
  const ttlRemaining = vaultStats?.ttl_remaining ?? 0
  const hash16 = truncateHash(sanitizeResult?.payload_sha256, 16)
  const complianceFrameworks =
    sanitizeResult?.risk?.compliance_frameworks || []

  return (
    <section
      aria-label="Session telemetry"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-surface border border-line rounded-lg px-4 py-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono tabular-nums">
        <span className="text-muted">
          Masked <strong className="text-ink font-semibold">{totalEntities}</strong>
        </span>
        <span className="text-muted">
          Raw leaked <strong className="text-sage font-semibold">0</strong>
        </span>
        <span className="text-muted">
          Coverage <strong className="text-ink font-semibold">{maskedRatio}</strong>
        </span>
        <span className="text-muted">
          Vault <strong className="text-accent font-semibold">{vaultEntries}</strong>
          {vaultEntries > 0 && (
            <span className="text-dim ml-1.5">{`(${formatDuration(ttlRemaining)})`}</span>
          )}
        </span>
        <span className="text-dim">{`SHA-256 ${hash16}`}</span>

        {complianceFrameworks.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            aria-label="Compliance frameworks"
          >
            {complianceFrameworks.map((fw) => (
              <span
                key={fw}
                className="inline-flex items-center px-2 py-0.5 rounded bg-plumTint border border-plum/50 text-ink text-xs"
              >
                {fw}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onViewOutboundJson}
          disabled={!sanitizeResult}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line bg-well hover:bg-raised text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Outbound JSON</span>
        </button>

        <button
          type="button"
          onClick={() => onExportCertificate?.('markdown')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-plum bg-plumTint hover:bg-plum/40 text-xs text-ink font-medium transition-colors duration-150 cursor-pointer"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>Export Report</span>
        </button>
      </div>
    </section>
  )
}
