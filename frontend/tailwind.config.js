/** SEF-Guard light, government-style theme (navy + teal from the logo, white surfaces).
 * Track colours are fixed everywhere (UI, map, charts, PDFs):
 * violet = Check filing, coral = Hold clinic, sky = Fix reporting, forest = Monitor. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F3F6FA",
        surface: "#FFFFFF",
        "surface-muted": "#EDF2F8",
        border: "#D3DCE8",
        ink: "#0F1E36",
        "ink-muted": "#4F6079",
        navy: { DEFAULT: "#0B2A5B", light: "#1D4E89", tint: "#E6EDF7" },
        forest: { DEFAULT: "#047857", light: "#10B981", tint: "#E3F4EC" },
        teal: { DEFAULT: "#0B7F77", tint: "#E0F3F1" },
        sky: { DEFAULT: "#0369A1", tint: "#E4F0F9" },
        violet: { DEFAULT: "#6D28D9", tint: "#EFE9FB" },
        coral: { DEFAULT: "#C0262D", tint: "#FCEBEC" },
        earth: { DEFAULT: "#92400E", tint: "#FAF0E4" },
      },
      fontFamily: {
        serif: ["Georgia", "Cambria", '"Times New Roman"', "Times", "serif"],
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
      },
      boxShadow: {
        glass: "0 1px 2px rgba(15,30,54,0.06), 0 8px 24px -6px rgba(15,30,54,0.10)",
        glow: "0 0 0 3px rgba(11,127,119,0.18)",
      },
      keyframes: {
        "fade-up": { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
      },
      animation: { "fade-up": "fade-up 420ms cubic-bezier(.16,1,.3,1) both" },
    },
  },
  plugins: [],
};
