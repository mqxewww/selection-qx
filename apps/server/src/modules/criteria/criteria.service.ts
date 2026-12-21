import { and, asc, eq, isNull, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { Db } from "~server/db";
import { criteria, marks } from "~server/db/schema";
import { msg } from "~server/i18n";

export const activeIn = (courseId: number) =>
  and(eq(criteria.courseId, courseId), isNull(criteria.deletedAt));

/** Criteria matching `where`, in order, each with its marks in order. */
export function listCriteria(db: Db, where: SQL | undefined) {
  const items = db
    .select({ id: criteria.id, title: criteria.title })
    .from(criteria)
    .where(where)
    .orderBy(asc(criteria.position), asc(criteria.id))
    .all();
  const markRows = db
    .select({
      id: marks.id,
      criterionId: marks.criterionId,
      label: marks.label,
      value: marks.value,
    })
    .from(marks)
    .innerJoin(criteria, eq(marks.criterionId, criteria.id))
    .where(where)
    .orderBy(asc(marks.position))
    .all();
  return items.map((criterion) => ({
    ...criterion,
    marks: markRows
      .filter((mark) => mark.criterionId === criterion.id)
      .map(({ criterionId: _, ...mark }) => mark),
  }));
}

export function findCriterion(db: Db, courseId: number, criterionId: number) {
  const [criterion] = listCriteria(db, and(activeIn(courseId), eq(criteria.id, criterionId)));
  if (!criterion) throw new HTTPException(404, { message: msg.criterionNotFound });
  return criterion;
}
