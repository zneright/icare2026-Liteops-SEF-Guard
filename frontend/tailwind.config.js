/** SEF-Guard "mission control" dark theme.
 * Track colours are fixed everywhere (UI, map, charts, PDFs):
 * violet = Check filing, coral = Hold clinic, sky = Fix reporting, forest = Monitor. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#070F1D",
        surface: "#0E1A2B",
        "surface-muted": "#14243A",
        border: "#22344D",
        ink: "#E6EDF5",
        "ink-muted": "#9FB0C4",
        forest: { DEFAULT: "#34D399", light: "#6EE7B7", tint: "#0E2A24" },
        teal: { DEFAULT: "#2DD4BF", tint: "#0C2A2C" },
        sky: { DEFAULT: "#38BDF8", tint: "#0C2238" },
        violet: { DEFAULT: "#A78BFA", tint: "#1D1838" },
        coral: { DEFAULT: "#F87171", tint: "#2E1518" },
        earth: { DEFAULT: "#D6A77A", tint: "#2A2018" },
      },
      fontFamily: {
        serif: ["Georgia", "Cambria", '"Times New Roman"', "Times", "serif"],
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      boxShadow: {
        glass: "0 20px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.04)",
        glow: "0 0 24px rgba(45,212,191,0.35)",
      },
      keyframes: {
        "fade-up": { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
      },
      animation: { "fade-up": "fade-up 420ms cubic-bezier(.16,1,.3,1) both" },
    },
  },
  plugins: [],
};
