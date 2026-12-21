<script setup lang="ts">
  import { CircleAlert, CircleCheck, X } from "@lucide/vue";
  import { useToast } from "~web/composables/useToast";

  const { toasts, pause, resume, dismiss } = useToast();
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
      <CircleAlert v-else class="mt-0.5 size-4 shrink-0 text-error-on-inverse" />
      <p class="flex-1">{{ toast.message }}</p>
      <button
        v-if="toast.tone === 'error'"
        type="button"
        :aria-label="$t('common.close')"
        class="-my-1 -mr-2 flex size-7 shrink-0 items-center justify-center rounded-sm text-on-inverse/70 hover:text-on-inverse focus-visible:outline-on-inverse"
        @click="dismiss(toast.id)"
      >
        <X class="size-4" />
      </button>
    </div>
  </div>
</template>
