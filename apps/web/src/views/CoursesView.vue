<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { onMounted, ref } from "vue";
  import { useApi } from "~web/composables/useApi";
  import { client } from "~web/libs/client";

  const { loading, error, run } = useApi();
  const status = ref<string>();

  onMounted(async () => {
    status.value = (await run(() => parseResponse(client.api.health.$get()))).status;
  });
</script>

<template>
  <main class="p-8">
    <h1 class="text-2xl font-semibold">Formations</h1>
    <p v-if="loading">Connexion au serveur…</p>
    <p v-else-if="error" role="alert">{{ error }}</p>
    <p v-else>Serveur : {{ status }}</p>
  </main>
</template>
