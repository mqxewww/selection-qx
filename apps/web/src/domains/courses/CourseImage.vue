<script setup lang="ts">
  import { GraduationCap } from "@lucide/vue";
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
  <div v-else class="flex aspect-video w-full items-center justify-center bg-primary/10">
    <GraduationCap class="size-10 text-primary" />
  </div>
</template>
