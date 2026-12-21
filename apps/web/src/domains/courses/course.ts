import type { InferResponseType } from "hono/client";
import { computed } from "vue";
import { user } from "~web/domains/auth/session";
import type { client } from "~web/libs/client";
import { formatDate, formatNumber, t } from "~web/libs/i18n";

export type Course = InferResponseType<(typeof client.api.courses)[":id"]["$get"], 200>;

export const canManageCourses = computed(
  () => user.value?.role === "admin" || user.value?.role === "secretariat",
);

// A calendar date (`2026-09-01`) read at local midnight, so the time zone cannot shift its day.
const calendarDate = (date: string) => formatDate(`${date}T00:00`);

export const formatPeriod = (course: Course) =>
  t("course.period", {
    start: calendarDate(course.periodStart),
    end: calendarDate(course.periodEnd),
  });

export const formatCapacity = (course: Course) =>
  t("course.capacityCount", { n: formatNumber(course.capacity) }, course.capacity);
