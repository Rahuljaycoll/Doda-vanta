/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{html,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        vanta: {
          black: '#050505',
          matte: '#0B0B0B',
          surface: '#111111',
          elevated: '#181818',
          hover: '#212121',
          orange: '#22C55E',
          'orange-bright': '#4ADE80',
          'orange-dim': '#0A2416',
          white: '#FFFFFF',
          silver: '#B5B5B5',
          muted: '#707070',
        },
      },
      fontFamily: {
        sans: ['"Segoe UI Variable Display"', '"Segoe UI"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        capsule: '0 22px 60px rgba(0, 0, 0, 0.82), 0 6px 18px rgba(0, 0, 0, 0.6)',
        'capsule-idle': '0 10px 28px rgba(0, 0, 0, 0.72), 0 2px 8px rgba(0, 0, 0, 0.5)',
        'orange-dot': '0 0 10px rgba(34, 197, 94, 0.7)',
      },
    },
  },
  plugins: [],
};
