import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { createApp } from "~server/app";
import type { Db } from "~server/db";
import { courses } from "~server/db/schema";
import { createTestDb } from "~server/db/test-db";
import { signedInAs } from "~server/modules/auth/test-session";
import { writeWithImage } from "~server/modules/courses/courses.service";
import { INVALID_REQUEST } from "~server/validate";

type Course = typeof courses.$inferSelect;

let db: Db;
let uploadsDir: string;
let app: ReturnType<typeof createApp>;
let secretariat: ReturnType<typeof signedInAs>;

beforeEach(() => {
  db = createTestDb();
  uploadsDir = mkdtempSync(join(tmpdir(), "selectionqx-uploads-"));
  app = createApp(db, uploadsDir);
  secretariat = signedInAs(db, "secretariat");
});
afterEach(() => rmSync(uploadsDir, { recursive: true, force: true }));

const fields = {
  title: "BTS SIO",
  description: "Services informatiques aux organisations.",
  capacity: "24",
  periodStart: "2026-09-01",
  periodEnd: "2027-06-30",
};
const period = (year: number) => ({ periodStart: `${year}-01-01`, periodEnd: `${year}-12-31` });
const png = () =>
  new File([Buffer.from("\x89PNG\r\n\x1a\nrest", "latin1")], "photo.png", { type: "image/png" });

function send(
  method: string,
  path: string,
  values?: Record<string, string | File>,
  headers = secretariat.headers,
) {
  const body = values && new FormData();
  for (const [key, value] of Object.entries(values ?? {})) body?.append(key, value);
  return app.request(path, { method, body, headers });
}

async function create(values: Record<string, string | File> = {}) {
  const res = await send("POST", "/api/courses", { ...fields, ...values });
  expect(res.status).toBe(201);
  return (await res.json()) as Course;
}

