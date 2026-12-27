/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        pixel: ['"Press Start 2P"', 'monospace'],
        arcade: ['Silkscreen', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        cufe: {
          sky: '#5C94FC',
          sunset: '#E86A33',
          dome: '#D9A76A',
        },
        cairo: {
          night: '#0D1326',
          gold: '#F6C453',
          arcade: '#1B1438',
        },
      },
    },
  },
  plugins: [],
};
