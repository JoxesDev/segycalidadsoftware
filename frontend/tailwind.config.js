/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef8fa',
          100: '#d4eef3',
          500: '#0f768a',
          700: '#0f5c6e',
          900: '#0a3d4a',
        },
      },
    },
  },
  plugins: [],
};
