import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "~server/app";
import type { Db } from "~server/db";
import { courses, criteria } from "~server/db/schema";
import { createTestDb } from "~server/db/test-db";
import { signedInAs } from "~server/modules/auth/test-session";

type Mark = { id?: number; label: string; value: number };
type Criterion = { id: number; title: string; marks: Required<Mark>[] };

let db: Db;
let app: ReturnType<typeof createApp>;
let headers: Record<string, string>;
let courseId: number;

beforeEach(() => {
  db = createTestDb();
  app = createApp(db);
  headers = signedInAs(db, "secretariat").headers;
  courseId = newCourse();
});

function newCourse() {
  return db
    .insert(courses)
    .values({
      title: "BTS SIO",
      description: "Description.",
      capacity: 24,
      periodStart: "2026-09-01",
      periodEnd: "2027-06-30",
    })
    .returning()
    .get().id;
}

const input = (
  title = "Motivation",
  marks: Mark[] = [
    { label: "Faible", value: -3 },
    { label: "Correct", value: 2 },
    { label: "Élevé", value: 9 },
  ],
) => ({ title, marks });

function send(method: string, path: string, body?: unknown, as = headers) {
  return app.request(`/api/courses/${courseId}/criteria${path}`, {
    method,
    headers: { ...as, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function create(body = input()) {
  const res = await send("POST", "", body);
  expect(res.status).toBe(201);
  return (await res.json()) as Criterion;
}

async function list() {
  const res = await send("GET", "");
  expect(res.status).toBe(200);
  return (await res.json()) as Criterion[];
}

describe("criteria", () => {
  test("are read by everyone and changed by admins and the secretariat only", async () => {
    const { id } = await create();
    const evaluator = signedInAs(db, "evaluator").headers;

    expect((await send("GET", "", undefined, evaluator)).status).toBe(200);
    expect((await send("POST", "", input(), evaluator)).status).toBe(403);
    expect((await send("PUT", `/${id}`, input(), evaluator)).status).toBe(403);
    expect((await send("PUT", "/order", { ids: [id] }, evaluator)).status).toBe(403);
    expect((await send("DELETE", `/${id}`, undefined, evaluator)).status).toBe(403);
    expect((await send("POST", "", input(), signedInAs(db, "admin").headers)).status).toBe(201);
  });

  test("are listed in order with their marks in the given order", async () => {
    const first = await create();
    await create(
      input("Dossier", [
        { label: "Complet", value: 5 },
        { label: "Incomplet", value: 0 },
      ]),
    );

    const items = await list();
    expect(items.map((item) => item.title)).toEqual(["Motivation", "Dossier"]);
    expect(items[0]).toEqual(first);
    expect(items[1]?.marks.map((mark) => mark.label)).toEqual(["Complet", "Incomplet"]);
  });

  test("are validated", async () => {
    const invalid = [
      input("  "),
      input("Motivation", [{ label: "Seule", value: 1 }]),
      input(
        "Motivation",
        Array.from({ length: 11 }, (_, i) => ({ label: `N${i}`, value: i - 5 })),
      ),
      input("Motivation", [
        { label: "A", value: 1 },
        { label: "B", value: 1 },
      ]),
      input("Motivation", [
        { label: "A", value: 1 },
        { label: "B", value: 2.5 },
      ]),
      input("Motivation", [
        { label: "A", value: 1 },
        { label: "B", value: 10 },
      ]),
      input("Motivation", [
        { label: "A", value: 1 },
        { label: " ", value: 2 },
      ]),
    ];
    for (const body of invalid) expect((await send("POST", "", body)).status).toBe(400);
    expect(await list()).toEqual([]);
  });

  test("are updated, keeping, changing, adding and deleting marks", async () => {
    const { id, marks } = await create();
    const [low, mid, high] = marks;

    // Swapping two values in one update must not trip over uniqueness.
    const res = await send(
      "PUT",
      `/${id}`,
      input("Projet", [
        { ...high, value: 2 } as Mark,
        { ...mid, label: "Bien", value: 9 } as Mark,
        { label: "Nouveau", value: 7 },
      ]),
    );
    expect(res.status).toBe(200);
    const updated = (await res.json()) as Criterion;

    expect(updated.title).toBe("Projet");
    expect(updated.marks.map(({ label, value }) => [label, value])).toEqual([
      ["Élevé", 2],
      ["Bien", 9],
      ["Nouveau", 7],
    ]);
    expect(updated.marks[0]?.id).toBe(high?.id as number);
    expect(updated.marks.some((mark) => mark.id === low?.id)).toBe(false);
  });

  test("refuse marks of another criterion", async () => {
    const own = await create();
    const other = await create(input("Dossier"));
    const body = input("Motivation", [other.marks[0] as Mark, { label: "B", value: 8 }]);

    expect((await send("PUT", `/${own.id}`, body)).status).toBe(400);
    expect((await list()).find((item) => item.id === other.id)).toEqual(other);
  });

  test("are reordered with the full list only", async () => {
    const a = await create(input("A"));
    const b = await create(input("B"));
    const c = await create(input("C"));

    expect((await send("PUT", "/order", { ids: [c.id, a.id] })).status).toBe(409);
    expect((await send("PUT", "/order", { ids: [c.id, a.id, a.id] })).status).toBe(409);
    expect((await send("PUT", "/order", { ids: [c.id, a.id, b.id] })).status).toBe(204);
    expect((await list()).map((item) => item.title)).toEqual(["C", "A", "B"]);
  });

  test("go to the trash and out of the list", async () => {
    const { id } = await create();

    expect((await send("DELETE", `/${id}`)).status).toBe(204);
    expect(await list()).toEqual([]);
    expect((await send("PUT", `/${id}`, input())).status).toBe(404);
    expect((await send("DELETE", `/${id}`)).status).toBe(404);
    const row = db.select().from(criteria).where(eq(criteria.id, id)).get();
    expect(row?.deletedAt).toBeInstanceOf(Date);
  });

  test("belong to the course in the URL", async () => {
    const { id } = await create();
    courseId = newCourse();

    expect((await send("PUT", `/${id}`, input())).status).toBe(404);
    expect((await send("DELETE", `/${id}`)).status).toBe(404);
  });

  test("of an archived course are read-only", async () => {
    const { id } = await create();
    db.update(courses).set({ archivedAt: new Date() }).where(eq(courses.id, courseId)).run();

    expect((await list()).length).toBe(1);
    expect((await send("POST", "", input())).status).toBe(409);
    expect((await send("PUT", `/${id}`, input())).status).toBe(409);
    expect((await send("PUT", "/order", { ids: [id] })).status).toBe(409);
    expect((await send("DELETE", `/${id}`)).status).toBe(409);
  });

  test("of a deleted or missing course are not found", async () => {
    db.update(courses).set({ deletedAt: new Date() }).where(eq(courses.id, courseId)).run();
    expect((await send("GET", "")).status).toBe(404);
    expect((await send("POST", "", input())).status).toBe(404);
    courseId = 9999;
    expect((await send("GET", "")).status).toBe(404);
  });
});
