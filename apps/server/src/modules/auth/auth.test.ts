import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "~server/app";
import type { Db } from "~server/db";
import { sessions, users } from "~server/db/schema";
import { createTestDb } from "~server/db/test-db";
import { SESSION_IDLE_MS } from "~server/modules/auth/session";
import { signedInAs } from "~server/modules/auth/test-session";

let db: Db;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = createTestDb();
  app = createApp(db);
});

const json = (method: string, body: unknown, headers: Record<string, string> = {}) => ({
  method,
  body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...headers },
});

async function insertUser(password: string, values: Partial<typeof users.$inferInsert> = {}) {
  return db
    .insert(users)
    .values({
      firstName: "Marie",
      lastName: "Curie",
      login: "marc",
      passwordHash: await Bun.password.hash(password),
      mustChangePassword: false,
      role: "evaluator",
      ...values,
    })
    .returning()
    .get();
}

const signIn = (login: string, password: string, ip?: string) =>
  app.request("/api/auth/sign-in", json("POST", { login, password }), {
    requestIP: () => (ip ? { address: ip } : null),
  });

const cookieOf = (res: Response) => res.headers.get("set-cookie")?.split(";")[0] ?? "";

describe("sign-in", () => {
  test("opens a session in an HttpOnly cookie", async () => {
    await insertUser("correct horse");

    const res = await signIn(" MARC ", "correct horse");

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ login: "marc", role: "evaluator" });
    expect(res.headers.get("set-cookie")).toMatch(/^sid=.+HttpOnly.*SameSite=Lax/);
    const me = await app.request("/api/auth/me", { headers: { Cookie: cookieOf(res) } });
    expect(await me.json()).toMatchObject({ login: "marc" });
  });

  test("refuses a wrong password or an unknown login with the same message", async () => {
    await insertUser("correct horse");

    for (const res of [await signIn("marc", "wrong"), await signIn("nobody", "wrong")]) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({
        error: { message: "Identifiant ou mot de passe incorrect." },
      });
    }
  });

  test("refuses a deactivated account", async () => {
    await insertUser("correct horse", { active: false });

    expect((await signIn("marc", "correct horse")).status).toBe(403);
  });

  test("slows down repeated failures per login, even with the right password", async () => {
    await insertUser("correct horse");
    for (let i = 0; i < 5; i++) await signIn("marc", "wrong");

    expect((await signIn("marc", "correct horse")).status).toBe(429);
  });

  test("slows down repeated failures per IP", async () => {
    const ip = "203.0.113.7";
    for (let i = 0; i < 20; i++) await signIn(`login${i}`, "wrong", ip);

    expect((await signIn("other", "wrong", ip)).status).toBe(429);
    expect((await signIn("other", "wrong", "203.0.113.8")).status).toBe(401);
  });

  test("ignores X-Forwarded-For, which the client sets", async () => {
    const ip = "203.0.113.7";
    for (let i = 0; i < 20; i++) {
      await app.request(
        "/api/auth/sign-in",
        json(
          "POST",
          { login: `login${i}`, password: "wrong" },
          { "X-Forwarded-For": `10.0.0.${i}` },
        ),
        { requestIP: () => ({ address: ip }) },
      );
    }

    expect((await signIn("other", "wrong", ip)).status).toBe(429);
  });

  test("validates the body", async () => {
    const res = await signIn("", "x");

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { message: "Saisissez votre identifiant." } });
  });
});

describe("session", () => {
  test("is required on every other route", async () => {
    expect((await app.request("/api/auth/me")).status).toBe(401);
    expect((await app.request("/api/users")).status).toBe(401);
    expect((await app.request("/api/auth/me", { headers: { Cookie: "sid=forged" } })).status).toBe(
      401,
    );
  });

  test("expires after 8 hours of inactivity", async () => {
    const { user, headers } = signedInAs(db, "evaluator");
    db.update(sessions)
      .set({ lastSeenAt: new Date(Date.now() - SESSION_IDLE_MS - 1000) })
      .where(eq(sessions.userId, user.id))
      .run();

    expect((await app.request("/api/auth/me", { headers })).status).toBe(401);
  });

  test("ends with sign-out", async () => {
    const { headers } = signedInAs(db, "evaluator");

    expect((await app.request("/api/auth/sign-out", { method: "POST", headers })).status).toBe(204);
    expect((await app.request("/api/auth/me", { headers })).status).toBe(401);
  });

  test("ends when the account is deactivated", async () => {
    const { user, headers } = signedInAs(db, "evaluator");
    db.update(users).set({ active: false }).where(eq(users.id, user.id)).run();

    expect((await app.request("/api/auth/me", { headers })).status).toBe(401);
  });
});

describe("password", () => {
  test("must be chosen before anything else after signing in with a one-time code", async () => {
    await insertUser("ABCD-EFGH-JKMN", { mustChangePassword: true, role: "admin" });
    const headers = { Cookie: cookieOf(await signIn("marc", "ABCD-EFGH-JKMN")) };

    expect((await app.request("/api/users", { headers })).status).toBe(403);
    const res = await app.request(
      "/api/auth/password",
      json("PUT", { newPassword: "a new password" }, headers),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ mustChangePassword: false });
    expect((await app.request("/api/users", { headers })).status).toBe(200);
    expect((await signIn("marc", "a new password")).status).toBe(200);
  });

  test("asks for the current password otherwise, and signs out the other sessions", async () => {
    await insertUser("correct horse");
    const headers = { Cookie: cookieOf(await signIn("marc", "correct horse")) };
    const other = { Cookie: cookieOf(await signIn("marc", "correct horse")) };

    const wrong = await app.request(
      "/api/auth/password",
      json("PUT", { currentPassword: "wrong", newPassword: "a new password" }, headers),
    );
    expect(wrong.status).toBe(400);
    const res = await app.request(
      "/api/auth/password",
      json("PUT", { currentPassword: "correct horse", newPassword: "a new password" }, headers),
    );
    expect(res.status).toBe(200);
    expect((await app.request("/api/auth/me", { headers })).status).toBe(200);
    expect((await app.request("/api/auth/me", { headers: other })).status).toBe(401);
  });

  test("needs at least 10 characters", async () => {
    const { headers } = signedInAs(db, "evaluator", { mustChangePassword: true });

    const res = await app.request(
      "/api/auth/password",
      json("PUT", { newPassword: "short" }, headers),
    );

    expect(res.status).toBe(400);
  });
});
