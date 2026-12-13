export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Public Sans"', 'system-ui', 'sans-serif'],
        display: ['Sora', '"Public Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: { 950: '#0C1524', 900: '#121F33', 800: '#1B2B45', 300: '#9FB0C8' },
        canvas: '#F1F4F8',
        line: '#E2E7EE',
        brand: { DEFAULT: '#0F7B80', dark: '#0B6468', soft: '#E4F3F3', light: '#5CC8CC' },
        high: { DEFAULT: '#C9283E', soft: '#FCEBEE' },
        mid: { DEFAULT: '#A86A00', soft: '#FDF2D9' },
        safe: { DEFAULT: '#16795A', soft: '#E4F4EC' },
      },
    },
  },
  plugins: [],
};
