import React from 'react'

export default function ModeToggle({ mode, onChange, disabled = false }) {
  const options = [
    {
      id: 'developer',
      label: 'Developer',
      tooltip: 'Secrets, credentials, tokens, network'
    },
    {
      id: 'enterprise',
      label: 'Enterprise',
      tooltip: 'Developer rules plus names, addresses, DOB, MRN, account numbers'
    }
  ]

  return (
    <div
      className="inline-flex items-center p-0.5 rounded-md bg-well border border-line"
      role="group"
      aria-label="Detection mode"
    >
      {options.map((opt) => {
        const active = mode === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            disabled={disabled}
            title={opt.tooltip}
            onClick={() => onChange(opt.id)}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 ${
              active
                ? 'bg-plum text-ink'
                : 'text-muted hover:text-ink'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
