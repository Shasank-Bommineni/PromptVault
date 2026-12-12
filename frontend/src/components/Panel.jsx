import React from 'react'
import { Lock } from 'lucide-react'

export default function Panel({
  id,
  title,
  statusText,
  statusTone = 'muted',
  accentTop = false,
  meta,
  badge,
  headerRight,
  children,
  footer,
  className = ''
}) {
  return (
    <section
      id={id}
      style={accentTop ? { borderTopColor: 'var(--amber)' } : undefined}
      className={`flex flex-col h-full min-h-0 min-w-0 bg-surface border border-[var(--border)] rounded-[6px] overflow-hidden ${className}`}
    >
      <div className="h-[64px] shrink-0 px-4 py-2 border-b border-[var(--border)] bg-raised/60 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text)] whitespace-nowrap shrink-0">
              {title}
            </h2>
            {badge}
          </div>
          {headerRight && (
            <div className="flex items-center gap-1.5 shrink-0">
              {headerRight}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 min-w-0">
          {statusText ? (
            <div
              className={`flex items-center gap-1.5 text-xs font-sans leading-none min-w-0 ${
                statusTone === 'amber'
                  ? 'text-[var(--amber)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{statusText}</span>
            </div>
          ) : (
            <span />
          )}
          {meta && (
            <span className="text-xs font-mono text-dim tabular-nums whitespace-nowrap shrink-0">
              {meta}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {children}
      </div>

      {footer && (
        <div className="h-[48px] shrink-0 px-4 border-t border-[var(--border)] bg-raised/40 flex items-center text-xs">
          <div className="w-full">{footer}</div>
        </div>
      )}
    </section>
  )
}
