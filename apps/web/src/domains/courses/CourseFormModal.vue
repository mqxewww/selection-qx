<script setup lang="ts">
  import { parseResponse } from "hono/client";
  import { computed, reactive, watch } from "vue";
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
    form.image && form.image.size > MAX_IMAGE_BYTES ? "L'image ne doit pas dépasser 5 Mo." : null,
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
    :title="course ? 'Modifier la formation' : 'Créer une formation'"
    :error
    wide
  >
    <form id="course-form" class="flex flex-col gap-6" @submit.prevent="submit">
      <BaseField v-slot="field" label="Titre" required>
        <input
          v-bind="field"
          v-model="form.title"
          class="control"
          maxlength="200"
          required
          data-autofocus
        />
      </BaseField>
      <BaseField v-slot="field" label="Description" required>
        <textarea
          v-bind="field"
          v-model="form.description"
          class="control"
          rows="4"
          maxlength="5000"
          required
        />
      </BaseField>
      <BaseField v-slot="field" label="Capacité" helper="Nombre de places." required>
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
        <BaseField v-slot="field" label="Début de la formation" required>
          <input v-bind="field" v-model="form.periodStart" type="date" class="control" required />
        </BaseField>
        <BaseField v-slot="field" label="Fin de la formation" required>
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
        label="Image de fond"
        :helper="
          course?.image
            ? 'JPEG, PNG ou WebP, 5 Mo maximum. Sans nouveau fichier, l\'image actuelle est conservée.'
            : 'JPEG, PNG ou WebP, 5 Mo maximum. Facultative.'
        "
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
      <BaseButton @click="open = false">Annuler</BaseButton>
      <BaseButton type="submit" form="course-form" variant="primary" :loading>
        {{ course ? "Enregistrer" : "Créer la formation" }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
