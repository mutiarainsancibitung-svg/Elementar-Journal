/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        elementar: {
          navy: '#17365D',
          navyDark: '#102A49',
          blue: '#2368D8',
          teal: '#087F8C',
          aqua: '#18A6B8'
        }
      },
      boxShadow: {
        soft: '0 16px 42px rgba(23, 54, 93, 0.08)',
        hero: '0 18px 44px rgba(16, 42, 73, 0.19)'
      }
    }
  },
  plugins: []
};
