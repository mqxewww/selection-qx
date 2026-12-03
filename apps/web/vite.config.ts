import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  // Same origin as in production, where nginx forwards /api to the server.
  server: { proxy: { "/api": "http://localhost:3000" } },
});
