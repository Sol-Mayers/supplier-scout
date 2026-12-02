import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Приложение работает на локальных (замоканных) данных, внешних API нет,
// поэтому прокси на dev-сервере не нужен.
// Для GitHub Pages ассеты должны ссылаться с подпапки /<repo>/.
// В CI имя репозитория приходит в GITHUB_REPOSITORY, локально — фолбэк.
const repo = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "supplier-scout";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? `/${repo}/` : "/",
}));
