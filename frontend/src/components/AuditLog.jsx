import React, { useEffect } from 'react'
import { Download, RefreshCw, X } from 'lucide-react'
import { formatTime } from '../lib/format.js'

export default function AuditLog({
  open,
  onClose,
  rows,
  total,
  onRefresh,
  onExportAudit
}) {
  useEffect(() => {
    if (!open) return undefined
    onRefresh?.()
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose, onRefresh])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose?.()
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Audit log"
        className="w-full max-w-4xl max-h-[80vh] flex flex-col bg-[var(--panel-raised)] border border-[var(--border-strong)] rounded-lg shadow-[0_1px_0_rgba(0,0,0,0.4)] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border)]">
          <h2 className="text-sm font-semibold text-[var(--text)]">
            {`Audit log (${total})`}
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-well border border-[var(--border)] hover:border-[var(--border-strong)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => onExportAudit?.('json')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-well border border-[var(--border)] hover:border-[var(--border-strong)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => onExportAudit?.('markdown')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-well border border-[var(--border)] hover:border-[var(--border-strong)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export MD</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close audit log"
              className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-transparent hover:bg-well text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-well">
          {rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-dim font-mono">
              No audit events recorded.
            </div>
          ) : (
            <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
              <thead className="sticky top-0 bg-raised text-muted border-b border-line">
                <tr>
                  <th className="px-4 py-2 font-medium">Time</th>
                  <th className="px-4 py-2 font-medium">Type</th>
                  <th className="px-4 py-2 font-medium">Token</th>
                  <th className="px-4 py-2 font-medium">Len</th>
                  <th className="px-4 py-2 font-medium">Detector</th>
                  <th className="px-4 py-2 font-medium">SHA-256(8)</th>
                  <th className="px-4 py-2 font-medium">Dir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-surface/60">
                    <td className="px-4 py-2 text-dim whitespace-nowrap">
                      {formatTime(row.ts)}
                    </td>
                    <td className="px-4 py-2 text-ink whitespace-nowrap">
                      {row.entity_type}
                    </td>
                    <td className="px-4 py-2 text-accent whitespace-nowrap">
                      {row.placeholder}
                    </td>
                    <td className="px-4 py-2 text-muted whitespace-nowrap">
                      {row.length}
                    </td>
                    <td className="px-4 py-2 text-muted whitespace-nowrap">
                      {row.detector}
                    </td>
                    <td className="px-4 py-2 text-ink whitespace-nowrap">
                      {row.sha256_prefix}
                    </td>
                    <td className="px-4 py-2 text-sage whitespace-nowrap">
                      {row.direction}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  )
}
