/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#150b0f',
        'on-background': '#fddde8',
        surface: '#150b0f',
        'surface-dim': '#150b0f',
        'surface-bright': '#3a272f',
        'surface-container-lowest': '#0d0609',
        'surface-container-low': '#1c1015',
        'surface-container': '#24151b',
        'surface-container-high': '#2b1b22',
        'surface-container-highest': '#332028',
        'surface-variant': '#332028',
        'on-surface': '#fff8f2',
        'on-surface-variant': '#c8b0b8',
        outline: '#886f78',
        'outline-variant': '#58424b',
        primary: '#f4a29e',
        'primary-bright': '#ffb3af',
        'primary-dim': '#e58e8a',
        'on-primary': '#2d1214',
        'primary-container': '#7e403e',
        'on-primary-container': '#ffdbd8',
        secondary: '#f6c28b',
        'secondary-dim': '#e1af7a',
        'on-secondary': '#3b2406',
        'secondary-container': '#553409',
        'on-secondary-container': '#ffddbb',
        tertiary: '#fff8f2',
        'mint-soft': '#a7d7c5',
        error: '#f97758',
        'error-container': '#85230a',
        'on-error-container': '#ff9b82',
      },
      fontFamily: {
        display: ['"Playfair Display"', '"Noto Serif"', 'serif'],
        serif: ['"Playfair Display"', '"Noto Serif"', 'serif'],
        sans: ['"Be Vietnam Pro"', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      borderRadius: {
        card: '1.25rem',
        modal: '1.5rem',
      },
      backdropBlur: {
        glass: '16px',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)', opacity: '0.35' },
          '50%': { transform: 'translate3d(10px, -18px, 0)', opacity: '0.85' },
        },
        fadeInScale: {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
      },
      animation: {
        'float-slow': 'floatSlow 7s ease-in-out infinite',
        'fade-in-scale': 'fadeInScale 0.25s cubic-bezier(0.22, 1, 0.36, 1) forwards',
      },
    },
  },
  plugins: [],
};
