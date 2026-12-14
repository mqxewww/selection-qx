import type { AppType } from "@selection-qx/server";
import { hc } from "hono/client";
import { user } from "~web/domains/auth/session";

export const client = hc<AppType>("/", {
  async fetch(input: RequestInfo | URL, init?: RequestInit) {
    const res = await fetch(input, init);
    // The session expired or was revoked.
    if (res.status === 401) user.value = null;
    return res;
  },
});
