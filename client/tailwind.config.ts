import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        fv: {
          bg: '#090D16',
          sidebar: '#0D1320',
          card: '#151C2C',
          elevated: '#1B2538',
          primary: '#8B5CF6',
          secondary: '#06B6D4',
          success: '#22C55E',
          text: '#F8FAFC',
          muted: '#94A3B8',
          border: '#293247',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Bricolage Grotesque', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(139, 92, 246, 0.35)',
        card: '0 10px 30px -12px rgba(2, 6, 23, 0.65)',
      },
    },
  },
  plugins: [],
};

export default config;
