import { and, eq, isNotNull, lt } from "drizzle-orm";
import { alias, type SQLiteColumn } from "drizzle-orm/sqlite-core";
import { HTTPException } from "hono/http-exception";
import type { Db } from "~server/db";
import { applications, courses, criteria, users } from "~server/db/schema";
import { removeImage } from "~server/modules/courses/courses.service";
import type { TrashKind } from "~server/modules/trash/trash.schema";
import { fullName } from "~server/modules/users/users.service";

/** Days an item stays in the trash before it is deleted for good. */
export const TRASH_DAYS = 30;

const tables = { course: courses, criterion: criteria, application: applications };

const inTrash = (table: { id: SQLiteColumn; deletedAt: SQLiteColumn }, id: number) =>
  and(eq(table.id, id), isNotNull(table.deletedAt));

const notFound = () =>
  new HTTPException(404, { message: "Cet élément n'est plus dans la corbeille." });

const parentColumns = {
  courseId: courses.id,
  courseTitle: courses.title,
  courseDeletedAt: courses.deletedAt,
  courseArchivedAt: courses.archivedAt,
};
type ParentRow = { courseId: number; courseTitle: string } & Record<
  "courseDeletedAt" | "courseArchivedAt",
  Date | null
>;
const parent = (row: ParentRow) => ({
  id: row.courseId,
  title: row.courseTitle,
  deleted: row.courseDeletedAt !== null,
  archived: row.courseArchivedAt !== null,
});

/**
 * The trashed items of `kinds`, most recently deleted first. Criteria and applications that went to
 * the trash with their course are not listed: they come back with it.
 */
export function listTrash(db: Db, kinds: readonly TrashKind[]) {
  const deleter = alias(users, "deleter");
  const deletion = (table: { deletedAt: SQLiteColumn }) => ({
    deletedAt: table.deletedAt,
    deletedBy: fullName(deleter),
  });

  const trashedCourses = kinds.includes("course")
    ? db
        .select({ id: courses.id, name: courses.title, ...deletion(courses) })
        .from(courses)
        .innerJoin(deleter, eq(deleter.id, courses.deletedBy))
        .where(isNotNull(courses.deletedAt))
        .all()
        .map((row) => ({ kind: "course" as const, ...row, course: null }))
    : [];
  const trashedCriteria = kinds.includes("criterion")
    ? db
        .select({ id: criteria.id, name: criteria.title, ...deletion(criteria), ...parentColumns })
        .from(criteria)
        .innerJoin(courses, eq(courses.id, criteria.courseId))
        .innerJoin(deleter, eq(deleter.id, criteria.deletedBy))
        .where(isNotNull(criteria.deletedAt))
        .all()
        .map(({ id, name, deletedAt, deletedBy, ...row }) => ({
          kind: "criterion" as const,
          id,
          name,
          deletedAt,
          deletedBy,
          course: parent(row),
        }))
    : [];
  const trashedApplications = kinds.includes("application")
    ? db
        .select({
          id: applications.id,
          number: applications.number,
          lastName: applications.lastName,
          firstName: applications.firstName,
          ...deletion(applications),
          ...parentColumns,
        })
        .from(applications)
        .innerJoin(courses, eq(courses.id, applications.courseId))
        .innerJoin(deleter, eq(deleter.id, applications.deletedBy))
        .where(isNotNull(applications.deletedAt))
        .all()
        .map(({ id, number, lastName, firstName, deletedAt, deletedBy, ...row }) => ({
          kind: "application" as const,
          id,
          name: `N° ${number} : ${lastName} ${firstName}`,
          deletedAt,
          deletedBy,
          course: parent(row),
        }))
    : [];

  return (
    [...trashedCourses, ...trashedCriteria, ...trashedApplications]
      // Never null: only trashed rows are selected.
      .map((item) => ({ ...item, deletedAt: item.deletedAt as Date }))
      .sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime() || b.id - a.id)
  );
}

/** Takes the item out of the trash; a criterion or an application needs its course restored and writable. */
export function restore(db: Db, kind: TrashKind, id: number) {
  if (kind !== "course") {
    const table = tables[kind];
    const course = db
      .select({
        title: courses.title,
        deletedAt: courses.deletedAt,
        archivedAt: courses.archivedAt,
      })
      .from(table)
      .innerJoin(courses, eq(courses.id, table.courseId))
      .where(inTrash(table, id))
      .get();
    if (!course) throw notFound();
    if (course.deletedAt) {
      throw new HTTPException(409, {
        message: `Impossible de restaurer cet élément car la formation « ${course.title} » est dans la corbeille, veuillez d'abord la restaurer.`,
      });
    }
    if (course.archivedAt) {
      throw new HTTPException(409, {
        message: `Impossible de restaurer cet élément car la formation « ${course.title} » est archivée, veuillez d'abord la désarchiver.`,
      });
    }
  }
  const table = tables[kind];
  const restored = db
    .update(table)
    .set({ deletedAt: null, deletedBy: null })
    .where(inTrash(table, id))
    .returning({ id: table.id })
    .get();
  if (!restored) throw notFound();
}

/** Deletes one trashed item for good: a course with everything in it and its image. */
export async function deleteForever(db: Db, uploadsDir: string, kind: TrashKind, id: number) {
  if (kind === "course") {
    const deleted = db
      .delete(courses)
      .where(inTrash(courses, id))
      .returning({ image: courses.image })
      .get();
    if (!deleted) throw notFound();
    await removeImage(uploadsDir, deleted.image);
    return;
  }
  const table = tables[kind];
  const deleted = db.delete(table).where(inTrash(table, id)).returning({ id: table.id }).get();
  if (!deleted) throw notFound();
}

/** Deletes for good the items moved to the trash before `before`, or every item without it. */
export async function purgeTrash(db: Db, uploadsDir: string, before?: Date) {
  const trashed = (column: SQLiteColumn) => (before ? lt(column, before) : isNotNull(column));
  // Foreign keys cascade: a course takes its criteria, marks and applications along.
  const removed = db
    .delete(courses)
    .where(trashed(courses.deletedAt))
    .returning({ image: courses.image })
    .all();
  db.delete(criteria).where(trashed(criteria.deletedAt)).run();
  db.delete(applications).where(trashed(applications.deletedAt)).run();
  await Promise.all(removed.map(({ image }) => removeImage(uploadsDir, image)));
}
