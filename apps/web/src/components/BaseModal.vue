<script setup lang="ts">
  import { X } from "@lucide/vue";
  import { useId, useTemplateRef, watchEffect } from "vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";

  const open = defineModel<boolean>("open", { required: true });
  const {
    title,
    error,
    wide = false,
  } = defineProps<{
    title: string;
    /** Server message of the failed request; the modal stays open and shows it. */
    error?: string | null;
    /** 640px instead of 480px, for forms. */
    wide?: boolean;
  }>();

  const titleId = useId();
  const dialog = useTemplateRef("dialog");

  // The native modal dialog traps focus, closes on Escape and gives focus back on close. It focuses its
  // first control (the close button) when it opens: a form marks its first field `data-autofocus` instead.
  watchEffect(
    () => {
      if (!dialog.value) return;
      if (open.value && !dialog.value.open) {
        dialog.value.showModal();
        dialog.value.querySelector<HTMLElement>("[data-autofocus]")?.focus();
      }
      if (!open.value && dialog.value.open) dialog.value.close();
    },
    { flush: "post" },
  );

  // Close on a backdrop click only, not when a text selection started inside ends outside.
  let pressedOnBackdrop = false;
  function onPointerDown(event: PointerEvent) {
    pressedOnBackdrop = event.target === dialog.value;
  }
  function onClick(event: MouseEvent) {
    if (pressedOnBackdrop && event.target === dialog.value) open.value = false;
  }
</script>

<template>
  <!-- biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard equivalent of a backdrop click is Escape, native to <dialog>. -->
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-lg bg-surface p-0 text-ink shadow-lg ring-1 ring-hairline backdrop:bg-canvas/70 backdrop:backdrop-blur-xs"
    :class="wide ? 'max-w-160' : 'max-w-120'"
    @close="open = false"
    @pointerdown="onPointerDown"
    @click="onClick"
  >
    <div class="flex flex-col gap-6 p-6">
      <header class="flex items-start justify-between gap-4">
        <h2 :id="titleId" class="font-display text-section-title text-ink-strong">{{ title }}</h2>
        <BaseButton
          variant="ghost"
          size="icon"
          :aria-label="$t('common.close')"
          @click="open = false"
        >
          <X />
        </BaseButton>
      </header>
      <slot />
      <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
      <footer v-if="$slots.actions" class="flex justify-end gap-2">
        <slot name="actions" />
      </footer>
    </div>
  </dialog>
</template>
