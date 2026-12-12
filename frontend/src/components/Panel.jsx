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
      className={`flex flex-col h-full min-h-0 bg-surface border border-line rounded-lg overflow-hidden ${className}`}
    >
      <div className="shrink-0 flex flex-wrap items-start justify-between gap-2 px-3.5 py-2 border-b border-line bg-raised/60">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text)] truncate">
              {title}
            </h2>
            {meta && (
              <span className="text-xs font-mono text-dim truncate tabular-nums">
                {meta}
              </span>
            )}
            {badge}
          </div>
          {statusText && (
            <div
              className={`mt-0.5 flex items-center gap-1.5 text-xs font-sans ${
                statusTone === 'amber'
                  ? 'text-[var(--amber)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{statusText}</span>
            </div>
          )}
        </div>
        {headerRight && (
          <div className="flex flex-wrap items-center gap-1.5 max-w-full shrink-0">
            {headerRight}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 p-3 flex flex-col overflow-y-auto overflow-x-hidden">
        {children}
      </div>

      {footer && (
        <div className="shrink-0 px-3.5 py-2 border-t border-line bg-raised/40 text-xs">
          {footer}
        </div>
      )}
    </section>
  )
}
