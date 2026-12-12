import React, { useState } from 'react'
import { ChevronDown, ChevronRight, Download, Flame, RefreshCw } from 'lucide-react'
import { formatTime } from '../lib/format.js'

export default function AuditLog({
  rows,
  total,
  onRefresh,
  onExportAudit,
  onPurge
}) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const handleToggle = () => {
    const next = !open
    setOpen(next)
    if (next) {
      onRefresh?.()
    }
  }

  return (
    <section className="mt-5 bg-surface border border-line rounded-xl shadow-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-raised/40">
        <button
          type="button"
          onClick={handleToggle}
          className="flex items-center gap-2 text-left cursor-pointer"
          aria-expanded={open}
        >
          {open ? (
            <ChevronDown className="w-4 h-4 text-muted" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted" />
          )}
          <span className="text-xs font-semibold uppercase tracking-wider text-ink">
            Ephemeral audit log
          </span>
          <span className="text-[11px] font-mono text-muted">
            metadata only · no values · auto-expiring ({total})
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => onExportAudit?.('json')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => onExportAudit?.('markdown')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export MD</span>
          </button>

          {confirming ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false)
                  onPurge?.()
                }}
                className="px-2.5 py-1 rounded-md bg-crimson text-white text-xs font-medium cursor-pointer"
              >
                Confirm purge
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="px-2 py-1 rounded-md border border-line text-xs text-muted hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-crimson/40 text-crimson hover:bg-crimson/10 text-xs font-medium transition-colors duration-150 cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Burn vault</span>
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-line max-h-[320px] overflow-y-auto">
          {rows.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-muted font-mono">
              No outbound audit events recorded in this session yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse font-mono text-[12px]">
              <thead className="sticky top-0 bg-raised text-[11px] uppercase text-muted border-b border-line">
                <tr>
                  <th className="px-4 py-2 font-medium">Time</th>
                  <th className="px-4 py-2 font-medium">Type</th>
                  <th className="px-4 py-2 font-medium">Placeholder</th>
                  <th className="px-4 py-2 font-medium">Chars</th>
                  <th className="px-4 py-2 font-medium">Detector</th>
                  <th className="px-4 py-2 font-medium">SHA-256(8)</th>
                  <th className="px-4 py-2 font-medium">Dir</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={idx % 2 === 0 ? 'bg-bg/40' : 'bg-raised/20'}
                  >
                    <td className="px-4 py-2 text-muted whitespace-nowrap">
                      {formatTime(row.ts)}
                    </td>
                    <td className="px-4 py-2 text-ink whitespace-nowrap">
                      {row.entity_type}
                    </td>
                    <td className="px-4 py-2 text-amber-300 whitespace-nowrap">
                      {row.placeholder}
                    </td>
                    <td className="px-4 py-2 text-muted whitespace-nowrap">
                      {row.length}
                    </td>
                    <td className="px-4 py-2 text-muted whitespace-nowrap">
                      {row.detector}
                    </td>
                    <td className="px-4 py-2 text-cyan whitespace-nowrap">
                      {row.sha256_prefix}
                    </td>
                    <td className="px-4 py-2 text-emerald whitespace-nowrap">
                      {row.direction}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  )
}
