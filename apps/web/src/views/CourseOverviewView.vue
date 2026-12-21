<script setup lang="ts">
  import { Archive, ArchiveRestore, Pencil, Trash2 } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { ref } from "vue";
  import { useI18n } from "vue-i18n";
  import { useRouter } from "vue-router";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import CourseFormModal from "~web/domains/courses/CourseFormModal.vue";
  import CourseImage from "~web/domains/courses/CourseImage.vue";
  import {
    type Course,
    canManageCourses,
    formatCapacity,
    formatPeriod,
  } from "~web/domains/courses/course";
  import { TRASH_DAYS } from "~web/domains/trash/trash";
  import { client } from "~web/libs/client";

  const course = defineModel<Course>("course", { required: true });
  const router = useRouter();
  const toast = useToast();
  const { t } = useI18n();
  const id = String(course.value.id);

  const formOpen = ref(false);
  function onSaved(saved: Course) {
    course.value = saved;
    toast.success(t("course.saved"));
  }

  const { loading: archiving, error: archiveError, run: runArchive } = useApi();
  async function toggleArchive() {
    const archive = !course.value.archivedAt;
    const route = client.api.courses[":id"].archive;
    try {
      course.value = await runArchive(() =>
        parseResponse(archive ? route.$post({ param: { id } }) : route.$delete({ param: { id } })),
      );
      toast.success(t(archive ? "course.archivedToast" : "course.unarchived"));
    } catch {
      if (archiveError.value) toast.error(archiveError.value);
    }
  }

  const deleteOpen = ref(false);
  const { loading: deleting, error: deleteError, run: runDelete } = useApi();
  function confirmDelete() {
    deleteError.value = null;
    deleteOpen.value = true;
  }
  async function remove() {
    await runDelete(() => parseResponse(client.api.courses[":id"].$delete({ param: { id } })));
    deleteOpen.value = false;
    toast.success(t("course.deleted"));
    router.push("/courses");
  }
</script>

<template>
  <div class="grid items-start gap-8 lg:grid-cols-[1fr_320px]">
    <div class="flex flex-col gap-6">
      <BaseCard><CourseImage :course /></BaseCard>
      <p class="text-prose whitespace-pre-line">{{ course.description }}</p>
    </div>

    <BaseCard>
      <dl class="flex flex-col gap-4 p-4">
        <div class="flex flex-col gap-1">
          <dt class="text-label text-ink-muted">{{ $t("course.periodLabel") }}</dt>
          <dd>{{ formatPeriod(course) }}</dd>
        </div>
        <div class="flex flex-col gap-1">
          <dt class="text-label text-ink-muted">{{ $t("course.capacity") }}</dt>
          <dd class="tabular-nums">{{ formatCapacity(course) }}</dd>
        </div>
      </dl>
      <div v-if="canManageCourses" class="flex flex-wrap gap-2 border-t border-hairline p-4">
        <BaseButton v-if="!course.archivedAt" @click="formOpen = true">
          <Pencil />{{ $t("common.edit") }}
        </BaseButton>
        <BaseButton :loading="archiving" @click="toggleArchive">
          <template v-if="course.archivedAt"
            ><ArchiveRestore />{{ $t("course.unarchive") }}</template
          >
          <template v-else><Archive />{{ $t("course.archive") }}</template>
        </BaseButton>
        <BaseButton @click="confirmDelete"><Trash2 />{{ $t("common.delete") }}</BaseButton>
      </div>
    </BaseCard>
  </div>

  <CourseFormModal v-model:open="formOpen" :course @saved="onSaved" />
  <BaseModal v-model:open="deleteOpen" :title="$t('course.deleteTitle')" :error="deleteError">
    <p>{{ $t("course.deleteText", { title: course.title, days: TRASH_DAYS }) }}</p>
    <template #actions>
      <BaseButton @click="deleteOpen = false">{{ $t("common.cancel") }}</BaseButton>
      <BaseButton variant="danger" :loading="deleting" @click="remove">
        {{ $t("common.delete") }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
