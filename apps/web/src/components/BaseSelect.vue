<script setup lang="ts" generic="T extends string | number | null">
  import { ChevronDown } from "@lucide/vue";

  defineOptions({ inheritAttrs: false });
  const model = defineModel<T>();
</script>

<template>
  <div class="relative">
    <select v-model="model" v-bind="$attrs" class="appearance-none pr-9 control">
      <slot />
    </select>
    <ChevronDown
      class="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
    />
  </div>
</template>
