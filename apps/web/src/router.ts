import { parseResponse } from "hono/client";
import { watch } from "vue";
import { createRouter, createWebHistory, type RouteLocationNormalized } from "vue-router";
import { type Role, user } from "~web/domains/auth/session";
import { client } from "~web/libs/client";
import { locale, t } from "~web/libs/i18n";

declare module "vue-router" {
  interface RouteMeta {
    /** Reachable signed out (sign-in page only). */
    public?: boolean;
    roles?: Role[];
    /** Browser tab title, as a message key; course pages set theirs from the course (CourseView). */
    title?: string;
  }
}

export const pageTitle = (title: string) => `${title} · SelectionQX`;

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: "/courses" },
    {
      path: "/sign-in",
      name: "sign-in",
      component: () => import("~web/views/SignInView.vue"),
      meta: { public: true, title: "pages.signIn" },
    },
    {
      path: "/password",
      name: "password",
      component: () => import("~web/views/PasswordView.vue"),
      meta: { title: "pages.password" },
    },
    {
      path: "/courses",
      children: [
        {
          path: "",
          component: () => import("~web/views/CoursesView.vue"),
          meta: { title: "pages.courses" },
        },
        {
          path: ":id",
          component: () => import("~web/views/CourseView.vue"),
          children: [
            { path: "", component: () => import("~web/views/CourseOverviewView.vue") },
            { path: "criteria", component: () => import("~web/views/CourseCriteriaView.vue") },
            {
              path: "applications",
              component: () => import("~web/views/CourseApplicationsView.vue"),
            },
            {
              path: "applications/new",
              component: () => import("~web/views/ApplicationView.vue"),
              meta: { roles: ["admin", "evaluator"] },
            },
            {
              path: "applications/:applicationId",
              component: () => import("~web/views/ApplicationView.vue"),
            },
          ],
        },
      ],
    },
    {
      path: "/trash",
      component: () => import("~web/views/TrashView.vue"),
      meta: { title: "pages.trash" },
    },
    {
      path: "/accounts",
      component: () => import("~web/views/AccountsView.vue"),
      meta: { roles: ["admin"], title: "pages.accounts" },
    },
    {
      path: "/:pathMatch(.*)*",
      component: () => import("~web/views/NotFoundView.vue"),
      meta: { title: "pages.notFound" },
    },
  ],
});

let sessionLoaded = false;

router.beforeEach(async (to) => {
  if (!sessionLoaded) {
    sessionLoaded = true;
    user.value = await parseResponse(client.api.auth.me.$get()).catch(() => null);
  }
  if (to.meta.public) return user.value ? "/" : true;
  if (!user.value) return { name: "sign-in", query: { redirect: to.fullPath } };
  if (user.value.mustChangePassword && to.name !== "password") return { name: "password" };
  if (to.meta.roles && !to.meta.roles.includes(user.value.role)) return "/";
  return true;
});

function setTitle(to: RouteLocationNormalized) {
  if (to.meta.title) document.title = pageTitle(t(to.meta.title));
}
router.afterEach(setTitle);
watch(locale, () => setTitle(router.currentRoute.value));
