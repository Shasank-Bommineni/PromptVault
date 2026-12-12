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

  const handleFocus = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    onEntityHover(resolvedId, rect.left, rect.bottom)
  }

  const handleBlur = () => {
    onEntityLeave(resolvedId)
  }

  const handleClick = (e) => {
    const panelId = e.currentTarget.closest('section[id]')?.id || ''
    onEntityClick(resolvedId, panelId)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const panelId = e.currentTarget.closest('section[id]')?.id || ''
      onEntityClick(resolvedId, panelId)
    }
  }

  const badgeEl = (
    <span
      aria-hidden="true"
      className="pv-mark-type-badge select-none pointer-events-none absolute left-0 bottom-full mb-1 z-30 px-1.5 py-0.5 rounded-[3px] bg-[var(--panel-raised)] border border-[var(--border-strong)] font-sans text-[10px] leading-none font-medium text-[var(--text)] whitespace-nowrap shadow-[0_1px_0_rgba(0,0,0,0.4)]"
    >
      {label}
    </span>
  )

  if (variant === 'restored') {
    const flashClass = restoreFlashing && !active ? 'pv-restore-flash' : ''
    return (
      <mark
        tabIndex={0}
        data-entity-id={resolvedId}
        data-type={resolvedType}
        data-entity-variant="green"
        data-active={active ? 'true' : undefined}
        aria-label={`${value}, ${label}, restored locally`}
        title={`${label} · restored locally`}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={`pv-entity-mark relative inline bg-[var(--green-bg)] text-[var(--green)] underline decoration-dotted underline-offset-2 px-[2px] py-0 rounded-[3px] border-0 font-mono leading-[inherit] cursor-pointer transition-colors duration-100 ${flashClass}`}
        style={{ boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}
      >
        {badgeEl}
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
      tabIndex={0}
      data-entity-id={resolvedId}
      data-type={resolvedType}
      data-entity-variant="amber"
      data-active={active ? 'true' : undefined}
      aria-label={`${value}, ${label}, ${
        variant === 'decoy' ? 'fake value in use' : 'masked placeholder'
      }`}
      title={tooltip}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`pv-entity-mark relative inline bg-[var(--amber-bg)] text-[var(--amber)] underline decoration-solid underline-offset-2 px-[2px] py-0 rounded-[3px] border-0 font-mono leading-[inherit] cursor-pointer transition-colors duration-100 ${
        shouldCrossfade ? 'pv-mask-crossfade' : ''
      }`}
      style={{
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
        ...(shouldCrossfade ? { animationDelay: `${delayMs}ms` } : {})
      }}
    >
      {badgeEl}
      {value}
    </mark>
  )
}
