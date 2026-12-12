import React, { useEffect, useRef, useState } from 'react'
import { Code2, FileDown, ScrollText } from 'lucide-react'
import { formatDuration } from '../lib/format.js'

function formatCategoryName(name) {
  if (name === 'Internal Network') return 'Internal network'
  return name
}

function StatBlock({ value, label, hero = false, live }) {
  return (
    <div aria-live={live} className="px-2.5 first:pl-0 last:pr-0 min-w-0">
      <div
        className={`font-mono text-[20px] leading-none font-semibold tabular-nums truncate ${
          hero ? 'text-[var(--green)]' : 'text-[var(--text)]'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 font-sans text-[11px] leading-none uppercase tracking-[0.05em] font-semibold text-[var(--text-muted)] whitespace-nowrap">
        {label}
      </div>
    </div>
  )
}

export default function StatStrip({
  sanitizeResult,
  stats,
  vaultStats,
  auditTotal = 0,
  presentationMode = false,
  onViewOutboundJson,
  onExportCertificate,
  onOpenAudit,
  onPurge
}) {
  const [confirmingPurge, setConfirmingPurge] = useState(false)
  const purgeContainerRef = useRef(null)

  useEffect(() => {
    if (!confirmingPurge) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setConfirmingPurge(false)
      }
    }
    const handlePointerDown = (e) => {
      if (
        purgeContainerRef.current &&
        !purgeContainerRef.current.contains(e.target)
      ) {
        setConfirmingPurge(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [confirmingPurge])

  const uniqueMasked = stats?.unique ?? 0
  const restoredTotal = stats?.restoredTotal ?? 0
  const vaultEntries = stats?.vaultEntries ?? 0
  const ttlRemaining = vaultStats?.ttl_remaining ?? 0
  const complianceFrameworks =
    sanitizeResult?.risk?.compliance_frameworks || []

  return (
    <footer
      aria-label="Session telemetry"
      className="h-[72px] shrink-0 border-t border-[var(--border)] bg-surface/40 px-4"
    >
      <div
        className={`mx-auto h-full flex items-center justify-between gap-4 ${
          presentationMode ? 'max-w-none w-full' : 'max-w-[1920px]'
        }`}
      >
        <div
          aria-live="polite"
          aria-atomic="false"
          className="grid grid-cols-4 divide-x divide-[var(--border)] flex-1 max-w-[780px] min-w-0"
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

        <div className="flex flex-col items-end justify-center gap-1 shrink-0 min-w-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onViewOutboundJson}
              disabled={!sanitizeResult}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--panel-raised)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)] disabled:opacity-40 transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Inspect outbound request</span>
            </button>

            <button
              type="button"
              onClick={() => onExportCertificate?.('markdown')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--panel-raised)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export report</span>
            </button>

            {!presentationMode && (
              <>
                <button
                  type="button"
                  onClick={onOpenAudit}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--border)] bg-[var(--panel-raised)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>{`Audit log (${auditTotal})`}</span>
                </button>

                <div ref={purgeContainerRef} className="relative">
                  <button
                    type="button"
                    aria-expanded={confirmingPurge}
                    aria-haspopup="dialog"
                    onClick={() => setConfirmingPurge((prev) => !prev)}
                    className="px-2.5 py-1 rounded-[6px] border border-coral/40 text-coral hover:bg-coralTint text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    Purge
                  </button>

                  {confirmingPurge && (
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
                          onClick={() => setConfirmingPurge(false)}
                          className="px-2.5 py-1 rounded-md border border-[var(--border)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmingPurge(false)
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
              </>
            )}
          </div>

          {complianceFrameworks.length > 0 && (
            <p className="font-sans text-[11px] leading-none text-[var(--text-muted)] truncate max-w-full">
              {`Detected categories: ${complianceFrameworks
                .map(formatCategoryName)
                .join(' · ')}`}
            </p>
          )}
        </div>
      </div>
    </footer>
  )
}
