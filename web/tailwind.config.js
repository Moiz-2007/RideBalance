/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: '#141412',
        surface: {
          DEFAULT: '#171715',
          100: '#1e1d1a',
          200: '#252420',
          300: '#2e2c27',
        },
        accent: {
          DEFAULT: '#d69a36',
          light: '#e2aa4a',
          dark: '#b37d24',
        },
        border: {
          DEFAULT: 'rgba(234, 229, 217, 0.11)',
          light: 'rgba(234, 229, 217, 0.24)',
        },
        text: {
          primary: '#eae5d9',
          secondary: '#b3ac9e',
          muted: '#8c8678',
        },
        strategy: {
          B0: '#8c8678',
          B1: '#c85a44',
          B2: '#6e8ca8',
          P: '#d69a36',
        },
      },
      fontFamily: {
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['Geist', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
