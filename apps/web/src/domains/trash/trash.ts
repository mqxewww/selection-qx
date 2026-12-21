import type { InferResponseType } from "hono/client";
import type { client } from "~web/libs/client";
import { formatDate } from "~web/libs/i18n";

export type TrashItem = InferResponseType<typeof client.api.trash.$get, 200>[number];

/** As on the server, which purges an item this many days after its deletion. */
export const TRASH_DAYS = 30;

export const purgeDate = (item: TrashItem) =>
  formatDate(new Date(new Date(item.deletedAt).getTime() + TRASH_DAYS * 24 * 60 * 60 * 1000));
