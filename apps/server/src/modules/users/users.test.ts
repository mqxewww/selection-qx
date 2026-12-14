import { beforeEach, describe, expect, test } from "bun:test";
import { createApp } from "~server/app";
import type { Db } from "~server/db";
import { createTestDb } from "~server/db/test-db";
import { signedInAs } from "~server/modules/auth/test-session";
import type { PublicUser } from "~server/modules/users/users.service";
import { generateLogin } from "~server/modules/users/users.service";

let db: Db;
let app: ReturnType<typeof createApp>;
let admin: ReturnType<typeof signedInAs>;

beforeEach(() => {
  db = createTestDb();
  app = createApp(db);
  admin = signedInAs(db, "admin");
});

const send = (
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = admin.headers,
) =>
  app.request(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...headers },
  });

type Created = { user: PublicUser; code: string };

describe("generateLogin", () => {
  test("takes 3 letters of the first name and 1 of the last name, without accents", () => {
    expect(generateLogin(db, "Éloïse", "Ödegaard")).toBe("eloo");
    expect(generateLogin(db, "Jean-Marc", "d'Artagnan")).toBe("jead");
    expect(generateLogin(db, "Al", "Bo")).toBe("alb");
  });

  test("adds a counter only on a duplicate", async () => {
    const first = (await (
      await send("POST", "/api/users", { firstName: "Maxime", lastName: "Noël", role: "evaluator" })
    ).json()) as Created;
    const second = (await (
      await send("POST", "/api/users", { firstName: "Maxence", lastName: "N", role: "evaluator" })
    ).json()) as Created;

    expect(first.user.login).toBe("maxn");
    expect(second.user.login).toBe("maxn2");
    expect(generateLogin(db, "Max", "Nadal")).toBe("maxn3");
  });
});

describe("accounts", () => {
  test("are reserved to admins", async () => {
    const { headers } = signedInAs(db, "secretariat");

    expect((await send("GET", "/api/users", undefined, headers)).status).toBe(403);
    expect((await send("GET", "/api/users")).status).toBe(200);
  });

  test("are created with a one-time code that signs in once and must be changed", async () => {
    const res = await send("POST", "/api/users", {
      firstName: " Lucie ",
      lastName: "Aubrac",
      role: "secretariat",
    });
    const { user, code } = (await res.json()) as Created;

    expect(res.status).toBe(201);
    expect(user).toMatchObject({ firstName: "Lucie", login: "luca", mustChangePassword: true });
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(JSON.stringify(user)).not.toContain("passwordHash");
    const signIn = await send("POST", "/api/auth/sign-in", { login: "luca", password: code }, {});
    expect(signIn.status).toBe(200);
  });

  test("can be edited and deactivated, which signs the user out", async () => {
    const target = signedInAs(db, "evaluator");

    const res = await send("PATCH", `/api/users/${target.user.id}`, {
      lastName: "Martin",
      role: "secretariat",
      active: false,
    });

    expect(await res.json()).toMatchObject({
      lastName: "Martin",
      role: "secretariat",
      active: false,
    });
    expect((await send("GET", "/api/auth/me", undefined, target.headers)).status).toBe(401);
  });

  test("an admin cannot deactivate or demote their own account", async () => {
    const path = `/api/users/${admin.user.id}`;

    expect((await send("PATCH", path, { active: false })).status).toBe(400);
    expect((await send("PATCH", path, { role: "evaluator" })).status).toBe(400);
    expect((await send("PATCH", path, { firstName: "Ada" })).status).toBe(200);
  });

  test("reset gives a new one-time code and revokes the sessions", async () => {
    const target = signedInAs(db, "evaluator");

    const res = await send("POST", `/api/users/${target.user.id}/reset`);
    const { user, code } = (await res.json()) as Created;

    expect(user.mustChangePassword).toBe(true);
    expect(code).toHaveLength(14);
    expect((await send("GET", "/api/auth/me", undefined, target.headers)).status).toBe(401);
  });

  test("answer 404 for an unknown id and 400 for an invalid one", async () => {
    expect((await send("PATCH", "/api/users/999", { firstName: "X" })).status).toBe(404);
    expect((await send("POST", "/api/users/999/reset")).status).toBe(404);
    expect((await send("PATCH", "/api/users/abc", { firstName: "X" })).status).toBe(400);
  });
});
