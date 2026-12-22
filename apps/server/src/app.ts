import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { languageDetector } from "hono/language";
import { logger as requestLogger } from "hono/logger";
import { uploadsDir as defaultUploadsDir } from "~server/config";
import type { Db } from "~server/db";
import { type Lang, languages, msg, translate } from "~server/i18n";
import { logger } from "~server/logger";
import { applicationsRoute } from "~server/modules/applications/applications.route";
import { authRoute, signInRoute } from "~server/modules/auth/auth.route";
import { requireSession } from "~server/modules/auth/session";
import { coursesRoute } from "~server/modules/courses/courses.route";
import { criteriaRoute } from "~server/modules/criteria/criteria.route";
import { trashRoute } from "~server/modules/trash/trash.route";
import { usersRoute } from "~server/modules/users/users.route";
import type { PublicUser } from "~server/modules/users/users.service";
import { securityHeaders } from "~server/security-headers";

/**
 * `language` comes from `Accept-Language`. `user` and `sessionId` are set by `requireSession`, so only
 * on the routes mounted after it.
 */
export type AppEnv = {
  /** The Bun server, which knows each request's client address; absent in tests unless passed. */
  Bindings: { requestIP?: (req: Request) => { address: string } | null };
  Variables: { db: Db; uploadsDir: string; language: Lang; user: PublicUser; sessionId: string };
};

/** Body of every error response. */
export type ApiError = { error: { message: string } };

/** Uploaded files live in `uploadsDir`, next to the database by default. */
export function createApp(db: Db, uploadsDir = defaultUploadsDir) {
  return (
    new Hono<AppEnv>()
      .basePath("/api")
      .use(securityHeaders)
      .use(
        languageDetector({
          supportedLanguages: languages,
          fallbackLanguage: languages[0],
          order: ["header"],
          caches: false,
        }),
      )
      .use(requestLogger((message, ...rest) => logger.info([message, ...rest].join(" "))))
      .use(
        // A course image goes up to 5 MB, plus the other form fields.
        bodyLimit({
          maxSize: 6 * 1024 * 1024,
          onError: () => {
            throw new HTTPException(413, { message: msg.bodyTooLarge });
          },
        }),
      )
      .use(async (c, next) => {
        c.set("db", db);
        c.set("uploadsDir", uploadsDir);
        await next();
      })
      .notFound((c) =>
        c.json<ApiError>({ error: { message: translate(c.var.language, msg.notFound) } }, 404),
      )
      .onError((err, c) => {
        if (err instanceof HTTPException) {
          // Hono's validator refuses an unreadable body itself, in English.
          const key = err.message.startsWith("Malformed") ? msg.invalidRequest : err.message;
          const params = err.cause as Record<string, string> | undefined;
          const message = translate(c.var.language, key, params);
          return c.json<ApiError>({ error: { message } }, err.status);
        }
        logger.error(err);
        return c.json<ApiError>(
          { error: { message: translate(c.var.language, msg.unexpectedError) } },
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
