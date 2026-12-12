import React from 'react'

export default function ModeToggle({ mode, onChange, disabled = false }) {
  const options = [
    {
      id: 'developer',
      label: 'Developer',
      tooltip: 'Strict Developer Mode — secrets, credentials, tokens, network.'
    },
    {
      id: 'enterprise',
      label: 'Enterprise',
      tooltip:
        'Enterprise PII Mode — everything in Developer plus names, addresses, DOB, MRN, account numbers.'
    }
  ]

  return (
    <div
      className="inline-flex items-center p-0.5 rounded-lg bg-raised border border-line"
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
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all duration-150 ${
              active
                ? 'bg-emerald/15 text-emerald border border-emerald/40 shadow-sm'
                : 'bg-[#0F1622] text-muted border border-transparent hover:text-ink'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}
