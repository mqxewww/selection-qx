import type { AppType } from "@selection-qx/server";
import { hc } from "hono/client";

export const client = hc<AppType>("/");
