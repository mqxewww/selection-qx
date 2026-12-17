import type { InferResponseType } from "hono/client";
import type { client } from "~web/libs/client";

export type TrashItem = InferResponseType<typeof client.api.trash.$get, 200>[number];

/** As on the server, which purges an item this many days after its deletion. */
export const TRASH_DAYS = 30;

export const kinds = {
  course: { label: "Formation", restored: "Formation restaurée." },
  criterion: { label: "Critère", restored: "Critère restauré." },
  application: { label: "Candidature", restored: "Candidature restaurée." },
} satisfies Record<TrashItem["kind"], { label: string; restored: string }>;

export const purgeDate = (item: TrashItem) =>
  new Date(
    new Date(item.deletedAt).getTime() + TRASH_DAYS * 24 * 60 * 60 * 1000,
  ).toLocaleDateString("fr-FR");
