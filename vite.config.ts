import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Опциональный live-парсер (node scripts/parse-server.js) поднимается на 8787
// и проксируется на /api, чтобы фронтенд мог отличить живые данные от снапшота.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
});
