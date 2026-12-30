/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFBF2',
        cream: '#FFF4DC',
        ink: '#2D261F',
        muted: '#7B6F63',
        coral: '#F26B5B',
        amberWarm: '#F5A623',
        mint: '#2BB39B',
        skySoft: '#4A90D9',
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'ui-rounded',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 6px 24px -8px rgba(84, 58, 30, 0.10)',
        card: '0 2px 12px -4px rgba(84, 58, 30, 0.08)',
        dock: '0 -8px 30px -12px rgba(84, 58, 30, 0.14)',
      },
    },
  },
  plugins: [],
};
