<script setup lang="ts">
  import { Archive, ChevronLeft, ChevronRight, GraduationCap, Plus } from "@lucide/vue";
  import { type InferResponseType, parseResponse } from "hono/client";
  import { computed, ref, watch } from "vue";
  import { useRoute, useRouter } from "vue-router";
  import BaseButton from "~web/components/BaseButton.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseEmptyState from "~web/components/BaseEmptyState.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import { useApi } from "~web/composables/useApi";
  import { useToast } from "~web/composables/useToast";
  import CourseCard from "~web/domains/courses/CourseCard.vue";
  import CourseFormModal from "~web/domains/courses/CourseFormModal.vue";
  import { type Course, canManageCourses } from "~web/domains/courses/course";
  import { client } from "~web/libs/client";

  const route = useRoute();
  const router = useRouter();
  const toast = useToast();
  const { loading, error, run } = useApi();

  // In the URL, so going back from a course returns to the same tab and page.
  const page = computed(() => Number(route.query.page) || 1);
  const archived = computed(() => route.query.archived === "true");
  const list = ref<InferResponseType<typeof client.api.courses.$get, 200>>();

  async function load() {
    list.value = await run(() =>
      parseResponse(
        client.api.courses.$get({
          query: { page: String(page.value), archived: String(archived.value) },
        }),
      ),
    );
  }
  watch([page, archived], load, { immediate: true });

  const goTo = (target: number) =>
    router.push({ query: { ...route.query, page: target > 1 ? target : undefined } });

  const tabs = [
    { label: "En cours", archived: false, to: "/courses" },
    { label: "Archives", archived: true, to: "/courses?archived=true" },
  ];

  const formOpen = ref(false);
  function onCreated(course: Course) {
    toast.success("Formation créée.");
    router.push(`/courses/${course.id}`);
  }
</script>

<template>
  <div class="flex flex-col gap-8">
    <div class="flex items-center justify-between gap-4">
      <h1 class="font-display text-page-title text-ink-strong">Formations</h1>
      <BaseButton v-if="canManageCourses" variant="primary" @click="formOpen = true">
        <Plus />Créer une formation
      </BaseButton>
    </div>

    <nav
      aria-label="Formations en cours ou archivées"
      class="flex gap-1 self-start rounded-md bg-surface p-1 ring-1 ring-hairline"
    >
      <RouterLink v-for="tab in tabs" :key="tab.to" v-slot="{ href, navigate }" :to="tab.to" custom>
        <a
          :href
          :aria-current="tab.archived === archived ? 'page' : undefined"
          class="inline-flex h-8 items-center rounded-sm px-3 font-medium text-ink-muted hover:text-ink aria-[current=page]:bg-surface-raised aria-[current=page]:text-ink-strong aria-[current=page]:ring-1 aria-[current=page]:ring-hairline"
          @click="navigate"
        >
          {{ tab.label }}
        </a>
      </RouterLink>
    </nav>

    <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
    <div v-else-if="loading && !list" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <BaseSkeleton v-for="n in 3" :key="n" class="h-72 rounded-md" />
    </div>
    <BaseEmptyState
      v-else-if="list && !list.items.length && archived"
      :icon="Archive"
      title="Aucune formation archivée"
      description="Une formation est archivée le lendemain de sa date de fin, ou à la main depuis sa page."
    />
    <BaseEmptyState
      v-else-if="list && !list.items.length"
      :icon="GraduationCap"
      title="Aucune formation en cours"
      :description="
        canManageCourses
          ? 'Créez une formation pour commencer à évaluer des candidatures.'
          : 'Les formations créées par le secrétariat apparaîtront ici.'
      "
    />
    <template v-else-if="list">
      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <CourseCard v-for="course in list.items" :key="course.id" :course />
      </div>
      <nav
        v-if="list.pageCount > 1"
        aria-label="Pagination"
        class="flex items-center justify-center gap-4"
      >
        <BaseButton
          variant="outline"
          size="icon"
          aria-label="Page précédente"
          :disabled="page <= 1"
          @click="goTo(page - 1)"
        >
          <ChevronLeft />
        </BaseButton>
        <span class="text-ink-muted">Page {{ page }} sur {{ list.pageCount }}</span>
        <BaseButton
          variant="outline"
          size="icon"
          aria-label="Page suivante"
          :disabled="page >= list.pageCount"
          @click="goTo(page + 1)"
        >
          <ChevronRight />
        </BaseButton>
      </nav>
    </template>

    <CourseFormModal v-model:open="formOpen" @saved="onCreated" />
  </div>
</template>
