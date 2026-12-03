<script setup lang="ts">
  import { FileQuestionMark } from "@lucide/vue";
  import BaseEmptyState from "~web/components/BaseEmptyState.vue";
</script>

<template>
  <h1 class="sr-only">Page introuvable</h1>
  <BaseEmptyState
    :icon="FileQuestionMark"
    title="Page introuvable"
    description="Cette adresse ne correspond à aucune page."
  >
    <RouterLink to="/" class="font-medium text-primary underline">Retour à l'accueil</RouterLink>
  </BaseEmptyState>
</template>
