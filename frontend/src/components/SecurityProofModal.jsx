import React, { useEffect } from 'react'
import {
  CheckCircle2,
  FlaskConical,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle
} from 'lucide-react'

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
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
        className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-surface border border-lineStrong rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-line bg-raised/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan/15 border border-cyan/40 flex items-center justify-center shrink-0">
              <FlaskConical className="w-4 h-4 text-cyan" />
            </div>
            <div className="min-w-0">
              <h2
                id="security-proof-title"
                className="text-sm font-semibold text-ink tracking-tight"
              >
                Live Firewall Verification
              </h2>
              <p className="text-xs text-muted truncate">
                8 deterministic in-memory adversarial probes · zero vault or audit writes
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close security proof modal"
            className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-raised transition-colors duration-150 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && !result ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-xs text-muted font-mono">
              <Loader2 className="w-6 h-6 text-cyan animate-spin" />
              <span>Executing 8 adversarial security probes...</span>
            </div>
          ) : result ? (
            <>
              <div
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg border ${
                  allPassed
                    ? 'bg-emerald/10 border-emerald/40'
                    : 'bg-crimson/10 border-crimson/40'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {allPassed ? (
                    <ShieldCheck className="w-5 h-5 text-emerald shrink-0" />
                  ) : (
                    <ShieldAlert className="w-5 h-5 text-crimson shrink-0" />
                  )}
                  <span
                    className={`font-mono text-sm font-bold ${
                      allPassed ? 'text-emerald' : 'text-crimson'
                    }`}
                  >
                    {`${passed} / ${total} ${allPassed ? 'PASSED' : 'FAILED'}`}
                  </span>
                </div>

                <div className="flex items-center gap-2 font-mono text-xs text-muted">
                  {loading && (
                    <Loader2 className="w-3.5 h-3.5 text-cyan animate-spin" />
                  )}
                  <span>{`Total duration: ${durationMs} ms`}</span>
                </div>
              </div>

              <div className="space-y-2">
                {probes.map((probe) => (
                  <div
                    key={probe.id}
                    className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-raised/50 border border-line"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {probe.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-ink">
                          {probe.name}
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted leading-relaxed">
                          {probe.detail}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                      <span className="font-mono text-[11px] text-dim">
                        {`${probe.latency_ms} ms`}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                          probe.passed
                            ? 'bg-emerald/15 text-emerald border-emerald/40'
                            : 'bg-crimson/15 text-crimson border-crimson/40'
                        }`}
                      >
                        {probe.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-xs text-muted">
              <p>No self-test results yet.</p>
              <button
                type="button"
                onClick={onRerun}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan/15 border border-cyan/40 text-cyan hover:bg-cyan/20 font-medium transition-colors duration-150 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Run Probes</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-line bg-raised/40">
          <button
            type="button"
            onClick={onRerun}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan/15 border border-cyan/40 text-cyan hover:bg-cyan/20 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Re-run Probes</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink font-medium transition-colors duration-150 cursor-pointer"
          >
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>
  )
}
