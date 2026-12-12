import React from 'react'
import { formatEntityLabel } from '../lib/highlight.js'
import { useEntityLink } from './EntityLinkContext.jsx'

export default function PlaceholderChip({
  value,
  entityId,
  entityType,
  variant = 'tag',
  staggerIndex,
  staggerTotal = 0,
  animateMask = false,
  restoreFlashing = false
}) {
  const {
    isEntityActive,
    onEntityHover,
    onEntityMove,
    onEntityLeave,
    onEntityClick
  } = useEntityLink()

  const label = formatEntityLabel(entityType)
  const resolvedId = entityId ?? value
  const resolvedType = entityType || 'ENTITY'
  const active = isEntityActive(resolvedId)

  const handleMouseEnter = (e) => {
    onEntityHover(resolvedId, e.clientX, e.clientY)
  }

  const handleMouseMove = (e) => {
    onEntityMove(resolvedId, e.clientX, e.clientY)
  }

  const handleMouseLeave = () => {
    onEntityLeave(resolvedId)
  }

  const handleClick = (e) => {
    const panelId = e.currentTarget.closest('section[id]')?.id || ''
    onEntityClick(resolvedId, panelId)
  }

  if (variant === 'restored') {
    const flashClass = restoreFlashing && !active ? 'pv-restore-flash' : ''
    return (
      <mark
        data-entity-id={resolvedId}
        data-type={resolvedType}
        data-entity-variant="green"
        data-active={active ? 'true' : undefined}
        title={`${label} · restored locally`}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        className={`inline bg-[var(--green-bg)] text-[var(--green)] px-[2px] py-0 rounded-[3px] border-0 outline-none font-mono leading-[inherit] cursor-pointer transition-colors duration-100 ${flashClass}`}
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

  const shouldCrossfade =
    animateMask && staggerIndex !== undefined && !active
  const stepMs =
    staggerTotal > 1 ? Math.min(20, 240 / (staggerTotal - 1)) : 0
  const delayMs = shouldCrossfade ? Math.round(staggerIndex * stepMs) : 0

  return (
    <mark
      data-entity-id={resolvedId}
      data-type={resolvedType}
      data-entity-variant="amber"
      data-active={active ? 'true' : undefined}
      title={tooltip}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className={`inline bg-[var(--amber-bg)] text-[var(--amber)] px-[2px] py-0 rounded-[3px] border-0 outline-none font-mono leading-[inherit] cursor-pointer transition-colors duration-100 ${
        shouldCrossfade ? 'pv-mask-crossfade' : ''
      }`}
      style={{
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
        ...(shouldCrossfade ? { animationDelay: `${delayMs}ms` } : {})
      }}
    >
      {value}
    </mark>
  )
}
