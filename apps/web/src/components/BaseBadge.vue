<script setup lang="ts">
  const { tone = "neutral" } = defineProps<{ tone?: "neutral" | "success" | "warning" }>();

  const tones = {
    neutral: "bg-ink/10 text-ink-muted ring-ink/25",
    success: "bg-success/10 text-success ring-success/25",
    warning: "bg-warning/10 text-warning ring-warning/25",
  };
</script>

<template>
  <span
    class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-label whitespace-nowrap ring-1 ring-inset [&_svg]:size-3"
    :class="tones[tone]"
  >
    <slot />
  </span>
</template>
