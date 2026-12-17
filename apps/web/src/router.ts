import { parseResponse } from "hono/client";
import { createRouter, createWebHistory } from "vue-router";
import { type Role, user } from "~web/domains/auth/session";
import { client } from "~web/libs/client";

declare module "vue-router" {
  interface RouteMeta {
    /** Reachable signed out (sign-in page only). */
    public?: boolean;
    roles?: Role[];
  }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: "/courses" },
    {
      path: "/sign-in",
      name: "sign-in",
      component: () => import("~web/views/SignInView.vue"),
      meta: { public: true },
    },
    { path: "/password", name: "password", component: () => import("~web/views/PasswordView.vue") },
    {
      path: "/courses",
      children: [
        { path: "", component: () => import("~web/views/CoursesView.vue") },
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
    { path: "/trash", component: () => import("~web/views/TrashView.vue") },
    {
      path: "/accounts",
      component: () => import("~web/views/AccountsView.vue"),
      meta: { roles: ["admin"] },
    },
    { path: "/:pathMatch(.*)*", component: () => import("~web/views/NotFoundView.vue") },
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
