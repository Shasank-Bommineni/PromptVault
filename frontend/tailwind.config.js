/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#0D0E10',
        surface: '#141518',
        well: '#0D0E10',
        raised: '#1A1C20',
        accent: '#F0B547',
        accentTint: 'rgba(240, 181, 71, 0.14)',
        line: '#26282D',
        lineStrong: '#34373D',
        ink: '#E8E6E1',
        muted: '#A4A6AE',
        dim: '#9C9EA6',
        sage: '#4FBF8B',
        sageTint: 'rgba(79, 191, 139, 0.14)',
        coral: '#E5534B',
        coralTint: 'rgba(229, 83, 75, 0.14)'
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'Cascadia Code', 'SF Mono', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
}
