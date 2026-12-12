import React from 'react'
import { formatEntityLabel } from '../lib/highlight.js'

export default function PlaceholderChip({
  value,
  entityId,
  entityType,
  variant = 'tag'
}) {
  const label = formatEntityLabel(entityType)
  const resolvedId = entityId ?? value
  const resolvedType = entityType || 'ENTITY'

  if (variant === 'restored') {
    return (
      <mark
        data-entity-id={resolvedId}
        data-type={resolvedType}
        title={`${label} · restored locally`}
        className="inline bg-[var(--green-bg)] text-[var(--green)] px-[2px] py-0 rounded-[3px] border-0 outline-none font-mono leading-[inherit]"
        style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
      >
        {value}
      </mark>
    )
  }

  const tooltip =
    variant === 'decoy'
      ? `${label} · fake value in use`
      : `${label} · masked placeholder`

  return (
    <mark
      data-entity-id={resolvedId}
      data-type={resolvedType}
      title={tooltip}
      className="inline bg-[var(--amber-bg)] text-[var(--amber)] px-[2px] py-0 rounded-[3px] border-0 outline-none font-mono leading-[inherit]"
      style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
    >
      {value}
    </mark>
  )
}
