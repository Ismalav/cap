import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };
import cfg from "./app.config.json" with { type: "json" };

export default defineConfig({
  base: "./",
  plugins: [react(), { name: "nom-appli", transformIndexHtml: (h: string) => h.replaceAll("%NOM%", cfg.name) }],
  define: { __VERSION__: JSON.stringify(pkg.version) },
  build: { outDir: "dist" },
  server: { port: 5174 },
});
