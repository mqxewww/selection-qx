import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { logger as requestLogger } from "hono/logger";
import type { Db } from "~server/db";
import { logger } from "~server/logger";
import { authRoute, signInRoute } from "~server/modules/auth/auth.route";
import { requireSession } from "~server/modules/auth/session";
import { usersRoute } from "~server/modules/users/users.route";
import type { PublicUser } from "~server/modules/users/users.service";

/** `user` and `sessionId` are set by `requireSession`, so only on the routes mounted after it. */
export type AppEnv = { Variables: { db: Db; user: PublicUser; sessionId: string } };

/** Body of every error response. */
export type ApiError = { error: { message: string } };

export function createApp(db: Db) {
  return (
    new Hono<AppEnv>()
      .basePath("/api")
      .use(requestLogger((message, ...rest) => logger.info([message, ...rest].join(" "))))
      .use(async (c, next) => {
        c.set("db", db);
        await next();
      })
      .notFound((c) => c.json<ApiError>({ error: { message: "Ressource introuvable." } }, 404))
      .onError((err, c) => {
        if (err instanceof HTTPException) {
          return c.json<ApiError>({ error: { message: err.message } }, err.status);
        }
        logger.error(err);
        return c.json<ApiError>({ error: { message: "Erreur interne du serveur." } }, 500);
      })
      .get("/health", (c) => {
        c.var.db.run(sql`SELECT 1`);
        return c.json({ status: "ok" as const });
      })
      .route("/auth", signInRoute)
      // Hono runs handlers in registration order: every route below requires a session.
      .use(requireSession)
      .route("/auth", authRoute)
      .route("/users", usersRoute)
  );
}

export type AppType = ReturnType<typeof createApp>;
