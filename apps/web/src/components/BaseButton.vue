<script setup lang="ts">
  import { LoaderCircle } from "@lucide/vue";

  const {
    variant = "secondary",
    size = "md",
    type = "button",
    loading = false,
    disabled = false,
  } = defineProps<{
    variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
    /** `icon`: 32×32 square for a single icon; give it an `aria-label`. */
    size?: "md" | "sm" | "icon";
    type?: "button" | "submit";
    loading?: boolean;
    disabled?: boolean;
  }>();

  // Hover moves `--fill` 8% towards ink-strong: darker in light, lighter in dark.
  const shade = "hover:bg-[color-mix(in_oklab,var(--fill),var(--color-ink-strong)_8%)]";
  const variants = {
    primary: `[--fill:var(--color-primary)] text-on-primary ${shade}`,
    secondary: `[--fill:var(--color-surface-raised)] text-ink ring-1 ring-hairline-strong ring-inset ${shade}`,
    outline: `[--fill:var(--color-canvas)] text-ink ring-1 ring-hairline-strong ring-inset ${shade}`,
    ghost: "[--fill:transparent] text-ink-muted hover:bg-surface-raised hover:text-ink",
    danger: `[--fill:var(--color-error)] text-on-error ${shade}`,
  };
  const sizes = { md: "h-9 gap-2 px-3", sm: "h-8 gap-1.5 px-3", icon: "size-8" };
</script>

<template>
  <button
    :type
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
    class="relative inline-flex shrink-0 items-center justify-center rounded-sm bg-(--fill) text-body font-medium whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4"
    :class="[variants[variant], sizes[size]]"
  >
    <!-- The label stays in place, hidden, so the button keeps its width while loading. -->
    <span class="contents" :class="{ invisible: loading }"><slot /></span>
    <LoaderCircle v-if="loading" class="absolute animate-spin" />
  </button>
</template>
