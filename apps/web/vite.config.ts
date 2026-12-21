import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  // vue-i18n build flags: Composition API only.
  define: {
    __VUE_I18N_FULL_INSTALL__: true,
    __VUE_I18N_LEGACY_API__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
  },
  resolve: { tsconfigPaths: true },
  // Same origin as in production, where the server also serves the web build.
  server: { proxy: { "/api": "http://localhost:3000" } },
});
