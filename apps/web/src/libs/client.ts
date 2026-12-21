import type { AppType } from "@selection-qx/server";
import { hc } from "hono/client";
import { user } from "~web/domains/auth/session";
import { locale } from "~web/libs/i18n";

export const client = hc<AppType>("/", {
  headers: () => ({ "Accept-Language": locale.value }),
  async fetch(input: RequestInfo | URL, init?: RequestInit) {
    const res = await fetch(input, init);
    // The session expired or was revoked.
    if (res.status === 401) user.value = null;
    return res;
  },
});
