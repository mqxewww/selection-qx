<script setup lang="ts">
  import type { Course } from "~web/domains/courses/course";

  const { course } = defineProps<{ course: Course }>();
</script>

<template>
  <!-- The file name in the URL lets the browser cache the image until it is replaced. -->
  <img
    v-if="course.image"
    :src="`/api/courses/${course.id}/image?v=${course.image}`"
    alt=""
    class="aspect-video w-full object-cover"
  />
  <div v-else class="aspect-video w-full bg-surface-raised" />
</template>
