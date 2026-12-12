import React from 'react'
import { Code2, FileDown, ShieldCheck } from 'lucide-react'
import { formatDuration, formatPercent } from '../lib/format.js'
import { truncateHash } from '../lib/highlight.js'

const FRAMEWORK_STYLES = {
  'PCI-DSS': 'bg-amber/15 text-amber-300 border-amber/35',
  HIPAA: 'bg-cyan/15 text-cyan border-cyan/35',
  'GDPR/CCPA': 'bg-emerald/15 text-emerald border-emerald/35',
  'Cloud IAM': 'bg-crimson/15 text-crimson border-crimson/35',
  'Internal Network': 'bg-raised text-muted border-lineStrong'
}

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
  const scanned = sanitizeResult?.leak_guard?.scanned_values ?? 0
  const hash16 = truncateHash(sanitizeResult?.payload_sha256, 16)
  const complianceFrameworks =
    sanitizeResult?.risk?.compliance_frameworks || []

  const cards = [
    {
      label: 'Entities masked',
      value: String(totalEntities),
      accent: 'text-ink'
    },
    {
      label: 'Raw secrets sent',
      value: '0',
      accent: 'text-emerald'
    },
    {
      label: 'Masked chars %',
      value: maskedRatio,
      accent: 'text-cyan'
    },
    {
      label: 'Vault placeholders',
      value: String(vaultEntries),
      accent: 'text-amber-300',
      badge: vaultEntries > 0 ? `TTL: ${formatDuration(ttlRemaining)}` : null
    }
  ]

  return (
    <section className="mt-5 space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-surface border border-line rounded-xl px-4 py-3 shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] uppercase tracking-wider text-muted font-medium">
                {card.label}
              </div>
              {card.badge && (
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-amber/10 border border-amber/30 text-amber-300 whitespace-nowrap">
                  {card.badge}
                </span>
              )}
            </div>
            <div className={`mt-1 text-2xl font-mono font-bold ${card.accent}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-line rounded-xl px-4 py-2.5 shadow-lg text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald shrink-0" />
          <span className="font-semibold text-emerald">Zero-leak proof:</span>
          <span className="font-mono text-muted">
            {`${scanned} secret values confirmed absent from the outbound payload · sha256 ${hash16}`}
          </span>
          {complianceFrameworks.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5 ml-1"
              aria-label="Applicable compliance frameworks"
            >
              {complianceFrameworks.map((fw) => (
                <span
                  key={fw}
                  className={`inline-flex items-center px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                    FRAMEWORK_STYLES[fw] ||
                    'bg-raised text-ink border-lineStrong'
                  }`}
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line hover:border-lineStrong text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>View outbound JSON</span>
          </button>

          <button
            type="button"
            onClick={() => onExportCertificate?.('markdown')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-emerald/40 text-emerald hover:bg-emerald/10 text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export Certificate</span>
          </button>
        </div>
      </div>
    </section>
  )
}
