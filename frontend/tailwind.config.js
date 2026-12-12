/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#1E1E21',
        surface: '#2B2B2E',
        well: '#232326',
        raised: '#343439',
        plum: '#6B5B7B',
        plumTint: '#3A3342',
        accent: '#F2C14E',
        accentTint: '#3B3424',
        line: '#3E3E44',
        lineStrong: '#54545C',
        ink: '#F3F2F5',
        muted: '#CCC9D4',
        dim: '#A8A5B2',
        sage: '#7BC99F',
        sageTint: '#24342B',
        coral: '#E87C7C',
        coralTint: '#3B2628'
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'Cascadia Code', 'SF Mono', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
}
