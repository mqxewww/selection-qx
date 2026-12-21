<script setup lang="ts">
  import { useTemplateRef, watch } from "vue";
  import { START_LOCATION, useRoute, useRouter } from "vue-router";
  import AppHeader from "~web/components/AppHeader.vue";
  import AppToasts from "~web/components/AppToasts.vue";
  import { user } from "~web/domains/auth/session";

  const route = useRoute();
  const router = useRouter();

  // Signed out, by the user or by a 401 from an expired session.
  watch(user, (current) => {
    if (!current && !route.meta.public) {
      router.replace({ name: "sign-in", query: { redirect: route.fullPath } });
    }
  });

  // A new page moves the focus to its content, where screen readers and the Tab key start again. Not
  // on a query change (page, archives) or between the tabs of a course: it stays on the control used.
  const main = useTemplateRef("main");
  const courseTab = /^\/courses\/\d+(\/criteria|\/applications)?$/;
  router.afterEach((to, from, failure) => {
    if (failure || from === START_LOCATION || to.path === from.path) return;
    const sameCourse = to.params.id === from.params.id;
    if (sameCourse && courseTab.test(to.path) && courseTab.test(from.path)) return;
    main.value?.focus({ preventScroll: true });
  });
</script>

<template>
  <!-- Off screen until focused: the first Tab shows it, Enter skips the header. -->
  <a
    href="#main"
    class="fixed top-2 left-2 z-50 -translate-y-[200%] rounded-sm bg-primary px-3 py-2 font-medium text-on-primary focus:translate-y-0"
    @click.prevent="main?.focus()"
  >
    {{ $t("app.skipToContent") }}
  </a>
  <AppHeader v-if="user" />
  <main id="main" ref="main" tabindex="-1" class="mx-auto max-w-6xl px-6 py-12 outline-none">
    <RouterView />
  </main>
  <AppToasts />
</template>
