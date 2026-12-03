<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { onMounted, ref } from "vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import { useApi } from "~web/composables/useApi";
  import { client } from "~web/libs/client";

  const { loading, error, run } = useApi();
  const status = ref<string>();

  onMounted(async () => {
    status.value = (await run(() => parseResponse(client.api.health.$get()))).status;
  });
</script>

<template>
  <div class="flex flex-col gap-8">
    <h1 class="font-display text-page-title text-ink-strong">Formations</h1>
    <BaseSkeleton v-if="loading" class="h-5 w-48" />
    <BaseCallout v-else-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
    <p v-else>Serveur : {{ status }}</p>
  </div>
</template>
