import React from 'react'
import { Flame, FlaskConical, Loader2, ShieldCheck, Sparkles, Tag } from 'lucide-react'
import ModeToggle from './ModeToggle.jsx'
import RiskBadge from './RiskBadge.jsx'

export default function Header({
  mode,
  onModeChange,
  maskingMode,
  onMaskingModeChange,
  health,
  risk,
  loading,
  selfTestLoading,
  onVerifyFirewall,
  onPurge
}) {
  const isOnline = health?.status === 'ok'
  const isDemo = health ? Boolean(health.demo_mode) : true
  const modelName = health?.model || 'gemini-2.5-flash'
  const healthTooltip = isOnline
    ? `Online · v${health.version || '1.0.0'} · ${isDemo ? 'Demo Mode' : `Gemini (${modelName})`} · ${health.vault?.placeholders ?? 0} vaulted`
    : 'Backend offline — run start-backend.ps1'

  return (
    <header className="sticky top-0 z-40 min-h-16 border-b border-line bg-bg/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1800px] px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald/15 border border-emerald/40 flex items-center justify-center shadow-glow shrink-0">
            <ShieldCheck className="w-5 h-5 text-emerald" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-ink">
                PromptVault
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-raised border border-line text-muted">
                v1.0.0
              </span>
            </div>
            <p className="text-xs text-muted">
              Zero-leak reversible AI privacy firewall
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ModeToggle mode={mode} onChange={onModeChange} disabled={loading} />

          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-raised border border-line"
            role="group"
            aria-label="Masking mode"
          >
            <button
              type="button"
              disabled={loading}
              onClick={() => onMaskingModeChange('SHADOW_TWIN')}
              title="Replace secrets with format-preserving synthetic decoys"
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all duration-150 ${
                maskingMode === 'SHADOW_TWIN'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-[#0F1622] text-muted border border-transparent hover:text-ink'
              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Shadow Twin Decoys</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => onMaskingModeChange('TAG_MODE')}
              title="Replace secrets with deterministic [[TYPE_N]] bracketed tags"
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-all duration-150 ${
                maskingMode === 'TAG_MODE'
                  ? 'bg-cyan/15 text-cyan border border-cyan/40'
                  : 'bg-[#0F1622] text-muted border border-transparent hover:text-ink'
              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <Tag className="w-3 h-3" />
              <span>Bracketed Tags</span>
            </button>
          </div>

          {isDemo ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-amber/15 border border-amber/40 text-amber-300 text-xs font-mono font-medium">
              DEMO MODE
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-raised border border-line text-ink text-xs font-mono">
              {modelName}
            </span>
          )}

          <span
            title={healthTooltip}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-raised border border-line text-xs text-muted"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline ? 'bg-emerald animate-pulse' : 'bg-crimson'
              }`}
            />
            <span className="hidden sm:inline font-mono text-[11px]">
              {isOnline ? 'ONLINE' : 'OFFLINE'}
            </span>
          </span>

          <RiskBadge risk={risk} />

          <button
            type="button"
            onClick={onVerifyFirewall}
            disabled={selfTestLoading}
            title="Run 8 live adversarial firewall probes"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-cyan/40 text-cyan hover:bg-cyan/10 disabled:opacity-60 text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            {selfTestLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FlaskConical className="w-3.5 h-3.5" />
            )}
            <span>Verify Firewall</span>
          </button>

          <button
            type="button"
            onClick={onPurge}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-crimson/40 text-crimson hover:bg-crimson/10 text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Burn Vault</span>
          </button>
        </div>
      </div>
    </header>
  )
}
