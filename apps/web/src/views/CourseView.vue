<script setup lang="ts">
  import { ArrowLeft, Pencil, Trash2 } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { onMounted, ref } from "vue";
  import { useRoute, useRouter } from "vue-router";
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import BaseModal from "~web/components/BaseModal.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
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
  import { client } from "~web/libs/client";

  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const id = String(route.params.id);
  const { error, run } = useApi();
  const course = ref<Course>();

  onMounted(async () => {
    course.value = await run(() =>
      parseResponse(client.api.courses[":id"].$get({ param: { id } })),
    );
  });

  const formOpen = ref(false);
  function onSaved(saved: Course) {
    course.value = saved;
    toast.success("Formation modifiée.");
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
    toast.success("Formation placée dans la corbeille.");
    router.push("/courses");
  }
</script>

<template>
  <div class="flex flex-col gap-8">
    <RouterLink
      to="/courses"
      class="inline-flex items-center gap-1 self-start text-ink-muted hover:text-ink"
    >
      <ArrowLeft class="size-4" />Formations
    </RouterLink>

    <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
    <BaseSkeleton v-else-if="!course" class="h-96 w-full rounded-md" />
    <template v-else>
      <div class="flex items-start justify-between gap-4">
        <h1 class="font-display text-page-title text-ink-strong">{{ course.title }}</h1>
        <BaseBadge v-if="course.archivedAt">Archivée</BaseBadge>
      </div>

      <div class="grid items-start gap-8 lg:grid-cols-[1fr_320px]">
        <div class="flex flex-col gap-6">
          <BaseCard><CourseImage :course /></BaseCard>
          <p class="text-prose whitespace-pre-line">{{ course.description }}</p>
        </div>

        <BaseCard>
          <dl class="flex flex-col gap-4 p-4">
            <div class="flex flex-col gap-1">
              <dt class="text-label text-ink-muted">Période</dt>
              <dd>{{ formatPeriod(course) }}</dd>
            </div>
            <div class="flex flex-col gap-1">
              <dt class="text-label text-ink-muted">Capacité</dt>
              <dd class="tabular-nums">{{ formatCapacity(course) }}</dd>
            </div>
          </dl>
          <div v-if="canManageCourses" class="flex gap-2 border-t border-hairline p-4">
            <BaseButton v-if="!course.archivedAt" @click="formOpen = true">
              <Pencil />Modifier
            </BaseButton>
            <BaseButton @click="confirmDelete"><Trash2 />Supprimer</BaseButton>
          </div>
        </BaseCard>
      </div>

      <CourseFormModal v-model:open="formOpen" :course @saved="onSaved" />
      <BaseModal v-model:open="deleteOpen" title="Supprimer la formation" :error="deleteError">
        <p>
          « {{ course.title }} » sera placée dans la corbeille avec ses critères et ses
          candidatures. Elle pourra être restaurée pendant 30 jours.
        </p>
        <template #actions>
          <BaseButton @click="deleteOpen = false">Annuler</BaseButton>
          <BaseButton variant="danger" :loading="deleting" @click="remove">Supprimer</BaseButton>
        </template>
      </BaseModal>
    </template>
  </div>
</template>
