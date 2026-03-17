/** @type {import('tailwindcss').Config} */
module.exports = {
  // NativeWind v4 uses content to scan ALL js/ts/tsx files
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // InkFlow brand palette — dark, edgy, professional
        ink: {
          50: "#f5f0ff",
          100: "#ede0ff",
          200: "#d8b4fe",
          300: "#c084fc",
          400: "#a855f7",
          500: "#9333ea",
          600: "#7c3aed",
          700: "#6d28d9",
          800: "#5b21b6",
          900: "#4c1d95",
        },
        surface: {
          DEFAULT: "#0D0D0D",
          card: "#1A1A1A",
          elevated: "#252525",
          border: "#2E2E2E",
        },
        // Semantic colors
        primary: {
          DEFAULT: "#9333ea",
          light: "#c084fc",
          dark: "#6d28d9",
        },
        accent: {
          DEFAULT: "#f59e0b",   // Golden amber for achievements/badges
          light: "#fcd34d",
          dark: "#d97706",
        },
        success: "#10b981",
        warning: "#f59e0b",
        error: "#ef4444",
        text: {
          primary: "#FAFAFA",
          secondary: "#A3A3A3",
          muted: "#525252",
        },
      },
      fontFamily: {
        sans: ["System"],
      },
    },
  },
  plugins: [],
};
