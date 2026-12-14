<script setup lang="ts">
  import { computed, useId } from "vue";

  const {
    label,
    helper,
    error,
    required = false,
  } = defineProps<{
    label: string;
    helper?: string;
    error?: string | null;
    required?: boolean;
  }>();

  const id = useId();
  // Bound on the control by the caller: `<BaseField v-slot="field"><input v-bind="field" class="control" />`.
  const control = computed(() => ({
    id,
    "aria-required": required || undefined,
    "aria-invalid": error ? true : undefined,
    "aria-describedby":
      [helper && `${id}-helper`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
  }));
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-label text-ink">
      {{ label }}<span v-if="required" aria-hidden="true"> *</span>
    </label>
    <slot v-bind="control" />
    <p v-if="helper" :id="`${id}-helper`" class="text-label text-ink-muted">{{ helper }}</p>
    <p v-if="error" :id="`${id}-error`" class="text-label text-error">{{ error }}</p>
  </div>
</template>
