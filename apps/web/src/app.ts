import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "~web/App.vue";
import "@fontsource-variable/inter";
import "@fontsource-variable/outfit";
import "~web/app.css";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: "/courses" },
    { path: "/courses", component: () => import("~web/views/CoursesView.vue") },
    { path: "/:pathMatch(.*)*", component: () => import("~web/views/NotFoundView.vue") },
  ],
});

createApp(App).use(router).mount("#app");
