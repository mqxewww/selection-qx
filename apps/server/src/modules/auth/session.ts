import { and, eq, gt } from "drizzle-orm";
import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "~server/app";
import { config } from "~server/config";
import type { Db } from "~server/db";
import { type Role, sessions, users } from "~server/db/schema";
import { publicUserColumns } from "~server/modules/users/users.service";

export const SESSION_COOKIE = "sid";
export const SESSION_IDLE_MS = 8 * 60 * 60 * 1000;
// Saves a write on every request; the expiry is then up to a minute late.
const TOUCH_EVERY_MS = 60 * 1000;

const hashToken = (token: string) => new Bun.CryptoHasher("sha256").update(token).digest("hex");

/** Creates a session and returns the token to put in the cookie. */
export function createSession(db: Db, userId: number) {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  db.insert(sessions)
    .values({ id: hashToken(token), userId, lastSeenAt: new Date() })
    .run();
  return token;
}

export function setSessionCookie(c: Context, token: string) {
  setCookie(c, SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
    secure: config.NODE_ENV === "production",
  });
}

// Routes a user who must choose a password can still reach.
const PASSWORD_PENDING_PATHS = ["/api/auth/me", "/api/auth/password", "/api/auth/sign-out"];

/** Refuses the request without a valid session; sets `user` and `sessionId` otherwise. */
export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const sessionId = token ? hashToken(token) : undefined;
  const row =
    sessionId &&
    c.var.db
      .select({ ...publicUserColumns, lastSeenAt: sessions.lastSeenAt })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.id, sessionId),
          gt(sessions.lastSeenAt, new Date(Date.now() - SESSION_IDLE_MS)),
          eq(users.active, true),
        ),
      )
      .get();
  if (!sessionId || !row)
    throw new HTTPException(401, { message: "Votre session a expiré, veuillez vous reconnecter." });

  const { lastSeenAt, ...user } = row;
  if (Date.now() - lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    c.var.db
      .update(sessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(sessions.id, sessionId))
      .run();
  }
  if (user.mustChangePassword && !PASSWORD_PENDING_PATHS.includes(c.req.path)) {
    throw new HTTPException(403, { message: "Vous devez d'abord choisir un mot de passe." });
  }

  c.set("user", user);
  c.set("sessionId", sessionId);
  await next();
});

export const requireRole = (...allowed: Role[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (!allowed.includes(c.var.user.role)) {
      throw new HTTPException(403, { message: "Action non autorisée pour votre rôle." });
    }
    await next();
  });
