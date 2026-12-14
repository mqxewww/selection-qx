import type { InferResponseType } from "hono/client";
import { computed } from "vue";
import { user } from "~web/domains/auth/session";
import type { client } from "~web/libs/client";

export type Course = InferResponseType<(typeof client.api.courses)[":id"]["$get"], 200>;

export const canManageCourses = computed(
  () => user.value?.role === "admin" || user.value?.role === "secretariat",
);

/** `2026-09-01` → `01/09/2026`, without going through a Date and its time zone. */
const frenchDate = (date: string) => date.split("-").reverse().join("/");

export const formatPeriod = (course: Course) =>
  `Du ${frenchDate(course.periodStart)} au ${frenchDate(course.periodEnd)}`;

export const formatCapacity = (course: Course) =>
  `${course.capacity} place${course.capacity > 1 ? "s" : ""}`;
