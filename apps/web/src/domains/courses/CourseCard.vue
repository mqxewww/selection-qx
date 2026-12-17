<script setup lang="ts">
  import BaseCard from "~web/components/BaseCard.vue";
  import CourseImage from "~web/domains/courses/CourseImage.vue";
  import { type Course, formatCapacity, formatPeriod } from "~web/domains/courses/course";

  const { course } = defineProps<{ course: Course & { applicationCount: number } }>();
</script>

<template>
  <RouterLink :to="`/courses/${course.id}`" class="group block rounded-md">
    <BaseCard class="h-full group-hover:ring-hairline-strong">
      <CourseImage :course />
      <div class="flex flex-col gap-1 p-4">
        <h2 class="text-card-title text-ink-strong group-hover:underline">{{ course.title }}</h2>
        <p class="text-label text-ink-muted">{{ formatPeriod(course) }}</p>
        <p class="text-label text-ink-muted tabular-nums">
          {{ formatCapacity(course) }} · {{ course.applicationCount }} candidature{{
            course.applicationCount > 1 ? "s" : ""
          }}
        </p>
      </div>
    </BaseCard>
  </RouterLink>
</template>
