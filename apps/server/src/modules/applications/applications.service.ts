import { and, asc, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";
import { alias, type SQLiteColumn } from "drizzle-orm/sqlite-core";
import { HTTPException } from "hono/http-exception";
import type { Db } from "~server/db";
import { applicationMarks, applications, users } from "~server/db/schema";
import type { ApplicationInput } from "~server/modules/applications/applications.schema";
import { activeIn, listCriteria } from "~server/modules/criteria/criteria.service";

/** A grid lock not renewed for this long is free again. */
export const LOCK_TTL_MS = 2 * 60 * 1000;

type Criteria = ReturnType<typeof listCriteria>;
/** Selected mark id by criterion id. */
type Selection = Map<number, number>;

export const existingApplication = (courseId: number, id: number) =>
  and(eq(applications.id, id), eq(applications.courseId, courseId), isNull(applications.deletedAt));

/**
 * Score and missing criteria of a grid, from the current marks of the course's active criteria:
 * a grid without a mark for one of them is incomplete and has no score.
 */
export function grade(criteria: Criteria, selection: Selection) {
  let score = 0;
  const missing: number[] = [];
  for (const criterion of criteria) {
    const mark = criterion.marks.find((mark) => mark.id === selection.get(criterion.id));
    if (mark) score += mark.value;
    else missing.push(criterion.id);
  }
  return { score: missing.length ? null : score, missing };
}

/** Selected marks of the applications matching `where`, by application id. */
function selections(db: Db, where: SQL | undefined) {
  const rows = db
    .select({
      applicationId: applicationMarks.applicationId,
      criterionId: applicationMarks.criterionId,
      markId: applicationMarks.markId,
    })
    .from(applicationMarks)
    .innerJoin(applications, eq(applications.id, applicationMarks.applicationId))
    .where(where)
    .all();
  const byApplication = new Map<number, Selection>();
  for (const { applicationId, criterionId, markId } of rows) {
    const selection = byApplication.get(applicationId) ?? new Map();
    byApplication.set(applicationId, selection.set(criterionId, markId));
  }
  return byApplication;
}

/** The course's applications by number, each with its score and missing criteria. */
export function listApplications(db: Db, courseId: number) {
  const criteria = listCriteria(db, activeIn(courseId));
  const selected = selections(db, eq(applications.courseId, courseId));
  return db
    .select({
      id: applications.id,
      number: applications.number,
      lastName: applications.lastName,
      firstName: applications.firstName,
    })
    .from(applications)
    .where(and(eq(applications.courseId, courseId), isNull(applications.deletedAt)))
    .orderBy(asc(applications.number))
    .all()
    .map((application) => ({
      ...application,
      ...grade(criteria, selected.get(application.id) ?? new Map()),
    }));
}

const fullName = (table: { firstName: SQLiteColumn; lastName: SQLiteColumn }) =>
  sql<string>`${table.firstName} || ' ' || ${table.lastName}`;

/** One grid with its selected marks, score, authors and current lock (null when free). */
export function findApplication(db: Db, courseId: number, id: number) {
  const creator = alias(users, "creator");
  const editor = alias(users, "editor");
  const holder = alias(users, "holder");
  const row = db
    .select({
      id: applications.id,
      number: applications.number,
      lastName: applications.lastName,
      firstName: applications.firstName,
      comment: applications.comment,
      createdAt: applications.createdAt,
      createdBy: fullName(creator),
      updatedAt: applications.updatedAt,
      updatedBy: fullName(editor),
      lockedBy: applications.lockedBy,
      lockedAt: applications.lockedAt,
      holder: fullName(holder),
    })
    .from(applications)
    .innerJoin(creator, eq(creator.id, applications.createdBy))
    .innerJoin(editor, eq(editor.id, applications.updatedBy))
    .leftJoin(holder, eq(holder.id, applications.lockedBy))
    .where(existingApplication(courseId, id))
    .get();
  if (!row) throw new HTTPException(404, { message: "Candidature introuvable." });

  const { lockedBy, lockedAt, holder: holderName, ...application } = row;
  const criteria = listCriteria(db, activeIn(courseId));
  const selection = selections(db, eq(applications.id, id)).get(id) ?? new Map<number, number>();
  const locked = lockedBy && lockedAt && lockedAt.getTime() > Date.now() - LOCK_TTL_MS;
  return {
    ...application,
    // Selections of trashed criteria are kept for their restore, but not shown.
    marks: criteria.flatMap(({ id: criterionId }) => {
      const markId = selection.get(criterionId);
      return markId ? [{ criterionId, markId }] : [];
    }),
    ...grade(criteria, selection),
    lock: locked ? { userId: lockedBy, name: holderName } : null,
  };
}

/** The course's active criteria, once every selected mark is checked to belong to one of them. */
export function checkMarks(db: Db, courseId: number, marks: ApplicationInput["marks"]) {
  const criteria = listCriteria(db, activeIn(courseId));
  for (const { criterionId, markId } of marks) {
    const criterion = criteria.find((criterion) => criterion.id === criterionId);
    if (!criterion?.marks.some((mark) => mark.id === markId)) {
      throw new HTTPException(400, {
        message: "Une note ne correspond à aucun critère de cette formation : rechargez la page.",
      });
    }
  }
  return criteria;
}

/** Replaces the grid's marks for the active criteria; those of trashed criteria stay. */
export function saveMarks(
  db: Pick<Db, "delete" | "insert">,
  applicationId: number,
  criteria: Criteria,
  marks: ApplicationInput["marks"],
) {
  db.delete(applicationMarks)
    .where(
      and(
        eq(applicationMarks.applicationId, applicationId),
        inArray(
          applicationMarks.criterionId,
          criteria.map((criterion) => criterion.id),
        ),
      ),
    )
    .run();
  if (marks.length) {
    db.insert(applicationMarks)
      .values(marks.map((mark) => ({ ...mark, applicationId })))
      .run();
  }
}

/** Why a write that needs the grid's lock was refused: 404 if the grid is gone, 409 otherwise. */
export function lockRefusal(db: Db, courseId: number, id: number) {
  const { lock } = findApplication(db, courseId, id);
  return new HTTPException(409, {
    message: lock
      ? `Cette grille est en cours de modification par ${lock.name}.`
      : "Vous ne modifiez plus cette grille : rouvrez-la pour la modifier.",
  });
}
