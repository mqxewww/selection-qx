<script setup lang="ts">
  import BaseBadge from "~web/components/BaseBadge.vue";
  import BaseCard from "~web/components/BaseCard.vue";
  import CourseImage from "~web/domains/courses/CourseImage.vue";
  import { type Course, formatCapacity, formatPeriod } from "~web/domains/courses/course";
  import { formatNumber } from "~web/libs/i18n";

  const { course } = defineProps<{ course: Course & { applicationCount: number } }>();
</script>

<template>
  <RouterLink :to="`/courses/${course.id}`" class="group block rounded-md">
    <BaseCard class="h-full group-hover:ring-hairline-strong">
      <CourseImage :course />
      <div class="flex flex-col gap-1 p-4">
        <div class="flex items-start justify-between gap-2">
          <h2 class="text-card-title text-ink-strong group-hover:underline">{{ course.title }}</h2>
          <BaseBadge v-if="course.archivedAt">{{ $t("common.archived") }}</BaseBadge>
        </div>
        <p class="text-label text-ink-muted">{{ formatPeriod(course) }}</p>
        <p class="text-label text-ink-muted tabular-nums">
          {{ formatCapacity(course) }} ·
          {{
            $t(
              "course.applicationCount",
              { n: formatNumber(course.applicationCount) },
              course.applicationCount,
            )
          }}
        </p>
      </div>
    </BaseCard>
  </RouterLink>
</template>
