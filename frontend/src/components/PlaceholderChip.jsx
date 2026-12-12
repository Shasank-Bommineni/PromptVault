import React from 'react'

export default function PlaceholderChip({
  value,
  entityType,
  length,
  variant = 'tag'
}) {
  const title = entityType
    ? `${entityType} · masked ${length ?? value.length} chars`
    : 'Protected entity'

  if (variant === 'decoy') {
    return (
      <span
        title={title}
        className="inline-block bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded px-1 font-mono whitespace-nowrap"
      >
        {value}
      </span>
    )
  }

  if (variant === 'restored') {
    return (
      <span
        title={entityType ? `${entityType} · restored locally` : 'Restored locally'}
        className="inline-block bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded px-1 font-mono whitespace-nowrap"
      >
        {value}
      </span>
    )
  }

  return (
    <span
      title={title}
      style={{
        background: '#F59E0B1F',
        border: '1px solid #F59E0B66',
        color: '#FCD34D',
        borderRadius: '6px',
        padding: '0 5px',
        whiteSpace: 'nowrap'
      }}
      className="inline-block font-mono"
    >
      {value}
    </span>
  )
}
