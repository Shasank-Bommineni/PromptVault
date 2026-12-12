import React from 'react'

const BAND_STYLES = {
  LOW: 'bg-sageTint text-sage border-sage/35',
  MEDIUM: 'bg-accentTint text-accent border-accent/40',
  HIGH: 'bg-accentTint text-accent border-accent/60',
  CRITICAL: 'bg-coralTint text-coral border-coral/45'
}

export default function RiskBadge({ risk }) {
  if (!risk || risk.score === undefined || risk.score === null) {
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-line bg-well text-xs font-mono text-dim tabular-nums">
        Risk --
      </span>
    )
  }

  const bandClass = BAND_STYLES[risk.band] || BAND_STYLES.LOW

  return (
    <span
      title={risk.verdict || `Risk score ${risk.score}/100`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono font-medium tabular-nums ${bandClass}`}
    >
      <span>Risk {risk.score}</span>
      <span>{risk.band}</span>
    </span>
  )
}
