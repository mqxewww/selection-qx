import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { createApp } from "~server/app";
import type { Db } from "~server/db";
import { applications, courses, criteria } from "~server/db/schema";
import { createTestDb } from "~server/db/test-db";
import { signedInAs } from "~server/modules/auth/test-session";

type Criterion = { id: number; marks: { id: number }[] };
type TrashItem = {
  kind: string;
  id: number;
  name: string;
  course: { id: number; title: string; deleted: boolean; archived: boolean } | null;
  deletedAt: string;
  deletedBy: string;
};

let db: Db;
let uploadsDir: string;
let app: ReturnType<typeof createApp>;
let admin: Record<string, string>;
let secretariat: Record<string, string>;
let evaluator: Record<string, string>;

beforeEach(() => {
  db = createTestDb();
  uploadsDir = mkdtempSync(join(tmpdir(), "selectionqx-uploads-"));
  app = createApp(db, uploadsDir);
  admin = signedInAs(db, "admin").headers;
  secretariat = signedInAs(db, "secretariat", { firstName: "Sec", lastName: "Rétariat" }).headers;
  evaluator = signedInAs(db, "evaluator").headers;
});
afterEach(() => rmSync(uploadsDir, { recursive: true, force: true }));

function request(method: string, path: string, headers: Record<string, string>, body?: unknown) {
  const isForm = body instanceof FormData;
  return app.request(`/api${path}`, {
    method,
    headers: isForm ? headers : { ...headers, "Content-Type": "application/json" },
    body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
  });
}

/** A course with one criterion and one application that selected its first mark. */
async function newCourse(title = "BTS SIO") {
  const form = new FormData();
  const fields = {
    title,
    description: "Description.",
    capacity: "24",
    periodStart: "2026-09-01",
    periodEnd: "2099-06-30",
  };
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  form.append("image", new File([Buffer.from("\x89PNG\r\n\x1a\nrest", "latin1")], "a.png"));
  const course = (await (await request("POST", "/courses", secretariat, form)).json()) as {
    id: number;
    image: string;
  };
  const criterion = (await (
    await request("POST", `/courses/${course.id}/criteria`, secretariat, {
      title: "Motivation",
      marks: [
        { label: "Faible", value: 1 },
        { label: "Forte", value: 3 },
      ],
    })
  ).json()) as Criterion;
  const application = (await (
    await request("POST", `/courses/${course.id}/applications`, evaluator, {
      lastName: "Martin",
      firstName: "Léa",
      comment: "",
      marks: [{ criterionId: criterion.id, markId: criterion.marks[0]?.id }],
    })
  ).json()) as { id: number };
  return { ...course, criterionId: criterion.id, applicationId: application.id };
}

async function trash(headers: Record<string, string>) {
  const res = await request("GET", "/trash", headers);
  expect(res.status).toBe(200);
  return (await res.json()) as TrashItem[];
}

const deleteCourse = (id: number) => request("DELETE", `/courses/${id}`, secretariat);
const deleteCriterion = (courseId: number, id: number) =>
  request("DELETE", `/courses/${courseId}/criteria/${id}`, secretariat);
async function deleteApplication(courseId: number, id: number) {
  await request("POST", `/courses/${courseId}/applications/${id}/lock`, evaluator);
  return request("DELETE", `/courses/${courseId}/applications/${id}`, evaluator);
}
const restore = (kind: string, id: number, headers: Record<string, string>) =>
  request("POST", `/trash/${kind}/${id}/restore`, headers);

