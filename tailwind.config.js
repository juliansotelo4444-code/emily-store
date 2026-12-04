/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'th-bg': 'rgb(var(--th-bg) / <alpha-value>)',
        'th-card': 'rgb(var(--th-card) / <alpha-value>)',
        'th-chip': 'rgb(var(--th-chip) / <alpha-value>)',
        'th-accent': 'rgb(var(--th-accent) / <alpha-value>)',
        'th-glow': 'rgb(var(--th-glow) / <alpha-value>)',
        'th-ink': 'rgb(var(--th-ink) / <alpha-value>)',
        'th-muted': 'rgb(var(--th-muted) / <alpha-value>)',
        'th-notice-from': 'rgb(var(--th-notice-from) / <alpha-value>)',
        'th-notice-via': 'rgb(var(--th-notice-via) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        serif: ['var(--th-font-display, "Playfair Display")', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
