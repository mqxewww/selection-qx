import { and, count, eq, lt, ne } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "~server/app";
import { sessions, signInFailures, users } from "~server/db/schema";
import { passwordInput, signInInput } from "~server/modules/auth/auth.schema";
import {
  createSession,
  SESSION_COOKIE,
  SESSION_IDLE_MS,
  setSessionCookie,
} from "~server/modules/auth/session";
import { publicUserColumns } from "~server/modules/users/users.service";
import { validate } from "~server/validate";

const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES_PER_LOGIN = 5;
const MAX_FAILURES_PER_IP = 20;

/** Public: mounted before the session check. */
export const signInRoute = new Hono<AppEnv>().post(
  "/sign-in",
  validate("json", signInInput),
  async (c) => {
    const { login, password } = c.req.valid("json");
    const db = c.var.db;
    const now = Date.now();

    // Clearing old rows here keeps both tables small without a scheduled task.
    db.delete(signInFailures)
      .where(lt(signInFailures.failedAt, new Date(now - FAILURE_WINDOW_MS)))
      .run();
    db.delete(sessions)
      .where(lt(sessions.lastSeenAt, new Date(now - SESSION_IDLE_MS)))
      .run();

    // nginx appends the address it received the request from: only the last entry can be trusted.
    const ip = c.req.header("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
    const loginKey = `login:${login}`;
    const ipKey = `ip:${ip}`;
    const failures = (key: string) =>
      db.select({ n: count() }).from(signInFailures).where(eq(signInFailures.key, key)).get()?.n ??
      0;
    if (failures(loginKey) >= MAX_FAILURES_PER_LOGIN || failures(ipKey) >= MAX_FAILURES_PER_IP) {
      throw new HTTPException(429, {
        message: "Trop de tentatives de connexion. Réessayez dans quelques minutes.",
      });
    }

    const user = db
      .select({ ...publicUserColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.login, login))
      .get();
    if (!user || !(await Bun.password.verify(password, user.passwordHash))) {
      db.insert(signInFailures)
        .values([loginKey, ipKey].map((key) => ({ key, failedAt: new Date() })))
        .run();
      throw new HTTPException(401, { message: "Identifiant ou mot de passe incorrect." });
    }
    if (!user.active) throw new HTTPException(403, { message: "Ce compte est désactivé." });

    db.delete(signInFailures).where(eq(signInFailures.key, loginKey)).run();
    setSessionCookie(c, createSession(db, user.id));
    const { passwordHash, ...publicUser } = user;
    return c.json(publicUser);
  },
);

export const authRoute = new Hono<AppEnv>()
  .get("/me", (c) => c.json(c.var.user))
  .post("/sign-out", (c) => {
    c.var.db.delete(sessions).where(eq(sessions.id, c.var.sessionId)).run();
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  })
  .put("/password", validate("json", passwordInput), async (c) => {
    const { currentPassword, newPassword } = c.req.valid("json");
    const { db, user, sessionId } = c.var;

    if (!user.mustChangePassword) {
      const stored = db
        .select({ passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, user.id))
        .get();
      const valid =
        currentPassword &&
        stored &&
        (await Bun.password.verify(currentPassword, stored.passwordHash));
      if (!valid)
        throw new HTTPException(400, { message: "Le mot de passe actuel est incorrect." });
    }

    db.update(users)
      .set({ passwordHash: await Bun.password.hash(newPassword), mustChangePassword: false })
      .where(eq(users.id, user.id))
      .run();
    // Other devices still signed in are signed out.
    db.delete(sessions)
      .where(and(eq(sessions.userId, user.id), ne(sessions.id, sessionId)))
      .run();
    return c.json({ ...user, mustChangePassword: false });
  });