describe("trash", () => {
  test("lists what each role can delete, most recently deleted first", async () => {
    const kept = await newCourse("Gardée");
    const deleted = await newCourse("Supprimée");
    await deleteApplication(kept.id, kept.applicationId);
    await deleteCriterion(kept.id, kept.criterionId);
    await deleteCourse(deleted.id);
    // Deleted within the same second: spread them out.
    const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
    db.update(applications)
      .set({ deletedAt: ago(3) })
      .where(eq(applications.id, kept.applicationId))
      .run();
    db.update(criteria)
      .set({ deletedAt: ago(2) })
      .where(eq(criteria.id, kept.criterionId))
      .run();

    const course = { id: kept.id, title: "Gardée", deleted: false, archived: false };
    expect(await trash(admin)).toMatchObject([
      {
        kind: "course",
        id: deleted.id,
        name: "Supprimée",
        course: null,
        deletedBy: "Sec Rétariat",
      },
      { kind: "criterion", id: kept.criterionId, name: "Motivation", course },
      { kind: "application", id: kept.applicationId, name: "N° 1 : Martin Léa", course },
    ]);
    expect((await trash(secretariat)).map((item) => item.kind)).toEqual(["course", "criterion"]);
    expect((await trash(evaluator)).map((item) => item.kind)).toEqual(["application"]);
  });

  test("restores a course with its criteria and applications", async () => {
    const course = await newCourse();
    await deleteCourse(course.id);
    // They went with the course: not listed apart.
    expect((await trash(admin)).map((item) => item.kind)).toEqual(["course"]);
    expect((await request("GET", `/courses/${course.id}/applications`, admin)).status).toBe(404);

    expect((await restore("course", course.id, secretariat)).status).toBe(204);
    expect(await trash(admin)).toEqual([]);
    const list = await request("GET", `/courses/${course.id}/applications`, admin);
    expect(await list.json()).toMatchObject([{ id: course.applicationId, score: 1 }]);
  });

  test("restores a criterion with the marks the grids had selected", async () => {
    const course = await newCourse();
    await deleteCriterion(course.id, course.criterionId);
    const grid = `/courses/${course.id}/applications/${course.applicationId}`;
    expect(await (await request("GET", grid, admin)).json()).toMatchObject({ marks: [] });

    expect((await restore("criterion", course.criterionId, secretariat)).status).toBe(204);
    expect(await (await request("GET", grid, admin)).json()).toMatchObject({
      marks: [{ criterionId: course.criterionId }],
      score: 1,
    });
  });

  test("refuses an item whose course is in the trash or archived", async () => {
    const course = await newCourse();
    await deleteApplication(course.id, course.applicationId);
    await deleteCourse(course.id);

    const refused = await restore("application", course.applicationId, evaluator);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({
      error: {
        message:
          "Impossible de restaurer cet élément car la formation « BTS SIO » est dans la corbeille, veuillez d'abord la restaurer.",
      },
    });
    expect((await trash(evaluator))[0]?.course).toMatchObject({ deleted: true });

    await restore("course", course.id, secretariat);
    await request("POST", `/courses/${course.id}/archive`, secretariat);
    expect((await restore("application", course.applicationId, evaluator)).status).toBe(409);
    await request("DELETE", `/courses/${course.id}/archive`, secretariat);
    expect((await restore("application", course.applicationId, evaluator)).status).toBe(204);
  });

  test("restores only the kinds the role can delete, and only trashed items", async () => {
    const course = await newCourse();
    await deleteCriterion(course.id, course.criterionId);
    await deleteApplication(course.id, course.applicationId);

    expect((await restore("criterion", course.criterionId, evaluator)).status).toBe(403);
    expect((await restore("application", course.applicationId, secretariat)).status).toBe(403);
    expect((await restore("course", course.id, admin)).status).toBe(404);
    expect((await restore("user", 1, admin)).status).toBe(400);
  });

  test("admins delete for good one item or everything, course images included", async () => {
    const first = await newCourse();
    const second = await newCourse();
    await deleteCourse(first.id);
    await deleteApplication(second.id, second.applicationId);

    expect((await request("DELETE", `/trash/course/${first.id}`, secretariat)).status).toBe(403);
    expect((await request("DELETE", "/trash", secretariat)).status).toBe(403);
    expect((await request("DELETE", `/trash/course/${second.id}`, admin)).status).toBe(404);

    expect((await request("DELETE", `/trash/course/${first.id}`, admin)).status).toBe(204);
    expect(db.select().from(courses).where(eq(courses.id, first.id)).get()).toBeUndefined();
    expect(db.select().from(applications).where(eq(applications.courseId, first.id)).all()).toEqual(
      [],
    );
    expect(readdirSync(uploadsDir)).toEqual([second.image]);

    expect((await request("DELETE", "/trash", admin)).status).toBe(204);
    expect(await trash(admin)).toEqual([]);
    expect(db.select().from(applications).all()).toEqual([]);
    expect(db.select().from(courses).all()).toHaveLength(1);
  });
});
