import React from 'react'

const DOT_CLASSES = {
  crimson: 'bg-crimson shadow-[0_0_8px_rgba(239,68,68,0.6)]',
  cyan: 'bg-cyan shadow-[0_0_8px_rgba(34,211,238,0.6)]',
  emerald: 'bg-emerald shadow-[0_0_8px_rgba(16,185,129,0.6)]'
}

export default function Panel({
  id,
  title,
  dotColor = 'emerald',
  meta,
  headerRight,
  children,
  footer,
  className = ''
}) {
  return (
    <section
      id={id}
      className={`flex flex-col bg-surface border border-line rounded-xl shadow-lg overflow-hidden transition-colors duration-150 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-line bg-raised/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${DOT_CLASSES[dotColor] || DOT_CLASSES.emerald}`}
            aria-hidden="true"
          />
          <h2 className="text-xs font-semibold tracking-wider uppercase text-ink truncate">
            {title}
          </h2>
          {meta && (
            <span className="text-[11px] font-mono text-muted truncate">
              {meta}
            </span>
          )}
        </div>
        {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
      </div>

      <div className="flex-1 p-4 flex flex-col min-h-0">{children}</div>

      {footer && (
        <div className="px-4 py-2.5 border-t border-line bg-raised/30 text-xs">
          {footer}
        </div>
      )}
    </section>
  )
}
