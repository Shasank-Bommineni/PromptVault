import React, { useEffect } from 'react'
import { CheckCircle2, Loader2, RefreshCw, X, XCircle } from 'lucide-react'

export default function SecurityProofModal({
  open,
  result,
  loading,
  onRerun,
  onClose
}) {
  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const probes = result?.probes || []
  const passed = result?.passed ?? 0
  const total = result?.total ?? probes.length
  const durationMs = result?.duration_ms ?? 0
  const allPassed = Boolean(result) && total > 0 && passed === total

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose?.()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="security-proof-title"
        className="w-full max-w-2xl max-h-[86vh] flex flex-col bg-surface border border-lineStrong rounded-lg shadow-[0_1px_0_rgba(0,0,0,0.4)] overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-line bg-raised">
          <h2
            id="security-proof-title"
            className="text-sm font-semibold text-ink"
          >
            Firewall self-test
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close self-test modal"
            className="w-7 h-7 inline-flex items-center justify-center rounded-[6px] text-muted hover:text-ink hover:bg-surface transition-colors duration-150 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading && !result ? (
            <div className="flex items-center justify-center py-10 gap-2 text-xs text-muted font-mono">
              <Loader2 className="w-4 h-4 text-accent animate-spin" />
              <span>Running probes...</span>
            </div>
          ) : result ? (
            <>
              <div
                className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-md border text-xs font-mono ${
                  allPassed
                    ? 'bg-sageTint border-sage/35 text-sage'
                    : 'bg-coralTint border-coral/35 text-coral'
                }`}
              >
                <span className="font-semibold tabular-nums">
                  {`${passed} / ${total} ${allPassed ? 'passed' : 'failed'}`}
                </span>
                <span className="text-muted tabular-nums">{`${durationMs} ms`}</span>
              </div>

              <div className="divide-y divide-line border border-line rounded-md bg-well">
                {probes.map((probe) => (
                  <div
                    key={probe.id}
                    className="flex items-start justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      {probe.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-sage shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-coral shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-ink">
                          {probe.name}
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {probe.detail}
                        </p>
                      </div>
                    </div>

                    <span className="font-mono text-xs text-dim tabular-nums shrink-0">
                      {`${probe.latency_ms} ms`}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-xs text-muted">
              No results yet.
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-line bg-raised/60">
          <button
            type="button"
            onClick={onRerun}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[var(--amber)] text-[#0D0E10] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold transition-opacity duration-150 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Re-run</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-line bg-well hover:bg-raised text-xs text-muted hover:text-ink font-medium transition-colors duration-150 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
