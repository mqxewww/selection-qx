import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { runDailyTasks } from "~server/daily-tasks";
import type { Db } from "~server/db";
import { courses, criteria, sessions } from "~server/db/schema";
import { createTestDb } from "~server/db/test-db";
import { signedInAs } from "~server/modules/auth/test-session";

// Local time, like the server's dates.
const now = new Date(2027, 0, 15, 10, 0);
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

let db: Db;
let uploadsDir: string;

beforeEach(() => {
  db = createTestDb();
  uploadsDir = mkdtempSync(join(tmpdir(), "selectionqx-uploads-"));
});
afterEach(() => rmSync(uploadsDir, { recursive: true, force: true }));

function course(values: Partial<typeof courses.$inferInsert>) {
  return db
    .insert(courses)
    .values({
      title: "BTS SIO",
      description: "Description.",
      capacity: 24,
      periodStart: "2026-01-01",
      periodEnd: "2027-01-14",
      ...values,
    })
    .returning()
    .get().id;
}

const archived = (id: number) =>
  db.select().from(courses).where(eq(courses.id, id)).get()?.archivedAt != null;

test("archives the courses ended before today, unless unarchived by hand after their end", async () => {
  const ended = course({});
  const endsToday = course({ periodEnd: "2027-01-15" });
  const unarchivedAfterEnd = course({ unarchivedAt: daysAgo(0) });
  const unarchivedBeforeEnd = course({ periodEnd: "2026-12-01", unarchivedAt: daysAgo(60) });
  const trashed = course({ deletedAt: daysAgo(1) });

  await runDailyTasks(db, uploadsDir, now);

  expect(
    [ended, endsToday, unarchivedAfterEnd, unarchivedBeforeEnd, trashed].map(archived),
  ).toEqual([true, false, false, true, false]);
});

test("deletes for good what has been in the trash for 30 days, and expired sessions", async () => {
  const { user } = signedInAs(db, "admin");
  writeFileSync(join(uploadsDir, "old.png"), "");
  writeFileSync(join(uploadsDir, "recent.png"), "");
  course({ image: "old.png", deletedAt: daysAgo(31), deletedBy: user.id });
  const recent = course({ image: "recent.png", deletedAt: daysAgo(29), deletedBy: user.id });
  const kept = course({ periodEnd: "2099-01-01" });
  db.insert(criteria)
    .values([
      { courseId: kept, title: "Ancien", position: 0, deletedAt: daysAgo(31), deletedBy: user.id },
      { courseId: kept, title: "Actif", position: 1 },
    ])
    .run();
  db.update(sessions)
    .set({ lastSeenAt: daysAgo(1) })
    .run();

  await runDailyTasks(db, uploadsDir, now);

  expect(db.select({ id: courses.id }).from(courses).all()).toEqual([{ id: recent }, { id: kept }]);
  expect(db.select({ title: criteria.title }).from(criteria).all()).toEqual([{ title: "Actif" }]);
  expect([
    existsSync(join(uploadsDir, "old.png")),
    existsSync(join(uploadsDir, "recent.png")),
  ]).toEqual([false, true]);
  expect(db.select().from(sessions).all()).toEqual([]);
});
