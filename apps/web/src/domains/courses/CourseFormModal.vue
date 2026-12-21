<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { computed, reactive, watch } from "vue";
  import { useI18n } from "vue-i18n";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseField from "~web/components/BaseField.vue";
  import BaseFileInput from "~web/components/BaseFileInput.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import { useApi } from "~web/composables/useApi";
  import type { Course } from "~web/domains/courses/course";
  import { client } from "~web/libs/client";

  const open = defineModel<boolean>("open", { required: true });
  /** The course to edit; none to create one. */
  const { course } = defineProps<{ course?: Course | null }>();
  const emit = defineEmits<{ saved: [Course] }>();

  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

  const { t } = useI18n();
  const { loading, error, run } = useApi();
  const form = reactive({
    title: "",
    description: "",
    // A number input gives a number, or "" while empty.
    capacity: "" as number | "",
    periodStart: "",
    periodEnd: "",
    image: null as File | null,
  });
  // Checked before sending: past the proxy's body limit, the server's message would not come back.
  const imageError = computed(() =>
    form.image && form.image.size > MAX_IMAGE_BYTES ? t("courseForm.imageTooLarge") : null,
  );

  watch(open, (isOpen) => {
    if (!isOpen) return;
    error.value = null;
    const {
      title = "",
      description = "",
      capacity = "",
      periodStart = "",
      periodEnd = "",
    } = course ?? {};
    Object.assign(form, { title, description, capacity, periodStart, periodEnd, image: null });
  });

  async function submit() {
    if (imageError.value) return;
    const { capacity, image, ...fields } = form;
    // No file keeps the current image.
    const body = { ...fields, capacity: String(capacity), ...(image ? { image } : {}) };
    emit(
      "saved",
      await run(() =>
        parseResponse(
          course
            ? client.api.courses[":id"].$put({ param: { id: String(course.id) }, form: body })
            : client.api.courses.$post({ form: body }),
        ),
      ),
    );
    open.value = false;
  }
</script>

<template>
  <BaseModal
    v-model:open="open"
    :title="$t(course ? 'courseForm.edit' : 'courseForm.create')"
    :error
    wide
  >
    <form id="course-form" class="flex flex-col gap-6" @submit.prevent="submit">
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
      <BaseField v-slot="field" :label="$t('courseForm.description')" required>
        <textarea
          v-bind="field"
          v-model="form.description"
          class="control"
          rows="4"
          maxlength="5000"
          required
        />
      </BaseField>
      <BaseField
        v-slot="field"
        :label="$t('courseForm.capacity')"
        :helper="$t('courseForm.capacityHelper')"
        required
      >
        <input
          v-bind="field"
          v-model="form.capacity"
          type="number"
          class="tabular-nums control"
          min="1"
          max="10000"
          step="1"
          required
        />
      </BaseField>
      <div class="grid gap-6 sm:grid-cols-2">
        <BaseField v-slot="field" :label="$t('courseForm.start')" required>
          <input v-bind="field" v-model="form.periodStart" type="date" class="control" required />
        </BaseField>
        <BaseField v-slot="field" :label="$t('courseForm.end')" required>
          <input
            v-bind="field"
            v-model="form.periodEnd"
            type="date"
            class="control"
            :min="form.periodStart"
            required
          />
        </BaseField>
      </div>
      <BaseField
        v-slot="field"
        :label="$t('courseForm.image')"
        :helper="$t(course?.image ? 'courseForm.imageHelperKept' : 'courseForm.imageHelper')"
        :error="imageError"
      >
        <BaseFileInput
          v-bind="field"
          v-model="form.image"
          accept="image/jpeg,image/png,image/webp"
        />
      </BaseField>
    </form>
    <template #actions>
      <BaseButton @click="open = false">{{ $t("common.cancel") }}</BaseButton>
      <BaseButton type="submit" form="course-form" variant="primary" :loading>
        {{ $t(course ? "common.save" : "courseForm.submitCreate") }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
