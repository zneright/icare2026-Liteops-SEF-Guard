/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#FBFBF9",
        surface: "#FFFFFF",
        "surface-muted": "#F4F4F0",
        border: "#E5E5E0",
        ink: "#111827",
        "ink-muted": "#57534E",
        forest: {
          DEFAULT: "#0F4C3A",
          light: "#19664F",
          tint: "#ECF5F1",
        },
        teal: {
          DEFAULT: "#0F766E",
          tint: "#EBF6F5",
        },
        sky: {
          DEFAULT: "#0369A1",
          tint: "#EDF6FC",
        },
        violet: {
          DEFAULT: "#5B21B6",
          tint: "#F4F0FC",
        },
        coral: {
          DEFAULT: "#B91C1C",
          tint: "#FDF2F2",
        },
        earth: {
          DEFAULT: "#6B4E3D",
          tint: "#F7F3EE",
        },
      },
      fontFamily: {
        serif: ["Georgia", "Cambria", '"Times New Roman"', "Times", "serif"],
        sans: [
          "Inter",
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
