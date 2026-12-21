import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { logger as requestLogger } from "hono/logger";
import { uploadsDir as defaultUploadsDir } from "~server/config";
import type { Db } from "~server/db";
import { logger } from "~server/logger";
import { applicationsRoute } from "~server/modules/applications/applications.route";
import { authRoute, signInRoute } from "~server/modules/auth/auth.route";
import { requireSession } from "~server/modules/auth/session";
import { coursesRoute } from "~server/modules/courses/courses.route";
import { criteriaRoute } from "~server/modules/criteria/criteria.route";
import { trashRoute } from "~server/modules/trash/trash.route";
import { usersRoute } from "~server/modules/users/users.route";
import type { PublicUser } from "~server/modules/users/users.service";
import { INVALID_REQUEST } from "~server/validate";

/** `user` and `sessionId` are set by `requireSession`, so only on the routes mounted after it. */
export type AppEnv = {
  Variables: { db: Db; uploadsDir: string; user: PublicUser; sessionId: string };
};

/** Body of every error response. */
export type ApiError = { error: { message: string } };

/** Uploaded files live in `uploadsDir`, next to the database by default. */
export function createApp(db: Db, uploadsDir = defaultUploadsDir) {
  return (
    new Hono<AppEnv>()
      .basePath("/api")
      .use(requestLogger((message, ...rest) => logger.info([message, ...rest].join(" "))))
      .use(async (c, next) => {
        c.set("db", db);
        c.set("uploadsDir", uploadsDir);
        await next();
      })
      .notFound((c) => c.json<ApiError>({ error: { message: "Ressource introuvable." } }, 404))
      .onError((err, c) => {
        if (err instanceof HTTPException) {
          // Hono's validator refuses an unreadable body itself, in English.
          const message = err.message.startsWith("Malformed") ? INVALID_REQUEST : err.message;
          return c.json<ApiError>({ error: { message } }, err.status);
        }
        logger.error(err);
        return c.json<ApiError>(
          { error: { message: "Une erreur inattendue est survenue, veuillez réessayer." } },
          500,
        );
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
      .route("/courses", coursesRoute)
      .route("/courses/:courseId/criteria", criteriaRoute)
      .route("/courses/:courseId/applications", applicationsRoute)
      .route("/trash", trashRoute)
  );
}

export type AppType = ReturnType<typeof createApp>;
