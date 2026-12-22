import { describe, expect, test } from "bun:test";
import { HTTPException } from "hono/http-exception";
import { type ApiError, createApp } from "~server/app";
import { createTestDb } from "~server/db/test-db";
import { catalogs, msg } from "~server/i18n";
import { signedInAs } from "~server/modules/auth/test-session";

const db = createTestDb();
const { headers } = signedInAs(db, "evaluator");
const app = createApp(db)
  .get("/conflict", () => {
    throw new HTTPException(409, { message: "Déjà utilisé." });
  })
  .get("/locked", () => {
    throw new HTTPException(409, { message: msg.gridLocked, cause: { name: "Éva Luatrice" } });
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

  test("every response carries the security headers, errors included", async () => {
    for (const path of ["/api/health", "/api/crash"]) {
      const res = await app.request(path, { headers });

      expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(res.headers.get("Strict-Transport-Security")).toBeNull();
    }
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

  test("a message key is translated by Accept-Language, French by default", async () => {
    const message = async (acceptLanguage?: string) => {
      const res = await app.request("/api/locked", {
        headers: { ...headers, ...(acceptLanguage && { "Accept-Language": acceptLanguage }) },
      });
      return ((await res.json()) as ApiError).error.message;
    };

    expect(await message()).toBe(
      "Impossible de modifier cette grille car Éva Luatrice la modifie déjà.",
    );
    expect(await message("en-US,en;q=0.9")).toBe(
      "This grid cannot be changed because Éva Luatrice is already editing it.",
    );
    expect(await message("de-DE,en;q=0.5")).toStartWith("This grid");
    expect(await message("de-DE")).toStartWith("Impossible");
  });

  test("a validation message is translated too", async () => {
    const res = await app.request("/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept-Language": "en" },
      body: JSON.stringify({ login: "", password: "x" }),
    });

    expect(await res.json()).toEqual({ error: { message: "Enter your username." } });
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
    expect(await res.json()).toEqual({ error: { message: catalogs.fr.invalidRequest } });
  });

  test("a body over 6 MB is refused", async () => {
    const res = await app.request("/api/courses", {
      method: "POST",
      headers: signedInAs(db, "admin").headers,
      body: new Uint8Array(6 * 1024 * 1024 + 1),
    });

    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: { message: catalogs.fr.bodyTooLarge } });
  });
});
