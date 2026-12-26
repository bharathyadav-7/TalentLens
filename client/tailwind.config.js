/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        'bg-elevated': 'var(--color-bg-elevated)',
        primary: 'var(--color-primary)',
        'primary-hover': 'var(--color-primary-hover)',
        'on-primary': 'var(--color-on-primary)',
        secondary: 'var(--color-secondary)',
        accent: 'var(--color-accent)',
        'accent-hover': 'var(--color-accent-hover)',
        'on-accent': 'var(--color-on-accent)',
        success: 'var(--color-success)',
        warning: 'var(--color-warning)',
        danger: 'var(--color-danger)',
        text: 'var(--color-text)',
        muted: 'var(--color-muted)',
        glass: 'var(--glass-bg)',
        'glass-hover': 'var(--glass-bg-hover)',
        'glass-border': 'var(--glass-border)',
        'glass-border-strong': 'var(--glass-border-strong)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        glass: 'var(--glass-radius)',
      },
      boxShadow: {
        glass: 'var(--glass-shadow)',
        'glass-sm': 'var(--glass-shadow-sm)',
      },
      transitionDuration: {
        subtle: '200ms',
      },
    },
  },
  plugins: [],
};
