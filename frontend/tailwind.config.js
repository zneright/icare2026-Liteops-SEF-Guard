/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F7F7F4",
        surface: "#FFFFFF",
        "surface-muted": "#F1F3EE",
        border: "#E2E4DF",
        ink: "#1C2421",
        "ink-muted": "#52605A",
        forest: {
          DEFAULT: "#1B4D3E",
          light: "#276B56",
          tint: "#EBF3F0",
        },
        earth: {
          DEFAULT: "#6B4E3D",
          tint: "#F5EFEA",
        },
      },
      fontFamily: {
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
