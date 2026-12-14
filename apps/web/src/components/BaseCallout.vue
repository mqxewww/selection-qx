<script setup lang="ts">
  import { CircleAlert, CircleCheck, Info, TriangleAlert } from "@lucide/vue";
  import type { Component } from "vue";

  const { tone = "neutral", icon } = defineProps<{
    tone?: "neutral" | "success" | "warning" | "error";
    icon?: Component;
  }>();

  const tones = {
    neutral: { class: "bg-ink/10 ring-ink/25 [&>svg]:text-ink-muted", icon: Info },
    success: { class: "bg-success/10 ring-success/25 [&>svg]:text-success", icon: CircleCheck },
    warning: { class: "bg-warning/10 ring-warning/25 [&>svg]:text-warning", icon: TriangleAlert },
    error: { class: "bg-error/10 ring-error/25 [&>svg]:text-error", icon: CircleAlert },
  };
</script>

<template>
  <div
    class="flex gap-3 rounded-sm px-4 py-3 text-ink ring-1 ring-inset"
    :class="tones[tone].class"
  >
    <component :is="icon ?? tones[tone].icon" class="mt-0.5 size-4 shrink-0" />
    <div class="min-w-0"><slot /></div>
  </div>
</template>
