/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        muscle: {
          black: '#050505',
          red: '#E50914',
          'red-dark': '#B8000B',
          panel: '#111111',
          muted: '#B8B8B8',
        },
      },
    },
  },
  plugins: [],
}
