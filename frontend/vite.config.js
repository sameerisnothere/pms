import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The dev server proxies /api calls to the Express backend on port 5000,
// so the frontend can just fetch("/api/patients") with no CORS fuss.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:5000",
    },
  },
});
