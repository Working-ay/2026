export default {
  content: ['./index.html', './*.tsx', './components/**/*.tsx', './pages/**/*.tsx', './admin/**/*.tsx', './lib/**/*.tsx'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        bg: '#000000',
        surface: '#0b0b0b',
        raised: '#171717',
        line: 'rgba(255,255,255,0.08)',
        ink: '#ededed',
        muted: '#a1a1a1',
        dim: '#666666',
        accent: '#d4d4d4',
      },
    },
  },
  plugins: [],
};
