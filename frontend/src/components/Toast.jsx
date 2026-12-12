import React from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'

const VARIANTS = {
  success: {
    wrap: 'bg-surface border-sage/45 text-ink',
    icon: <CheckCircle2 className="w-4 h-4 text-sage shrink-0" />
  },
  warn: {
    wrap: 'bg-surface border-accent/50 text-ink',
    icon: <AlertCircle className="w-4 h-4 text-accent shrink-0" />
  },
  error: {
    wrap: 'bg-surface border-coral/50 text-ink',
    icon: <AlertCircle className="w-4 h-4 text-coral shrink-0" />
  }
}

export default function Toast({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const style = VARIANTS[t.variant] || VARIANTS.success
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[6px] border shadow-[0_1px_0_rgba(0,0,0,0.4)] text-xs ${style.wrap}`}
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
