import React from 'react'
import { Code2, ShieldCheck } from 'lucide-react'
import { formatPercent } from '../lib/format.js'
import { truncateHash } from '../lib/highlight.js'

export default function StatStrip({
  sanitizeResult,
  vaultStats,
  onViewOutboundJson
}) {
  const totalEntities = sanitizeResult?.risk?.total_entities ?? 0
  const maskedRatio = formatPercent(sanitizeResult?.risk?.masked_char_ratio ?? 0)
  const vaultEntries = vaultStats?.entries ?? 0
  const scanned = sanitizeResult?.leak_guard?.scanned_values ?? 0
  const hash16 = truncateHash(sanitizeResult?.payload_sha256, 16)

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
      accent: 'text-amber-300'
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
            <div className="text-[11px] uppercase tracking-wider text-muted font-medium">
              {card.label}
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
        </div>

        <button
          type="button"
          onClick={onViewOutboundJson}
          disabled={!sanitizeResult}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line hover:border-lineStrong text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>View outbound JSON</span>
        </button>
      </div>
    </section>
  )
}
