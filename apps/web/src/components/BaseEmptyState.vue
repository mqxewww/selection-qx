<script setup lang="ts">
  import { Inbox } from "@lucide/vue";
  import type { Component } from "vue";

  const {
    title,
    description,
    icon = Inbox,
  } = defineProps<{ title: string; description?: string; icon?: Component }>();
</script>

<template>
  <div class="flex flex-col items-center gap-2 px-6 py-12 text-center">
    <component :is="icon" class="size-6 text-ink-subtle" />
    <p class="text-card-title text-ink-strong">{{ title }}</p>
    <p v-if="description" class="text-ink-muted">{{ description }}</p>
    <div v-if="$slots.default" class="mt-2"><slot /></div>
  </div>
</template>
