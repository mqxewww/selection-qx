import type { InferResponseType } from "hono/client";
import type { client } from "~web/libs/client";

export type Criterion = InferResponseType<
  (typeof client.api.courses)[":courseId"]["criteria"]["$get"],
  200
>[number];

/** Sum of the highest mark of each criterion. */
export const maxScore = (criteria: Criterion[]) =>
  criteria.reduce((sum, { marks }) => sum + Math.max(...marks.map((mark) => mark.value)), 0);
