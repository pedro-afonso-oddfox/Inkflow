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
          300: "#F2A595",
          400: "#a855f7",
          500: "#C8402B",
          600: "#7c3aed",
          700: "#6d28d9",
          800: "#5b21b6",
          900: "#4c1d95",
        },
        surface: {
          DEFAULT: "#121110",
          card: "#1C1A18",
          elevated: "#26231F",
          border: "#34302B",
        },
        // Semantic colors
        primary: {
          DEFAULT: "#C8402B",
          light: "#F2A595",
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
          primary: "#EDE6DA",
          secondary: "#A39C90",
          muted: "#8A8378",
        },
      },
      fontFamily: {
        sans: ["System"],
      },
    },
  },
  plugins: [],
};
