/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#05070C',
        surface: '#0A0F17',
        raised: '#0F1622',
        line: '#1B2434',
        lineStrong: '#2A3548',
        ink: '#E7EEF9',
        muted: '#8894A8',
        dim: '#5C687C',
        emerald: {
          DEFAULT: '#10B981',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981'
        },
        emeraldDim: '#064E3B',
        amber: {
          DEFAULT: '#F59E0B',
          300: '#FCD34D',
          400: '#FBBF24',
          500: '#F59E0B'
        },
        amberDim: '#78350F',
        orange: '#F97316',
        crimson: '#EF4444',
        cyan: '#22D3EE'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'Cascadia Code', 'SF Mono', 'Consolas', 'monospace']
      },
      boxShadow: { glow: '0 0 0 1px rgba(16,185,129,0.25), 0 0 24px -6px rgba(16,185,129,0.35)' }
    }
  },
  plugins: []
}
