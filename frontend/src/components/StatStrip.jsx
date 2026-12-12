import React from 'react'
import { Code2, FileDown } from 'lucide-react'
import { formatDuration } from '../lib/format.js'

function formatCategoryName(name) {
  if (name === 'Internal Network') return 'Internal network'
  return name
}

function StatBlock({ value, label, hero = false, live }) {
  return (
    <div aria-live={live} className="px-4 py-2 first:pl-0 lg:last:pr-0">
      <div
        className={`font-mono text-[20px] leading-tight font-semibold tabular-nums ${
          hero ? 'text-[var(--green)]' : 'text-[var(--text)]'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 font-sans text-[11px] uppercase tracking-[0.06em] font-semibold text-[var(--text-muted)]">
        {label}
      </div>
    </div>
  )
}

export default function StatStrip({
  sanitizeResult,
  analyzeResult,
  vaultStats,
  onViewOutboundJson,
  onExportCertificate
}) {
  const entities = sanitizeResult?.entities || []
  const uniqueMasked = new Set(
    entities.map((e) => e.placeholder).filter(Boolean)
  ).size
  const restoredTotal = analyzeResult?.rehydration?.replaced ?? 0
  const vaultEntries = vaultStats?.entries ?? 0
  const ttlRemaining = vaultStats?.ttl_remaining ?? 0
  const complianceFrameworks =
    sanitizeResult?.risk?.compliance_frameworks || []

  return (
    <section aria-label="Session telemetry" className="mt-5">
      <div
        aria-live="polite"
        aria-atomic="false"
        className="border-y border-[var(--border)] py-2 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border)]"
      >
        <StatBlock value={uniqueMasked} label="Secrets masked" />
        <StatBlock value={0} label="Raw secrets sent" hero />
        <StatBlock value={restoredTotal} label="Placeholders restored" />
        <StatBlock
          live="off"
          value={vaultEntries > 0 ? formatDuration(ttlRemaining) : '—'}
          label="Vault clears in"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onViewOutboundJson}
            disabled={!sanitizeResult}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--panel-raised)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)] disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Inspect outbound request</span>
          </button>

          <button
            type="button"
            onClick={() => onExportCertificate?.('markdown')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--panel-raised)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export report</span>
          </button>
        </div>

        {complianceFrameworks.length > 0 && (
          <p className="font-sans text-xs text-[var(--text-muted)]">
            {`Detected categories: ${complianceFrameworks
              .map(formatCategoryName)
              .join(' · ')}`}
          </p>
        )}
      </div>
    </section>
  )
}
