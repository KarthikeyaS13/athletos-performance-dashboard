const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const tokens = (names, suffix = '') => Object.fromEntries(names.map((name) => [name, token(name + suffix)]));

const FILLS = ['accent', 'success', 'warning', 'danger', 'swim'];
const fills = { ...tokens(FILLS, '-fill'), strava: token('strava-fill') };

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      // Both themes are defined in src/theme.css
      colors: tokens(['background', 'surface', 'raised', 'track', 'line', 'ink', 'muted', ...FILLS]),
      backgroundColor: fills,
      gradientColorStops: fills,
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'Roboto', 'Outfit', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
