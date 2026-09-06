import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Tri-state theming for the Artifacts host: an explicit data-theme="dark"
  // (set on the root element) always wins; an explicit data-theme="light"
  // always suppresses dark styling even if the OS prefers dark; with
  // neither attribute present ("system"), fall back to prefers-color-scheme.
  // Plain `darkMode: 'media'` ignores data-theme entirely, which is what
  // caused dark-only styles (e.g. the active category chip) to render
  // against a host-painted light background when the two disagreed.
  darkMode: [
    'variant',
    ['@media (prefers-color-scheme: dark) { &:not(:is([data-theme="light"] *)) }', '&:is([data-theme="dark"] *)'],
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#f5f6f3',
          alt: '#eceee9',
          dark: '#15170f',
          'dark-alt': '#1b1e14',
        },
        ink: {
          DEFAULT: '#1c1d16',
          muted: '#5c5f52',
          faint: '#8a8d7d',
          dark: '#f2f3ec',
          'dark-muted': '#a7ab98',
          'dark-faint': '#717565',
        },
        line: {
          DEFAULT: '#dcdccf',
          strong: '#c3c4b2',
          dark: '#33362a',
          'dark-strong': '#464a38',
        },
        amber: {
          50: '#fbf3e6',
          400: '#d98f2e',
          500: '#b4690e',
          600: '#8f530b',
          300: '#e8a33d',
        },
        good: { DEFAULT: '#2c7a4b', dark: '#5fd18f' },
        warn: { DEFAULT: '#a3441f', dark: '#e2895c' },
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Public Sans"', '-apple-system', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      maxWidth: { content: '1180px' },
    },
  },
  plugins: [],
} satisfies Config;
