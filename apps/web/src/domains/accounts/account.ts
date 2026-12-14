import type { InferResponseType } from "hono/client";
import type { client } from "~web/libs/client";

export type Account = InferResponseType<typeof client.api.users.$get, 200>[number];
/** Response of a creation or a reset: the one-time code is only shown then. */
export type IssuedCode = { user: Account; code: string };
