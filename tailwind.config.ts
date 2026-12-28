import type { Config } from 'tailwindcss';
import typography from '@tailwindcss/typography';

/** Colours are CSS variables from globals.css: the tutorials swap them for light and dark. */
const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        violet: 'rgb(var(--c-violet) / <alpha-value>)',
        gold: 'rgb(var(--c-gold) / <alpha-value>)',
        pearl: 'rgb(var(--c-pearl) / <alpha-value>)',
        ink: 'rgb(var(--c-ink) / <alpha-value>)',
      },
      fontFamily: { sans: ['var(--font-ui)', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [typography],
};

export default config;
