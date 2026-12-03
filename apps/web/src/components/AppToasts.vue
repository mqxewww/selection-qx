<script setup lang="ts">
  import { CircleAlert, CircleCheck } from "@lucide/vue";
  import { useToast } from "~web/composables/useToast";

  const { toasts, pause, resume } = useToast();
</script>

<template>
  <!-- Always rendered: screen readers only announce changes to a live region already in the page.
       Not atomic, so a new toast is read alone. -->
  <div
    role="status"
    aria-atomic="false"
    class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100%-2rem)] flex-col gap-2"
    @mouseenter="pause"
    @mouseleave="resume"
  >
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="pointer-events-auto flex items-start gap-3 rounded-md bg-surface-inverse px-4 py-3 text-on-inverse shadow-lg"
    >
      <CircleCheck v-if="toast.tone === 'success'" class="mt-0.5 size-4 shrink-0" />
      <CircleAlert v-else class="mt-0.5 size-4 shrink-0" />
      <p>{{ toast.message }}</p>
    </div>
  </div>
</template>
