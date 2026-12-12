import React from 'react'

export default function Panel({
  id,
  title,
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
      className={`flex flex-col bg-surface border border-line rounded-lg overflow-hidden ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-line bg-raised/60">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="text-sm font-semibold text-ink truncate">{title}</h2>
          {meta && (
            <span className="text-xs font-mono text-dim truncate tabular-nums">
              {meta}
            </span>
          )}
          {badge}
        </div>
        {headerRight && (
          <div className="flex flex-wrap items-center gap-1.5 max-w-full shrink-0">
            {headerRight}
          </div>
        )}
      </div>

      <div className="flex-1 p-3.5 flex flex-col min-h-0">{children}</div>

      {footer && (
        <div className="px-4 py-2.5 border-t border-line bg-raised/40 text-xs">
          {footer}
        </div>
      )}
    </section>
  )
}
