import React from 'react'
import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react'

const VARIANTS = {
  success: {
    wrap: 'bg-raised border-emerald/50 text-ink',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald shrink-0" />
  },
  warn: {
    wrap: 'bg-raised border-amber/50 text-ink',
    icon: <AlertTriangle className="w-4 h-4 text-amber shrink-0" />
  },
  error: {
    wrap: 'bg-raised border-crimson/50 text-ink',
    icon: <XCircle className="w-4 h-4 text-crimson shrink-0" />
  }
}

export default function Toast({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const style = VARIANTS[t.variant] || VARIANTS.success
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border shadow-xl text-xs transition-all duration-150 ${style.wrap}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {style.icon}
              <span className="truncate font-medium">{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-muted hover:text-ink transition-colors duration-150 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
