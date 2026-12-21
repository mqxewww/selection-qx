import { createApp } from "vue";
import App from "~web/App.vue";
import { i18n } from "~web/libs/i18n";
import { router } from "~web/router";
import "@fontsource-variable/inter";
import "@fontsource-variable/outfit";
import "~web/app.css";

createApp(App).use(i18n).use(router).mount("#app");
