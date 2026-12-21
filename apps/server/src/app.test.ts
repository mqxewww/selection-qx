import { describe, expect, test } from "bun:test";
import { HTTPException } from "hono/http-exception";
import { type ApiError, createApp } from "~server/app";
import { createTestDb } from "~server/db/test-db";
import { signedInAs } from "~server/modules/auth/test-session";
import { INVALID_REQUEST } from "~server/validate";

const db = createTestDb();
const { headers } = signedInAs(db, "evaluator");
const app = createApp(db)
  .get("/conflict", () => {
    throw new HTTPException(409, { message: "Déjà utilisé." });
  })
  .get("/crash", () => {
    throw new Error("secret detail");
  });

describe("app", () => {
  test("GET /api/health answers ok", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });

  test("an unknown route answers 404 in the error format", async () => {
    const res = await app.request("/api/unknown", { headers });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { message: "Ressource introuvable." } });
  });

  test("an HTTPException keeps its status and message", async () => {
    const res = await app.request("/api/conflict", { headers });

    expect(res.status).toBe(409);
    expect((await res.json()) as ApiError).toEqual({ error: { message: "Déjà utilisé." } });
  });

  test("an unexpected error answers 500 without leaking its detail", async () => {
    const res = await app.request("/api/crash", { headers });

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      error: { message: "Une erreur inattendue est survenue, veuillez réessayer." },
    });
  });

  test("an unreadable body answers in French, not with Hono's English message", async () => {
    const res = await app.request("/api/users", {
      method: "POST",
      headers: { ...signedInAs(db, "admin").headers, "Content-Type": "application/json" },
      body: "{not json",
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { message: INVALID_REQUEST } });
  });
});
