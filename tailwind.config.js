/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        elementar: {
          navy: 'rgb(var(--color-navy) / <alpha-value>)',
          navyDark: 'rgb(var(--color-navy-dark) / <alpha-value>)',
          blue: 'rgb(var(--color-blue) / <alpha-value>)',
          teal: 'rgb(var(--color-teal) / <alpha-value>)',
          aqua: 'rgb(var(--color-aqua) / <alpha-value>)'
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
