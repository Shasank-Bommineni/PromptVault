import React, { useEffect, useRef, useState } from 'react'
import { Loader2, LockKeyhole, Settings } from 'lucide-react'

const DETECTION_OPTIONS = [
  {
    id: 'developer',
    label: 'Developer',
    description: 'Secrets, credentials, tokens, and network addresses.'
  },
  {
    id: 'enterprise',
    label: 'Enterprise',
    description: 'Developer rules plus names, addresses, DOB, and medical IDs.'
  }
]

const MASKING_OPTIONS = [
  {
    id: 'SHADOW_TWIN',
    label: 'Shadow Twin',
    description: 'Shadow Twin: fake values that keep the original format.'
  },
  {
    id: 'TAG_MODE',
    label: 'Tags',
    description: 'Tags: deterministic [[TYPE_N]] placeholders.'
  }
]

function riskTone(band) {
  if (band === 'CRITICAL') return 'var(--red)'
  if (band === 'HIGH' || band === 'MEDIUM') return 'var(--amber)'
  if (band === 'LOW') return 'var(--green)'
  return 'var(--text-faint)'
}

function formatRiskBand(band) {
  if (!band) return ''
  const lower = String(band).toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

export default function Header({
  mode,
  onModeChange,
  maskingMode,
  onMaskingModeChange,
  risk,
  stats,
  loading,
  selfTestLoading,
  onVerifyFirewall,
  presentationMode = false,
  onTogglePresentation
}) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef(null)

  useEffect(() => {
    if (!settingsOpen) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false)
      }
    }
    const handlePointerDown = (e) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target)) {
        setSettingsOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [settingsOpen])

  const hasRisk =
    risk &&
    risk.score !== undefined &&
    risk.score !== null &&
    (stats?.unique ?? 0) > 0
  const resolvedSecrets = hasRisk ? stats?.unique ?? 0 : 0
  const severityColor = hasRisk ? riskTone(risk.band) : 'var(--text-faint)'
  const riskTooltip = hasRisk ? `Risk score ${risk.score}/100` : ''

  return (
    <header className="h-12 border-b border-[var(--border)] bg-[var(--panel)] shrink-0 z-40">
      <div
        className={`mx-auto h-full px-4 flex items-center justify-between gap-3 ${
          presentationMode ? 'max-w-none w-full' : 'max-w-[1920px]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <LockKeyhole
              className="w-[18px] h-[18px] text-[var(--amber)] shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-sans text-[16px] font-semibold tracking-tight text-[var(--text)] leading-none">
              PromptVault
            </h1>
          </div>
          <p className="hidden md:block font-sans text-xs text-[var(--text-muted)] truncate">
            Use any LLM without leaking secrets or patient data.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {hasRisk && (
            <>
              <div
                title={riskTooltip}
                aria-label={`Risk ${formatRiskBand(risk.band)}, ${resolvedSecrets} secrets, score ${risk.score} of 100`}
                className="flex items-center gap-2 select-none whitespace-nowrap"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: severityColor }}
                  aria-hidden="true"
                />
                <span className="flex items-baseline gap-1.5 text-xs font-sans">
                  <span
                    className="font-semibold"
                    style={{ color: severityColor }}
                  >
                    {formatRiskBand(risk.band)}
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {`${resolvedSecrets} ${
                      resolvedSecrets === 1 ? 'secret' : 'secrets'
                    }`}
                  </span>
                </span>
              </div>

              <span
                className="h-4 w-px bg-[var(--border)] shrink-0"
                aria-hidden="true"
              />
            </>
          )}

          <button
            type="button"
            aria-pressed={presentationMode}
            onClick={onTogglePresentation}
            title="Toggle presentation mode (Shift+P)"
            className={`h-7 inline-flex items-center px-2.5 rounded-[6px] border text-xs font-sans font-medium transition-colors duration-150 cursor-pointer ${
              presentationMode
                ? 'bg-[var(--amber-bg)] text-[var(--amber)] border-[var(--amber)]/50'
                : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--panel-raised)] hover:border-[var(--border-strong)]'
            }`}
          >
            Presentation
          </button>

          {!presentationMode && (
            <>
              <button
                type="button"
                onClick={onVerifyFirewall}
                disabled={selfTestLoading}
                className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] border border-[var(--border)] bg-transparent hover:bg-[var(--panel-raised)] hover:border-[var(--border-strong)] text-xs font-sans font-medium text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-50 transition-colors duration-150 cursor-pointer"
              >
                {selfTestLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Self-test</span>
              </button>

              <div ref={settingsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  aria-expanded={settingsOpen}
                  aria-haspopup="dialog"
                  aria-label="Settings"
                  title="Detection & masking settings"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-[6px] bg-transparent hover:bg-[var(--panel-raised)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                </button>

                {settingsOpen && (
                  <div
                    role="dialog"
                    aria-label="Settings"
                    className="absolute right-0 top-full mt-2 z-50 w-80 rounded-[6px] bg-[var(--panel-raised)] border border-[var(--border-strong)] p-3.5 shadow-[0_1px_0_rgba(0,0,0,0.4)] space-y-3.5"
                  >
                    <div role="radiogroup" aria-label="Detection mode" className="space-y-1.5">
                      <div className="text-[11px] uppercase tracking-[0.06em] font-semibold text-[var(--text-muted)]">
                        Detection mode
                      </div>
                      <div className="space-y-1">
                        {DETECTION_OPTIONS.map((opt) => {
                          const active = mode === opt.id
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              disabled={loading}
                              onClick={() => onModeChange(opt.id)}
                              className={`w-full text-left px-2.5 py-2 rounded-[6px] border transition-colors duration-150 ${
                                active
                                  ? 'bg-[var(--amber-bg)] border-[var(--amber)]/60 text-[var(--text)]'
                                  : 'bg-transparent border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)]'
                              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                                <span>{opt.label}</span>
                                {active && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[var(--amber)] shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-[var(--text-muted)] leading-snug">
                                {opt.description}
                              </p>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Masking mode"
                      className="pt-3 border-t border-[var(--border)] space-y-1.5"
                    >
                      <div className="text-[11px] uppercase tracking-[0.06em] font-semibold text-[var(--text-muted)]">
                        Masking mode
                      </div>
                      <div className="space-y-1">
                        {MASKING_OPTIONS.map((opt) => {
                          const active = maskingMode === opt.id
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              disabled={loading}
                              onClick={() => onMaskingModeChange(opt.id)}
                              className={`w-full text-left px-2.5 py-2 rounded-[6px] border transition-colors duration-150 ${
                                active
                                  ? 'bg-[var(--amber-bg)] border-[var(--amber)]/60 text-[var(--text)]'
                                  : 'bg-transparent border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)]'
                              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                                <span>{opt.label}</span>
                                {active && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-[var(--amber)] shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-[var(--text-muted)] leading-snug">
                                {opt.description}
                              </p>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
