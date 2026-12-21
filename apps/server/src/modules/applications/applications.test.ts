import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { createApp } from "~server/app";
import type { Db } from "~server/db";
import { applicationMarks, applications, courses } from "~server/db/schema";
import { createTestDb } from "~server/db/test-db";
import { signedInAs } from "~server/modules/auth/test-session";

type Mark = { id: number; label: string; value: number };
type Criterion = { id: number; title: string; marks: Mark[] };
type Application = {
  id: number;
  number: number;
  lastName: string;
  comment: string;
  createdBy: string;
  updatedBy: string;
  marks: { criterionId: number; markId: number }[];
  score: number | null;
  missing: number[];
  rank?: number | null;
  outcome?: string | null;
  lock: { userId: number; name: string } | null;
};

let db: Db;
let app: ReturnType<typeof createApp>;
let evaluator: ReturnType<typeof signedInAs>;
let courseId: number;
let motivation: Criterion;
let file: Criterion;

beforeEach(async () => {
  db = createTestDb();
  app = createApp(db);
  evaluator = signedInAs(db, "evaluator", { firstName: "Éva", lastName: "Luatrice" });
  courseId = newCourse();
  motivation = await addCriterion("Motivation", [-3, 2, 9]);
  file = await addCriterion("Dossier", [0, 5]);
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

function request(method: string, path: string, body?: unknown, headers = evaluator.headers) {
  return app.request(`/api/courses/${courseId}${path}`, {
    method,
    headers: { ...headers, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function addCriterion(title: string, values: number[]) {
  const res = await request(
    "POST",
    "/criteria",
    { title, marks: values.map((value) => ({ label: `N${value}`, value })) },
    signedInAs(db, "secretariat").headers,
  );
  return (await res.json()) as Criterion;
}

/** The selection of the mark at `index` of `criterion`. */
const pick = (criterion: Criterion, index: number) => ({
  criterionId: criterion.id,
  markId: criterion.marks[index]?.id as number,
});

const input = (marks = [pick(motivation, 1), pick(file, 1)]) => ({
  lastName: "Martin",
  firstName: "Léa",
  comment: "Bon dossier.",
  marks,
});

async function create(body = input()) {
  const res = await request("POST", "/applications", body);
  expect(res.status).toBe(201);
  return (await res.json()) as Application;
}

async function get(id: number) {
  return (await (await request("GET", `/applications/${id}`)).json()) as Application;
}

async function list() {
  return (await (await request("GET", "/applications")).json()) as Application[];
}

/** Takes the lock as `headers`, then saves the grid. */
async function save(id: number, body = input(), headers = evaluator.headers) {
  expect((await request("POST", `/applications/${id}/lock`, undefined, headers)).status).toBe(200);
  return request("PUT", `/applications/${id}`, body, headers);
}

describe("applications", () => {
  test("are read by everyone and changed by admins and evaluators only", async () => {
    const { id } = await create();
    const secretariat = signedInAs(db, "secretariat").headers;

    expect((await request("GET", "/applications", undefined, secretariat)).status).toBe(200);
    expect((await request("GET", `/applications/${id}`, undefined, secretariat)).status).toBe(200);
    expect((await request("POST", "/applications", input(), secretariat)).status).toBe(403);
    expect((await request("POST", `/applications/${id}/lock`, undefined, secretariat)).status).toBe(
      403,
    );
    expect((await request("PUT", `/applications/${id}`, input(), secretariat)).status).toBe(403);
    expect((await request("DELETE", `/applications/${id}`, undefined, secretariat)).status).toBe(
      403,
    );
    const admin = signedInAs(db, "admin").headers;
    expect((await request("POST", "/applications", input(), admin)).status).toBe(201);
  });

  test("get the next number of the course, never reused", async () => {
    const first = await create();
    const second = await create();
    await request("POST", `/applications/${second.id}/lock`);
    expect((await request("DELETE", `/applications/${second.id}`)).status).toBe(204);
    const third = await create();
    courseId = newCourse();
    const other = await create(input([]));

    expect([first.number, second.number, third.number, other.number]).toEqual([1, 2, 3, 1]);
  });

  test("are validated", async () => {
    const invalid = [
      { ...input(), lastName: " " },
      { ...input(), comment: "x".repeat(5001) },
      input([pick(motivation, 0), pick(motivation, 1)]),
      // A mark of another criterion.
      input([{ criterionId: motivation.id, markId: pick(file, 0).markId }]),
    ];
    for (const body of invalid) {
      expect((await request("POST", "/applications", body)).status).toBe(400);
    }
    expect(await list()).toEqual([]);
  });

  test("score the sum of the current marks, or nothing while a criterion has no mark", async () => {
    const complete = await create();
    const incomplete = await create(input([pick(motivation, 2)]));

    expect(complete).toMatchObject({ score: 7, missing: [] });
    expect(incomplete).toMatchObject({ score: null, missing: [file.id] });
    expect((await list()).map(({ score, missing }) => ({ score, missing }))).toEqual([
      { score: 7, missing: [] },
      { score: null, missing: [file.id] },
    ]);

    // A changed value changes the score; a deleted mark or a new criterion leaves the grid incomplete.
    const marks = motivation.marks.map((mark) => ({ ...mark }));
    (marks[1] as Mark).value = 4;
    const secretariat = signedInAs(db, "secretariat").headers;
    await request("PUT", `/criteria/${motivation.id}`, { title: "Motivation", marks }, secretariat);
    expect((await get(complete.id)).score).toBe(9);
    await request(
      "PUT",
      `/criteria/${file.id}`,
      { title: "Dossier", marks: [file.marks[0], { label: "Nouveau", value: 3 }] },
      secretariat,
    );
    expect(await get(complete.id)).toMatchObject({ score: null, missing: [file.id] });
  });

  test("keep the marks of a trashed criterion, without counting them", async () => {
    const { id } = await create();
    await request(
      "DELETE",
      `/criteria/${file.id}`,
      undefined,
      signedInAs(db, "secretariat").headers,
    );

    expect(await get(id)).toMatchObject({ score: 2, missing: [], marks: [pick(motivation, 1)] });
    // Saving the grid leaves the trashed criterion's mark for its restore.
    expect((await save(id, input([pick(motivation, 0)]))).status).toBe(200);
    const kept = db.select().from(applicationMarks).where(eq(applicationMarks.applicationId, id));
    expect(new Set(kept.all().map((row) => row.markId))).toEqual(
      new Set([pick(file, 1).markId, pick(motivation, 0).markId]),
    );
  });

  test("record who created and last changed them", async () => {
    const { id } = await create();
    const admin = signedInAs(db, "admin", { firstName: "Ada", lastName: "Min" });
    await save(id, input(), admin.headers);

    expect(await get(id)).toMatchObject({ createdBy: "Éva Luatrice", updatedBy: "Ada Min" });
  });

  test("of an archived course are read-only", async () => {
    const { id } = await create();
    db.update(courses).set({ archivedAt: new Date() }).where(eq(courses.id, courseId)).run();

    expect((await list()).length).toBe(1);
    expect((await request("POST", "/applications", input())).status).toBe(409);
    expect((await request("POST", `/applications/${id}/lock`)).status).toBe(409);
    expect((await request("PUT", `/applications/${id}`, input())).status).toBe(409);
    expect((await request("DELETE", `/applications/${id}`)).status).toBe(409);
  });

  test("belong to the course in the URL, which must exist", async () => {
    const { id } = await create();
    courseId = newCourse();

    expect((await request("GET", `/applications/${id}`)).status).toBe(404);
    expect((await request("POST", `/applications/${id}/lock`)).status).toBe(404);
    db.update(courses).set({ deletedAt: new Date() }).where(eq(courses.id, courseId)).run();
    expect((await request("GET", "/applications")).status).toBe(404);
  });

  test("go to the trash and out of the list", async () => {
    const { id } = await create();

    await request("POST", `/applications/${id}/lock`);
    expect((await request("DELETE", `/applications/${id}`)).status).toBe(204);
    expect(await list()).toEqual([]);
    expect((await request("GET", `/applications/${id}`)).status).toBe(404);
    const row = db.select().from(applications).where(eq(applications.id, id)).get();
    expect(row?.deletedBy).toBe(evaluator.user.id);
  });

  test("are counted on the course list", async () => {
    await create();
    const { id } = await create();
    await request("POST", `/applications/${id}/lock`);
    await request("DELETE", `/applications/${id}`);

    const res = await app.request("/api/courses", { headers: evaluator.headers });
    const { items } = (await res.json()) as { items: { applicationCount: number }[] };
    expect(items[0]?.applicationCount).toBe(1);
  });
});

describe("grid lock", () => {
  test("is needed to save or delete a grid", async () => {
    const { id } = await create();

    expect((await request("PUT", `/applications/${id}`, input())).status).toBe(409);
    expect((await request("DELETE", `/applications/${id}`)).status).toBe(409);
  });

  test("is held by one user at a time, whose name the others see", async () => {
    const { id } = await create();
    const other = signedInAs(db, "admin").headers;
    expect((await request("POST", `/applications/${id}/lock`)).status).toBe(200);

    const refused = await request("POST", `/applications/${id}/lock`, undefined, other);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({
      error: { message: "Impossible de modifier cette grille car Éva Luatrice la modifie déjà." },
    });
    expect((await request("PUT", `/applications/${id}`, input(), other)).status).toBe(409);
    expect((await request("DELETE", `/applications/${id}`, undefined, other)).status).toBe(409);
    expect((await get(id)).lock).toEqual({ userId: evaluator.user.id, name: "Éva Luatrice" });
  });

  test("is released by saving or cancelling", async () => {
    const { id } = await create();
    const other = signedInAs(db, "admin").headers;

    const saved = await save(id, { ...input(), comment: "Revu." });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ comment: "Revu.", lock: null });
    expect((await request("PUT", `/applications/${id}`, input())).status).toBe(409);

    await request("POST", `/applications/${id}/lock`, undefined, other);
    // Releasing a lock held by someone else does nothing.
    expect((await request("DELETE", `/applications/${id}/lock`)).status).toBe(204);
    expect((await get(id)).lock).not.toBeNull();
    await request("DELETE", `/applications/${id}/lock`, undefined, other);
    expect((await get(id)).lock).toBeNull();
  });

  test("expires when not renewed for 2 minutes", async () => {
    const { id } = await create();
    const other = signedInAs(db, "admin").headers;
    await request("POST", `/applications/${id}/lock`);
    const lockedAt = (ms: number) =>
      db
        .update(applications)
        .set({ lockedAt: new Date(Date.now() - ms) })
        .where(eq(applications.id, id))
        .run();

    lockedAt(60_000);
    expect((await request("POST", `/applications/${id}/lock`, undefined, other)).status).toBe(409);
    // A renewal restarts the delay.
    expect((await request("POST", `/applications/${id}/lock`)).status).toBe(200);
    lockedAt(3 * 60_000);
    expect((await get(id)).lock).toBeNull();
    expect((await request("POST", `/applications/${id}/lock`, undefined, other)).status).toBe(200);
    expect((await request("PUT", `/applications/${id}`, input())).status).toBe(409);
  });

  test("let expire still allows saving while nobody else took it", async () => {
    const { id } = await create();
    await request("POST", `/applications/${id}/lock`);
    db.update(applications)
      .set({ lockedAt: new Date(Date.now() - 10 * 60_000) })
      .where(eq(applications.id, id))
      .run();

    expect((await request("PUT", `/applications/${id}`, input())).status).toBe(200);
  });
});

test("a criterion of another course cannot be marked", async () => {
  courseId = newCourse();
  const own = await addCriterion("Projet", [1, 2]);
  const body = input([pick(own, 0), pick(motivation, 0)]);

  expect((await request("POST", "/applications", body)).status).toBe(400);
});

describe("ranking", () => {
  test("ranks complete grids by score, ties sharing a rank, and accepts within the capacity", async () => {
    db.update(courses).set({ capacity: 2 }).where(eq(courses.id, courseId)).run();
    await create(input([pick(motivation, 2), pick(file, 1)])); // 14
    await create(input([pick(motivation, 1), pick(file, 1)])); // 7
    await create(input([pick(motivation, 1), pick(file, 1)])); // 7
    await create(input([pick(motivation, 0), pick(file, 0)])); // -3
    await create(input([pick(motivation, 0)])); // incomplete

    const ranking = (await list()).map(({ number, rank, outcome }) => ({ number, rank, outcome }));
    // The tie at the limit is accepted: 3 accepted for 2 places.
    expect(ranking).toEqual([
      { number: 1, rank: 1, outcome: "accepted" },
      { number: 2, rank: 2, outcome: "accepted" },
      { number: 3, rank: 2, outcome: "accepted" },
      { number: 4, rank: 4, outcome: "waiting" },
      { number: 5, rank: null, outcome: null },
    ]);
  });
});

describe("export", () => {
  async function exported(language?: string) {
    const res = await request("GET", "/applications/export", undefined, {
      ...signedInAs(db, "secretariat").headers,
      ...(language && { "Accept-Language": language }),
    });
    return { res, bytes: new Uint8Array(await res.arrayBuffer()) };
  }

  test("is a CSV for French Excel: BOM, `;`, ranked grids then incomplete ones", async () => {
    const named = (
      lastName: string,
      firstName: string,
      marks: ReturnType<typeof pick>[],
      comment = "",
    ) => ({
      ...input(marks),
      lastName,
      firstName,
      comment,
    });
    await create(named("Durand", "Paul", [pick(motivation, 1)]));
    await create(
      named("Petit", "Zoé", [pick(motivation, 1), pick(file, 1)], 'Dit "très motivée"; à revoir'),
    );
    await create(named("=HYPERLINK(1)", "Max", [pick(motivation, 2), pick(file, 0)]));
    await create(named("Bernard", "Léa", [pick(motivation, 1), pick(file, 1)]));

    const { res, bytes } = await exported();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    const date = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    expect(res.headers.get("Content-Disposition")).toBe(
      `attachment; filename="BTS SIO-classement-${day}.csv"; filename*=UTF-8''BTS%20SIO-classement-${day}.csv`,
    );
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes).split("\r\n")).toEqual([
      "Rang;Résultat;N°;Nom;Prénom;Motivation;Dossier;Score;Commentaire",
      "1;Acceptée;3;'=HYPERLINK(1);Max;N9 (9);N0 (0);9;",
      "2;Acceptée;4;Bernard;Léa;N2 (2);N5 (5);7;",
      '2;Acceptée;2;Petit;Zoé;N2 (2);N5 (5);7;"Dit ""très motivée""; à revoir"',
      ";;1;Durand;Paul;N2 (2);;;",
      "",
    ]);
  });

  test("has its header, outcomes and file name in the request's language", async () => {
    await create(input([pick(motivation, 1), pick(file, 1)]));

    const { res, bytes } = await exported("en-GB,en;q=0.9");
    expect(res.headers.get("Content-Disposition")).toContain("filename*=UTF-8''BTS%20SIO-ranking-");
    expect(new TextDecoder().decode(bytes).split("\r\n").slice(0, 2)).toEqual([
      "Rank;Outcome;No.;Last name;First name;Motivation;Dossier;Score;Comment",
      "1;Accepted;1;Martin;Léa;N2 (2);N5 (5);7;Bon dossier.",
    ]);
  });

  test("is available on an archived course, not on a deleted one", async () => {
    db.update(courses).set({ archivedAt: new Date() }).where(eq(courses.id, courseId)).run();
    expect((await exported()).res.status).toBe(200);
    db.update(courses).set({ deletedAt: new Date() }).where(eq(courses.id, courseId)).run();
    expect((await exported()).res.status).toBe(404);
  });
});
