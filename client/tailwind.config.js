/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Baloo 2"', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        wood: {
          50: '#FDF8F0',
          100: '#F7EBD7',
          200: '#EDD4AE',
          300: '#DFB67E',
          400: '#C9934F',
          500: '#A97235',
          600: '#855627',
          700: '#643E1D',
          800: '#462B14',
          900: '#2E1B0C',
        },
        meadow: {
          50: '#F0FDF4',
          100: '#DCFCE7',
          200: '#BBF7D0',
          500: '#22C55E',
          600: '#16A34A',
          700: '#15803D',
          800: '#166534',
        },
      },
      boxShadow: {
        card: '0 4px 0 rgba(100, 62, 29, 0.16), 0 8px 18px rgba(46, 27, 12, 0.12)',
        'card-lift': '0 7px 0 rgba(100, 62, 29, 0.22), 0 14px 26px rgba(46, 27, 12, 0.18)',
        panel: '0 3px 0 rgba(100, 62, 29, 0.14), 0 6px 14px rgba(46, 27, 12, 0.08)',
        btn: '0 3px 0 rgba(0, 0, 0, 0.22)',
      },
    },
  },
  plugins: [],
};
