import type { InferResponseType } from "hono/client";
import { ref } from "vue";
import type { client } from "~web/libs/client";

export type SessionUser = InferResponseType<typeof client.api.auth.me.$get, 200>;
export type Role = SessionUser["role"];

/** Signed-in user, null when signed out. App.vue goes back to the sign-in page when it becomes null. */
export const user = ref<SessionUser | null>(null);

export const roleLabels: Record<Role, string> = {
  admin: "Administrateur",
  secretariat: "Secrétariat",
  evaluator: "Évaluateur",
};
