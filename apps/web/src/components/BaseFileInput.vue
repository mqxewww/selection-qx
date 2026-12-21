<script setup lang="ts">
  import { ImageUp, X } from "@lucide/vue";
  import { onBeforeUnmount, ref, useTemplateRef, watch } from "vue";
  import BaseButton from "~web/components/BaseButton.vue";

  defineOptions({ inheritAttrs: false });
  const { accept } = defineProps<{ accept: string }>();
  const file = defineModel<File | null>({ default: null });

  const input = useTemplateRef("input");
  const dragging = ref(false);
  const preview = ref<string>();

  watch(
    file,
    (selected) => {
      if (preview.value) URL.revokeObjectURL(preview.value);
      preview.value = selected?.type.startsWith("image/")
        ? URL.createObjectURL(selected)
        : undefined;
      if (!selected && input.value) input.value.value = "";
    },
    { immediate: true },
  );
  onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value));

  function onChange(event: Event) {
    file.value = (event.target as HTMLInputElement).files?.[0] ?? null;
    dragging.value = false;
  }
</script>

<template>
  <!-- The transparent native input covers the zone: it opens the picker on click and accepts drops. -->
  <div
    class="relative flex items-center gap-4 rounded-md border border-dashed border-hairline-control bg-canvas p-4 has-[[aria-invalid=true]]:border-error has-[[aria-invalid=true]:focus-visible]:outline-error has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary"
    :class="{ 'border-primary bg-surface-raised': dragging }"
  >
    <img v-if="preview" :src="preview" alt="" class="aspect-video w-32 rounded-sm object-cover" />
    <ImageUp v-else class="size-6 shrink-0 text-ink-subtle" />
    <p class="min-w-0 flex-1 truncate text-ink-muted">
      <template v-if="file">{{ file.name }}</template>
      <i18n-t v-else keypath="fileInput.drop">
        <template #browse>
          <span class="text-primary underline">{{ $t("fileInput.browse") }}</span>
        </template>
      </i18n-t>
    </p>
    <input
      ref="input"
      v-bind="$attrs"
      type="file"
      :accept
      class="absolute inset-0 cursor-pointer opacity-0"
      @change="onChange"
      @dragenter="dragging = true"
      @dragleave="dragging = false"
    />
    <BaseButton
      v-if="file"
      variant="ghost"
      size="icon"
      :aria-label="$t('fileInput.remove')"
      @click="file = null"
    >
      <X />
    </BaseButton>
  </div>
</template>
