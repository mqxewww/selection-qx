<script setup lang="ts">
  import { watch } from "vue";
  import { useRoute, useRouter } from "vue-router";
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
</script>

<template>
  <AppHeader v-if="user" />
  <main class="mx-auto max-w-6xl px-6 py-12">
    <RouterView />
  </main>
  <AppToasts />
</template>
