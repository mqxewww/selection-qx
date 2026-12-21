<script setup lang="ts">
  import { GripVertical, Plus, Trash2 } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { reactive, watch } from "vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseField from "~web/components/BaseField.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import { useApi } from "~web/composables/useApi";
  import { useReorder } from "~web/composables/useReorder";
  import type { Criterion } from "~web/domains/criteria/criterion";
  import { client } from "~web/libs/client";

  const open = defineModel<boolean>("open", { required: true });
  /** The criterion to edit; none to create one. */
  const { courseId, criterion } = defineProps<{ courseId: number; criterion?: Criterion | null }>();
  const emit = defineEmits<{ saved: [Criterion] }>();

  const MIN_MARKS = 2;
  const MAX_MARKS = 10;

  // `key` identifies a row for Vue, new marks included; a number input gives "" while empty.
  type MarkRow = { key: number; id?: number; label: string; value: number | "" };
  let nextKey = 0;
  const row = (mark: Omit<MarkRow, "key"> = { label: "", value: "" }) => ({
    ...mark,
    key: nextKey++,
  });

  const { loading, error, run } = useApi();
  const form = reactive({ title: "", marks: [] as MarkRow[] });
  const reorder = useReorder(() => form.marks);

  watch(open, (isOpen) => {
    if (!isOpen) return;
    error.value = null;
    form.title = criterion?.title ?? "";
    form.marks = criterion ? criterion.marks.map((mark) => row(mark)) : [row(), row()];
  });

  async function submit() {
    const body = {
      title: form.title,
      marks: form.marks.map(({ id, label, value }) => ({ id, label, value: Number(value) })),
    };
    const param = { courseId: String(courseId) };
    emit(
      "saved",
      await run(() =>
        parseResponse(
          criterion
            ? client.api.courses[":courseId"].criteria[":criterionId"].$put({
                param: { ...param, criterionId: String(criterion.id) },
                json: body,
              })
            : client.api.courses[":courseId"].criteria.$post({ param, json: body }),
        ),
      ),
    );
    open.value = false;
  }
</script>

<template>
  <BaseModal
    v-model:open="open"
    :title="$t(criterion ? 'criterionForm.edit' : 'criterionForm.create')"
    :error
    wide
  >
    <form id="criterion-form" class="flex flex-col gap-6" @submit.prevent="submit">
      <BaseField v-slot="field" :label="$t('common.title')" required>
        <input
          v-bind="field"
          v-model="form.title"
          class="control"
          maxlength="200"
          required
          data-autofocus
        />
      </BaseField>

      <fieldset class="flex flex-col gap-3">
        <legend class="mb-1.5 text-label text-ink">{{ $t("criterionForm.marks") }}</legend>
        <ol class="flex flex-col gap-2">
          <li
            v-for="(mark, index) in form.marks"
            :key="mark.key"
            class="flex items-center gap-2 rounded-sm"
            :class="{
              'relative z-10 bg-surface-raised shadow-lg ring-1 ring-hairline':
                reorder.dragged.value === index,
            }"
            :style="reorder.rowStyle(index)"
          >
            <button
              type="button"
              class="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-ink-subtle hover:text-ink active:cursor-grabbing"
              :aria-label="$t('criterionForm.moveMark', { n: index + 1 })"
              @pointerdown="reorder.onPointerDown($event, index)"
              @keydown="reorder.onKeyDown($event, index)"
            >
              <GripVertical class="size-4" />
            </button>
            <input
              v-model="mark.label"
              class="control"
              :aria-label="$t('criterionForm.markLabel', { n: index + 1 })"
              :placeholder="$t('criterionForm.labelPlaceholder')"
              maxlength="100"
              required
            />
            <input
              v-model="mark.value"
              type="number"
              class="w-24 shrink-0 text-right tabular-nums control [&::-webkit-inner-spin-button]:ml-2"
              :aria-label="$t('criterionForm.markValue', { n: index + 1 })"
              :placeholder="$t('criterionForm.valuePlaceholder')"
              min="-9"
              max="9"
              step="1"
              required
            />
            <BaseButton
              variant="ghost"
              size="icon"
              :aria-label="$t('criterionForm.deleteMark', { n: index + 1 })"
              :disabled="form.marks.length <= MIN_MARKS"
              @click="form.marks.splice(index, 1)"
            >
              <Trash2 />
            </BaseButton>
          </li>
        </ol>
        <BaseButton
          size="sm"
          class="self-start"
          :disabled="form.marks.length >= MAX_MARKS"
          @click="form.marks.push(row())"
        >
          <Plus />{{ $t("criterionForm.addMark") }}
        </BaseButton>
        <p v-if="criterion" class="text-label text-ink-muted">
          {{ $t("criterionForm.deleteWarning") }}
        </p>
      </fieldset>
    </form>
    <template #actions>
      <BaseButton @click="open = false">{{ $t("common.cancel") }}</BaseButton>
      <BaseButton type="submit" form="criterion-form" variant="primary" :loading>
        {{ $t(criterion ? "common.save" : "criterionForm.submitCreate") }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
