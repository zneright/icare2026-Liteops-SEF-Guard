import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // Heavy libraries in their own cacheable chunks; each step is lazy-loaded in App.tsx.
        manualChunks: {
          maplibre: ["maplibre-gl"],
          recharts: ["recharts"],
          react: ["react", "react-dom"],
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ["maplibre-gl"],
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/tests/setup.ts",
    // The full workspace renders heavy views (3D map, charts); give slower machines room.
    testTimeout: 20000,
  },
});
