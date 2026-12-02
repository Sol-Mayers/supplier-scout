import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Приложение работает на локальных (замоканных) данных, внешних API нет,
// поэтому прокси на dev-сервере не нужен.
export default defineConfig({
  plugins: [react()],
});
