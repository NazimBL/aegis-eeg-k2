/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#080c14',
        'bg-card': '#0d1320',
        'bg-card-border': '#1a2540',
        'primary': '#4d9fff',
        'primary-dim': '#1e3a5f',
        'state-stable': '#4ade80',
        'state-watch': '#fb923c',
        'state-critical': '#f87171',
        'state-calibrating': '#60a5fa',
        'state-offline': '#4b5563',
        'text-primary': '#e2eaf5',
        'text-secondary': '#5a7a9e',
        'text-dim': '#2a3f5a',
      },
      fontFamily: {
        mono: ['"IBM Plex Mono"', 'monospace'],
        display: ['"Cormorant Garamond"', 'serif'],
      },
    },
  },
  plugins: [],
}

