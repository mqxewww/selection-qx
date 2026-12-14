<script setup lang="ts">
  import AppHeader from "~web/components/AppHeader.vue";
  import AppToasts from "~web/components/AppToasts.vue";
</script>

<template>
  <AppHeader />
  <main class="mx-auto max-w-6xl px-6 py-12">
    <RouterView />
  </main>
  <AppToasts />
</template>
