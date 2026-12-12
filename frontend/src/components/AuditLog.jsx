import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Download, RefreshCw } from 'lucide-react'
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
  const purgeContainerRef = useRef(null)

  useEffect(() => {
    if (!confirming) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setConfirming(false)
      }
    }
    const handlePointerDown = (e) => {
      if (
        purgeContainerRef.current &&
        !purgeContainerRef.current.contains(e.target)
      ) {
        setConfirming(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [confirming])

  const handleToggle = () => {
    const next = !open
    setOpen(next)
    if (next) {
      onRefresh?.()
    }
  }

  return (
    <section className="mt-4 bg-surface border border-line rounded-lg">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-raised/50 ${
          open ? 'rounded-t-lg' : 'rounded-lg'
        }`}
      >
        <button
          type="button"
          onClick={handleToggle}
          className="flex items-center gap-2 text-left cursor-pointer rounded"
          aria-expanded={open}
        >
          {open ? (
            <ChevronDown className="w-4 h-4 text-muted" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted" />
          )}
          <span className="text-xs font-semibold text-ink">
            {`Audit log (${total})`}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => onExportAudit?.('json')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => onExportAudit?.('markdown')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export MD</span>
          </button>

          <div ref={purgeContainerRef} className="relative">
            <button
              type="button"
              aria-expanded={confirming}
              aria-haspopup="dialog"
              onClick={() => setConfirming((prev) => !prev)}
              className="px-2.5 py-1 rounded-md border border-coral/40 text-coral hover:bg-coralTint text-xs font-medium transition-colors duration-150 cursor-pointer"
            >
              Purge
            </button>

            {confirming && (
              <div
                role="alertdialog"
                aria-label="Confirm vault purge"
                className="absolute right-0 bottom-full mb-2 z-50 w-64 rounded-[6px] bg-[var(--panel-raised)] border border-[var(--border-strong)] p-3 shadow-[0_1px_0_rgba(0,0,0,0.4)]"
              >
                <p className="text-xs font-medium text-[var(--text)] mb-2.5">
                  Wipe vault and clear all panels?
                </p>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="px-2.5 py-1 rounded-md border border-[var(--border)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirming(false)
                      onPurge?.()
                    }}
                    className="px-2.5 py-1 rounded-md bg-[var(--red)] text-[#0D0E10] text-xs font-semibold hover:opacity-90 transition-opacity duration-150 cursor-pointer"
                  >
                    Purge
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {open && (
        <div className="border-t border-line max-h-[300px] overflow-y-auto overflow-x-hidden bg-well rounded-b-lg">
          {rows.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-dim font-mono">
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
      )}
    </section>
  )
}
