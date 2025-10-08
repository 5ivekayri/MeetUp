/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        rose1: '#ffe4f0',
        rose2: '#ffb8d1',
        rose3: '#ff8bb8',
        rose4: '#ff5f9b',
      },
      backgroundImage: {
        romantic: 'radial-gradient(circle at 10% 20%, rgba(255, 143, 200, 0.8) 0%, rgba(255, 215, 230, 0.4) 35%, rgba(255, 170, 200, 0.6) 60%, rgba(255, 95, 155, 0.6) 100%)',
      },
      boxShadow: {
        dreamy: '0 20px 60px -20px rgba(255, 143, 200, 0.45)',
      },
      keyframes: {
        floaty: {
          '0%, 100%': { transform: 'translateY(0px) scale(1)' },
          '50%': { transform: 'translateY(-20px) scale(1.05)' },
        },
        pop: {
          '0%': { transform: 'scale(0.5)', opacity: '0' },
          '50%': { transform: 'scale(1.1)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        confetti: {
          '0%': { transform: 'translate3d(0,0,0)', opacity: '1' },
          '100%': { transform: 'translate3d(var(--tw-confetti-x, 0px), -120vh, 0)', opacity: '0' },
        },
      },
      animation: {
        floaty: 'floaty 8s ease-in-out infinite',
        pop: 'pop 0.6s ease-out',
        confetti: 'confetti var(--tw-confetti-duration, 6s) linear forwards',
      },
    },
  },
  plugins: [],
};
