import { z } from "zod";
import type { Role } from "~server/db/schema";

export const trashKinds = ["course", "criterion", "application"] as const;
export type TrashKind = (typeof trashKinds)[number];

/** The kinds a role can delete, so sees and restores in the trash. */
export const kindsByRole = {
  admin: ["course", "criterion", "application"],
  secretariat: ["course", "criterion"],
  evaluator: ["application"],
} satisfies Record<Role, TrashKind[]>;

export const trashItemParam = z.object({
  kind: z.enum(trashKinds),
  id: z.coerce.number().int().positive(),
});