describe("courses", () => {
  test("are read by everyone and changed by admins and the secretariat only", async () => {
    const { id } = await create();
    const { headers } = signedInAs(db, "evaluator");

    expect((await send("GET", "/api/courses", undefined, headers)).status).toBe(200);
    expect((await send("GET", `/api/courses/${id}`, undefined, headers)).status).toBe(200);
    expect((await send("POST", "/api/courses", fields, headers)).status).toBe(403);
    expect((await send("PUT", `/api/courses/${id}`, fields, headers)).status).toBe(403);
    expect((await send("DELETE", `/api/courses/${id}`, undefined, headers)).status).toBe(403);
    expect(
      (await send("POST", "/api/courses", fields, signedInAs(db, "admin").headers)).status,
    ).toBe(201);
  });

  test("are validated, with a message that names the field in plain words", async () => {
    const capacity = "La capacité doit être un nombre entier de places, entre 1 et 10 000.";
    const invalid: [Record<string, string>, string][] = [
      [{ periodEnd: "2026-08-31" }, "La date de fin ne peut pas précéder la date de début."],
      [{ periodStart: "2026-02-30" }, "Indiquez une date de début valide."],
      [{ capacity: "" }, capacity],
      [{ capacity: "0" }, capacity],
      [{ capacity: "2.5" }, capacity],
      [{ capacity: "abc" }, capacity],
      [{ title: "  " }, "Indiquez un titre."],
    ];
    for (const [values, message] of invalid) {
      const res = await send("POST", "/api/courses", { ...fields, ...values });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: { message } });
    }
    expect(await create({ periodEnd: fields.periodStart })).toMatchObject({ capacity: 24 });
  });

  test("are listed most recent period first, by pages, without deleted or archived ones", async () => {
    for (let year = 2000; year < 2013; year++) await create(period(year));
    const deleted = await create(period(2030));
    await send("DELETE", `/api/courses/${deleted.id}`);
    const archived = await create(period(2031));
    db.update(courses).set({ archivedAt: new Date() }).where(eq(courses.id, archived.id)).run();

    const list = async (path: string) =>
      (await (await send("GET", path)).json()) as { items: Course[]; pageCount: number };
    const first = await list("/api/courses");
    const second = await list("/api/courses?page=2");

    expect(first.pageCount).toBe(2);
    expect(first.items).toHaveLength(12);
    expect(first.items[0]?.periodStart).toBe("2012-01-01");
    expect(second.items.map((course) => course.periodStart)).toEqual(["2000-01-01"]);
    expect((await send("GET", "/api/courses?page=0")).status).toBe(400);
  });

  test("keep a background image, served to signed-in users and replaced on edit", async () => {
    const course = await create({ image: png() });
    expect(course.image).toMatch(/^[\w-]+\.png$/);

    const image = await send("GET", `/api/courses/${course.id}/image`);
    expect(image.status).toBe(200);
    expect(image.headers.get("Content-Type")).toBe("image/png");
    expect((await app.request(`/api/courses/${course.id}/image`)).status).toBe(401);

    // No file keeps the image; a new one replaces it and its old file is deleted.
    const kept = (await (await send("PUT", `/api/courses/${course.id}`, fields)).json()) as Course;
    expect(kept.image).toBe(course.image);
    const replaced = (await (
      await send("PUT", `/api/courses/${course.id}`, { ...fields, image: png() })
    ).json()) as Course;
    expect(readdirSync(uploadsDir)).toEqual([replaced.image as string]);
  });

  test("refuse an image that is not JPEG, PNG or WebP, whatever its declared type", async () => {
    const fake = new File(["<svg></svg>"], "fake.png", { type: "image/png" });

    const res = await send("POST", "/api/courses", { ...fields, image: fake });

    expect(res.status).toBe(400);
    expect(readdirSync(uploadsDir)).toEqual([]);
  });

  test("an archived course cannot be edited", async () => {
    const { id } = await create();
    db.update(courses).set({ archivedAt: new Date() }).where(eq(courses.id, id)).run();

    expect((await send("PUT", `/api/courses/${id}`, fields)).status).toBe(409);
    expect((await send("GET", `/api/courses/${id}`)).status).toBe(200);
  });

  test("are archived and unarchived by hand, by admins and the secretariat", async () => {
    const { id } = await create();
    const evaluator = signedInAs(db, "evaluator").headers;
    expect((await send("POST", `/api/courses/${id}/archive`, undefined, evaluator)).status).toBe(
      403,
    );

    const archived = await send("POST", `/api/courses/${id}/archive`);
    expect(archived.status).toBe(200);
    expect(((await archived.json()) as Course).archivedAt).not.toBeNull();
    const list = async (query: string) =>
      ((await (await send("GET", `/api/courses${query}`)).json()) as { items: Course[] }).items;
    expect(await list("")).toEqual([]);
    expect((await list("?archived=true")).map((course) => course.id)).toEqual([id]);
    expect((await send("PUT", `/api/courses/${id}`, fields)).status).toBe(409);

    const unarchived = await send("DELETE", `/api/courses/${id}/archive`);
    expect(((await unarchived.json()) as Course).archivedAt).toBeNull();
    expect(db.select().from(courses).where(eq(courses.id, id)).get()?.unarchivedAt).not.toBeNull();
    expect((await list("")).map((course) => course.id)).toEqual([id]);
    expect((await send("DELETE", `/api/courses/${id}/archive`, undefined, evaluator)).status).toBe(
      403,
    );
    await send("DELETE", `/api/courses/${id}`);
    expect((await send("POST", `/api/courses/${id}/archive`)).status).toBe(404);
  });

  test("are moved to the trash on delete", async () => {
    const { id } = await create();

    expect((await send("DELETE", `/api/courses/${id}`)).status).toBe(204);
    expect(db.select().from(courses).where(eq(courses.id, id)).get()).toMatchObject({
      deletedBy: secretariat.user.id,
    });
    expect((await send("GET", `/api/courses/${id}`)).status).toBe(404);
    expect((await send("PUT", `/api/courses/${id}`, fields)).status).toBe(404);
    expect((await send("DELETE", `/api/courses/${id}`)).status).toBe(404);
  });

  test("answer 400 for an invalid id, with the generic message", async () => {
    const res = await send("GET", "/api/courses/abc");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { message: INVALID_REQUEST } });
  });
});

describe("writeWithImage", () => {
  test("removes the new file when the database write fails", async () => {
    const write = writeWithImage(uploadsDir, png(), () => {
      throw new Error("constraint failed");
    });

    expect(write).rejects.toThrow("constraint failed");
    await write.catch(() => {});
    expect(readdirSync(uploadsDir)).toEqual([]);
  });
});
