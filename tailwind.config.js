/** @type {import('tailwindcss').Config} */

// One neutral scale stands in for every accent hue, so the interface is
// black, white and grey. Red, amber and green are kept for status only.
const ink = {
  50: '#fafafa',
  100: '#f4f4f5',
  200: '#e4e4e7',
  300: '#d4d4d8',
  400: '#a1a1aa',
  500: '#71717a',
  600: '#18181b',
  700: '#09090b',
  800: '#27272a',
  900: '#18181b',
  950: '#09090b',
};
const grey = {
  50: '#fafafa',
  100: '#f4f4f5',
  200: '#e4e4e7',
  300: '#d4d4d8',
  400: '#a1a1aa',
  500: '#71717a',
  600: '#52525b',
  700: '#3f3f46',
  800: '#27272a',
  900: '#18181b',
  950: '#09090b',
};
const amber = {
  50: '#fffbeb',
  100: '#fef3c7',
  200: '#fde68a',
  300: '#fcd34d',
  400: '#d9a406',
  500: '#b98a04',
  600: '#92610a',
  700: '#7a4f0b',
  800: '#6b4409',
  900: '#573708',
};
const green = {
  50: '#f1f8f3',
  100: '#dff0e4',
  200: '#c2e0cb',
  300: '#93c7a3',
  400: '#5ea877',
  500: '#3d8b59',
  600: '#2f7347',
  700: '#285c3b',
  800: '#234a31',
  900: '#1d3d29',
};
const red = {
  50: '#fdf3f2',
  100: '#fbe4e2',
  200: '#f6cbc7',
  300: '#eda29b',
  400: '#de6f65',
  500: '#c9483d',
  600: '#b0372d',
  700: '#932c24',
  800: '#7a2822',
  900: '#662520',
};

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      colors: {
        gray: grey,
        slate: grey,
        blue: ink,
        indigo: ink,
        purple: ink,
        violet: ink,
        pink: ink,
        teal: ink,
        cyan: ink,
        sky: ink,
        orange: amber,
        yellow: amber,
        amber,
        green,
        emerald: green,
        red,
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
      },
      borderRadius: {
        md: '4px',
        lg: '6px',
        xl: '8px',
        '2xl': '8px',
      },
      boxShadow: {
        sm: 'none',
        DEFAULT: 'none',
        md: 'none',
        lg: '0 8px 30px rgb(0 0 0 / 0.10)',
        xl: '0 8px 30px rgb(0 0 0 / 0.12)',
        '2xl': '0 8px 30px rgb(0 0 0 / 0.14)',
      },
      scale: {
        105: '1',
      },
    },
  },
  plugins: [],
}
