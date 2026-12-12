import React from 'react'

const BAND_STYLES = {
  LOW: 'bg-emerald/15 text-emerald border-emerald/40',
  MEDIUM: 'bg-amber/15 text-amber-300 border-amber/40',
  HIGH: 'bg-orange/15 text-orange border-orange/40',
  CRITICAL: 'bg-crimson/15 text-crimson border-crimson/50'
}

export default function RiskBadge({ risk }) {
  if (!risk || risk.score === undefined || risk.score === null) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line bg-raised text-xs font-mono text-dim">
        RISK —
      </span>
    )
  }

  const bandClass = BAND_STYLES[risk.band] || BAND_STYLES.LOW
  const pulseRing = risk.score >= 75 ? 'ring-2 ring-crimson/40 animate-pulse' : ''

  return (
    <span
      title={risk.verdict || `Risk score ${risk.score}/100`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono font-semibold transition-all duration-150 ${bandClass} ${pulseRing}`}
    >
      <span>RISK {risk.score}</span>
      <span className="opacity-75">·</span>
      <span>{risk.band}</span>
    </span>
  )
}
