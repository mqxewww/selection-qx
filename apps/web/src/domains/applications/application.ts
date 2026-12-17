import type { InferResponseType } from "hono/client";
import { computed } from "vue";
import { user } from "~web/domains/auth/session";
import type { Criterion } from "~web/domains/criteria/criterion";
import type { client } from "~web/libs/client";

type Applications = (typeof client.api.courses)[":courseId"]["applications"];

export type ApplicationSummary = InferResponseType<Applications["$get"], 200>[number];
export type Application = InferResponseType<Applications[":applicationId"]["$get"], 200>;

export const canEditGrids = computed(
  () => user.value?.role === "admin" || user.value?.role === "evaluator",
);

export const outcomes = {
  accepted: { label: "Acceptée", tone: "success" },
  waiting: { label: "Liste d'attente", tone: "warning" },
} as const;

/** Well under the server's 2 minutes, so a late renewal does not lose the lock. */
export const LOCK_RENEW_MS = 30 * 1000;

/** Same rule as the server: no score while a criterion has no selected mark. */
export function grade(criteria: Criterion[], selected: Record<number, number | undefined>) {
  const marks = criteria.map(({ id, marks }) => marks.find((mark) => mark.id === selected[id]));
  const missing = marks.filter((mark) => !mark).length;
  return {
    score: missing ? null : marks.reduce((sum, mark) => sum + (mark?.value ?? 0), 0),
    missing,
  };
}

export const formatDateTime = (date: string) =>
  new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
