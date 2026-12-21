<script setup lang="ts">
  import { FileQuestionMark } from "@lucide/vue";
  import BaseEmptyState from "~web/components/BaseEmptyState.vue";
</script>

<template>
  <h1 class="sr-only">{{ $t("pages.notFound") }}</h1>
  <BaseEmptyState
    :icon="FileQuestionMark"
    :title="$t('pages.notFound')"
    :description="$t('notFound.description')"
  >
    <RouterLink to="/" class="font-medium text-primary underline">
      {{ $t("notFound.home") }}
    </RouterLink>
  </BaseEmptyState>
</template>
