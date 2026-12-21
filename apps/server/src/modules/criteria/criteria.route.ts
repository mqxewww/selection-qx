import { and, eq, max, notInArray } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "~server/app";
import { criteria, marks } from "~server/db/schema";
import { requireRole } from "~server/modules/auth/session";
import { findCourse, findWritableCourse } from "~server/modules/courses/courses.service";
import {
  CRITERION_CHANGED,
  courseParam,
  criteriaOrderInput,
  criterionInput,
  criterionParam,
} from "~server/modules/criteria/criteria.schema";
import { activeIn, findCriterion, listCriteria } from "~server/modules/criteria/criteria.service";
import { validate } from "~server/validate";

const canManage = requireRole("admin", "secretariat");

export const criteriaRoute = new Hono<AppEnv>()
  .get("/", validate("param", courseParam), (c) => {
    const { courseId } = c.req.valid("param");
    findCourse(c.var.db, courseId);
    return c.json(listCriteria(c.var.db, activeIn(courseId)));
  })
  .post("/", canManage, validate("param", courseParam), validate("json", criterionInput), (c) => {
    const { courseId } = c.req.valid("param");
    const { title, marks: input } = c.req.valid("json");
    const { db } = c.var;
    findWritableCourse(db, courseId);

    const id = db.transaction((tx) => {
      // Trashed criteria keep their position, so a restored one comes back where it was.
      const last = tx
        .select({ position: max(criteria.position) })
        .from(criteria)
        .where(eq(criteria.courseId, courseId))
        .get();
      const { id } = tx
        .insert(criteria)
        .values({ courseId, title, position: (last?.position ?? -1) + 1 })
        .returning({ id: criteria.id })
        .get();
      tx.insert(marks)
        .values(
          input.map(({ label, value }, position) => ({ criterionId: id, label, value, position })),
        )
        .run();
      return id;
    });
    return c.json(findCriterion(db, courseId, id), 201);
  })
  // Registered before `/:criterionId`, which would otherwise take "order" as an id.
  .put(
    "/order",
    canManage,
    validate("param", courseParam),
    validate("json", criteriaOrderInput),
    (c) => {
      const { courseId } = c.req.valid("param");
      const { ids } = c.req.valid("json");
      const { db } = c.var;
      findWritableCourse(db, courseId);

      const current = new Set(
        db
          .select({ id: criteria.id })
          .from(criteria)
          .where(activeIn(courseId))
          .all()
          .map((row) => row.id),
      );
      if (
        ids.length !== current.size ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => !current.has(id))
      ) {
        throw new HTTPException(409, {
          message: "Les critères ont changé entre-temps, veuillez recharger la page.",
        });
      }
      db.transaction((tx) => {
        ids.forEach((id, position) => {
          tx.update(criteria).set({ position }).where(eq(criteria.id, id)).run();
        });
      });
      return c.body(null, 204);
    },
  )
  .put(
    "/:criterionId",
    canManage,
    validate("param", criterionParam),
    validate("json", criterionInput),
    (c) => {
      const { courseId, criterionId } = c.req.valid("param");
      const { title, marks: input } = c.req.valid("json");
      const { db } = c.var;
      findWritableCourse(db, courseId);
      const { marks: current } = findCriterion(db, courseId, criterionId);

      const kept = input.flatMap((mark) => (mark.id ? [mark.id] : []));
      if (kept.some((id) => !current.some((mark) => mark.id === id))) {
        throw new HTTPException(400, { message: CRITERION_CHANGED });
      }
      db.transaction((tx) => {
        tx.update(criteria).set({ title }).where(eq(criteria.id, criterionId)).run();
        // Permanent: grids that selected a deleted mark lose that selection.
        tx.delete(marks)
          .where(and(eq(marks.criterionId, criterionId), notInArray(marks.id, kept)))
          .run();
        input.forEach(({ id, label, value }, position) => {
          if (id) tx.update(marks).set({ label, value, position }).where(eq(marks.id, id)).run();
          else tx.insert(marks).values({ criterionId, label, value, position }).run();
        });
      });
      return c.json(findCriterion(db, courseId, criterionId));
    },
  )
  // Moves the criterion to the trash with its marks, which stay attached to it.
  .delete("/:criterionId", canManage, validate("param", criterionParam), (c) => {
    const { courseId, criterionId } = c.req.valid("param");
    const { db } = c.var;
    findWritableCourse(db, courseId);
    const deleted = db
      .update(criteria)
      .set({ deletedAt: new Date(), deletedBy: c.var.user.id })
      .where(and(activeIn(courseId), eq(criteria.id, criterionId)))
      .returning({ id: criteria.id })
      .get();
    if (!deleted) throw new HTTPException(404, { message: "Critère introuvable." });
    return c.body(null, 204);
  });
