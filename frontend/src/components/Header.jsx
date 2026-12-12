import React from 'react'
import { Loader2, Shield } from 'lucide-react'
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
    ? `Online (${isDemo ? 'Demo' : modelName})`
    : 'Backend offline: run start-backend.ps1'

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto max-w-[1800px] px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-plum text-ink flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-ink">
            PromptVault
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ModeToggle mode={mode} onChange={onModeChange} disabled={loading} />

          <div
            className="inline-flex items-center p-0.5 rounded-md bg-well border border-line"
            role="group"
            aria-label="Masking mode"
          >
            <button
              type="button"
              disabled={loading}
              onClick={() => onMaskingModeChange('SHADOW_TWIN')}
              title="Format-preserving synthetic decoys"
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 ${
                maskingMode === 'SHADOW_TWIN'
                  ? 'bg-plum text-ink'
                  : 'text-muted hover:text-ink'
              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Shadow Twin
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => onMaskingModeChange('TAG_MODE')}
              title="Deterministic [[TYPE_N]] tags"
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 ${
                maskingMode === 'TAG_MODE'
                  ? 'bg-plum text-ink'
                  : 'text-muted hover:text-ink'
              } ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Tags
            </button>
          </div>

          <span
            title={healthTooltip}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-well border border-line text-xs font-mono text-muted"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline ? 'bg-sage' : 'bg-coral'
              }`}
            />
            <span>{isDemo ? 'Demo' : modelName}</span>
          </span>

          <RiskBadge risk={risk} />

          <button
            type="button"
            onClick={onVerifyFirewall}
            disabled={selfTestLoading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-lineStrong bg-well text-ink hover:bg-raised disabled:opacity-50 text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            {selfTestLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Self-Test</span>
          </button>

          <button
            type="button"
            onClick={onPurge}
            className="px-2.5 py-1 rounded-md border border-coral/40 text-coral hover:bg-coralTint text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            Purge
          </button>
        </div>
      </div>
    </header>
  )
}
