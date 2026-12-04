/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Oswald', 'Manrope', 'sans-serif'],
      },
      colors: {
        club: {
          bg: '#070B08',
          surface: '#0C130E',
          card: '#101A13',
          border: '#1B2E22',
          neon: '#00E676',
        },
      },
      boxShadow: {
        emeraldGlow: '0 0 30px -6px rgba(16, 185, 129, 0.45)',
        emeraldSoft: '0 0 50px -15px rgba(0, 230, 118, 0.28)',
      },
    },
  },
  plugins: [],
};
