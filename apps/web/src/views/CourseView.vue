<script setup lang="ts">
  import { Archive, ArrowLeft } from "@lucide/vue";
  import { parseResponse } from "hono/client";
  import { computed, onMounted, ref, watchEffect } from "vue";
  import { useRoute } from "vue-router";
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseCallout from "~web/components/BaseCallout.vue";
  import BaseSkeleton from "~web/components/BaseSkeleton.vue";
  import { useApi } from "~web/composables/useApi";
  import { type Course, canManageCourses } from "~web/domains/courses/course";
  import { client } from "~web/libs/client";
  import { pageTitle } from "~web/router";

  const route = useRoute();
  const id = String(route.params.id);
  const { error, run } = useApi();
  const course = ref<Course>();

  onMounted(async () => {
    course.value = await run(() =>
      parseResponse(client.api.courses[":id"].$get({ param: { id } })),
    );
  });
  // Every page of the course, tabs and grids included, is titled after it.
  watchEffect(() => {
    if (course.value) document.title = pageTitle(course.value.title);
  });

  const tabs = [
    { to: `/courses/${id}`, label: "course.overview" },
    { to: `/courses/${id}/criteria`, label: "course.criteria" },
    { to: `/courses/${id}/applications`, label: "course.applications" },
  ];

  // From a grid, back goes to the applications list.
  const back = computed(() =>
    route.path.startsWith(`/courses/${id}/applications/`)
      ? { to: `/courses/${id}/applications`, label: "course.applications" }
      : { to: "/courses", label: "pages.courses" },
  );
</script>

<template>
  <div class="flex flex-col gap-8">
    <RouterLink
      :to="back.to"
      class="inline-flex items-center gap-1 self-start text-ink-muted hover:text-ink"
    >
      <ArrowLeft class="size-4" />{{ $t(back.label) }}
    </RouterLink>

    <BaseCallout v-if="error" tone="error" role="alert">{{ error }}</BaseCallout>
    <BaseSkeleton v-else-if="!course" class="h-96 w-full rounded-md" />
    <template v-else>
      <div class="flex flex-col gap-4">
        <div class="flex items-start justify-between gap-4">
          <h1 class="font-display text-page-title text-ink-strong">{{ course.title }}</h1>
          <BaseBadge v-if="course.archivedAt">{{ $t("common.archived") }}</BaseBadge>
        </div>
        <nav
          :aria-label="$t('course.sections')"
          class="flex gap-1 self-start rounded-md bg-surface p-1 ring-1 ring-hairline"
        >
          <RouterLink
            v-for="tab in tabs"
            :key="tab.to"
            v-slot="{ href, navigate, isActive, isExactActive }"
            :to="tab.to"
            custom
          >
            <a
              :href
              :aria-current="
                (tab.to === `/courses/${id}` ? isExactActive : isActive) ? 'page' : undefined
              "
              class="inline-flex h-8 items-center rounded-sm px-3 font-medium text-ink-muted hover:text-ink aria-[current=page]:bg-surface-raised aria-[current=page]:text-ink-strong aria-[current=page]:ring-1 aria-[current=page]:ring-hairline"
              @click="navigate"
            >
              {{ $t(tab.label) }}
            </a>
          </RouterLink>
        </nav>
        <BaseCallout v-if="course.archivedAt" :icon="Archive">
          {{ $t("course.readOnly") }}
          <template v-if="canManageCourses">{{ $t("course.unarchiveToEdit") }}</template>
        </BaseCallout>
      </div>

      <RouterView v-slot="{ Component }">
        <component :is="Component" v-model:course="course" />
      </RouterView>
    </template>
  </div>
</template>
