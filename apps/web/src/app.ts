import { createApp } from "vue";
import App from "~web/App.vue";
import { router } from "~web/router";
import "@fontsource-variable/inter";
import "@fontsource-variable/outfit";
import "~web/app.css";

createApp(App).use(router).mount("#app");
