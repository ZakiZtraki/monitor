/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        terminal: {
          bg:      '#0d1117',
          sidebar: '#161b22',
          border:  '#30363d',
          text:    '#c9d1d9',
          muted:   '#8b949e',
          accent:  '#58a6ff',
          green:   '#3fb950',
          red:     '#f85149',
          yellow:  '#d29922',
        },
      },
    },
  },
  plugins: [],
};
