import React from 'react'

export default function PlaceholderChip({
  value,
  entityType,
  length,
  variant = 'tag'
}) {
  const title = entityType
    ? `${entityType} (${length ?? value.length} chars)`
    : 'Protected entity'

  if (variant === 'restored') {
    return (
      <span
        title={entityType ? `${entityType} (restored locally)` : 'Restored locally'}
        className="inline-block bg-sageTint text-sage border border-sage/35 rounded px-1 font-mono whitespace-nowrap"
      >
        {value}
      </span>
    )
  }

  return (
    <span
      title={title}
      className="inline-block bg-accentTint text-accent border border-accent/45 rounded px-1 font-mono whitespace-nowrap"
    >
      {value}
    </span>
  )
}
