import { and, eq, isNull, lt, max, or } from "drizzle-orm";
import { Hono } from "hono";
import type { AppEnv } from "~server/app";
import { applications } from "~server/db/schema";
import { msg, translate } from "~server/i18n";
import {
  applicationInput,
  applicationParam,
} from "~server/modules/applications/applications.schema";
import {
  checkMarks,
  existingApplication,
  findApplication,
  LOCK_TTL_MS,
  listApplications,
  lockRefusal,
  rankingCsv,
  saveMarks,
} from "~server/modules/applications/applications.service";
import { requireRole } from "~server/modules/auth/session";
import { findCourse, findWritableCourse, localDate } from "~server/modules/courses/courses.service";
import { courseParam } from "~server/modules/criteria/criteria.schema";
import { validate } from "~server/validate";

const canEdit = requireRole("admin", "evaluator");

// Saving or deleting needs the lock. One the user let expire still counts while nobody else took it:
// no one else can have changed the grid meanwhile.
const heldBy = (courseId: number, id: number, userId: number) =>
  and(existingApplication(courseId, id), eq(applications.lockedBy, userId));

const unlocked = { lockedBy: null, lockedAt: null };

export const applicationsRoute = new Hono<AppEnv>()
  .get("/", validate("param", courseParam), (c) => {
    const course = findCourse(c.var.db, c.req.valid("param").courseId);
    return c.json(listApplications(c.var.db, course));
  })
  // Registered before `/:applicationId`, which would otherwise take "export" as an id.
  .get("/export", validate("param", courseParam), (c) => {
    const course = findCourse(c.var.db, c.req.valid("param").courseId);
    const name = translate(c.var.language, msg.csvFileName, {
      course: course.title.replace(/[\\/:*?"<>|\p{Cc}]/gu, "_"),
      date: localDate(),
    });
    // `filename` is the ASCII fallback of `filename*` for old clients.
    const ascii = name.normalize("NFD").replace(/[^\x20-\x7e]/g, "");
    return c.body(rankingCsv(c.var.db, course, c.var.language), 200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    });
  })
  .get("/:applicationId", validate("param", applicationParam), (c) => {
    const { courseId, applicationId } = c.req.valid("param");
    findCourse(c.var.db, courseId);
    return c.json(findApplication(c.var.db, courseId, applicationId));
  })
  .post("/", canEdit, validate("param", courseParam), validate("json", applicationInput), (c) => {
    const { courseId } = c.req.valid("param");
    const { marks, ...fields } = c.req.valid("json");
    const { db, user } = c.var;
    findWritableCourse(db, courseId);
    const criteria = checkMarks(db, courseId, marks);

    const id = db.transaction((tx) => {
      // Trashed applications count, so a number is never given twice.
      const last = tx
        .select({ number: max(applications.number) })
        .from(applications)
        .where(eq(applications.courseId, courseId))
        .get();
      const now = new Date();
      const { id } = tx
        .insert(applications)
        .values({
          ...fields,
          courseId,
          number: (last?.number ?? 0) + 1,
          createdAt: now,
          createdBy: user.id,
          updatedAt: now,
          updatedBy: user.id,
        })
        .returning({ id: applications.id })
        .get();
      saveMarks(tx, id, criteria, marks);
      return id;
    });
    return c.json(findApplication(db, courseId, id), 201);
  })
  // Saving releases the lock.
  .put(
    "/:applicationId",
    canEdit,
    validate("param", applicationParam),
    validate("json", applicationInput),
    (c) => {
      const { courseId, applicationId } = c.req.valid("param");
      const { marks, ...fields } = c.req.valid("json");
      const { db, user } = c.var;
      findWritableCourse(db, courseId);
      const criteria = checkMarks(db, courseId, marks);

      db.transaction((tx) => {
        const updated = tx
          .update(applications)
          .set({ ...fields, ...unlocked, updatedAt: new Date(), updatedBy: user.id })
          .where(heldBy(courseId, applicationId, user.id))
          .returning({ id: applications.id })
          .get();
        if (!updated) throw lockRefusal(db, courseId, applicationId);
        saveMarks(tx, applicationId, criteria, marks);
      });
      return c.json(findApplication(db, courseId, applicationId));
    },
  )
  // Moves the grid to the trash.
  .delete("/:applicationId", canEdit, validate("param", applicationParam), (c) => {
    const { courseId, applicationId } = c.req.valid("param");
    const { db, user } = c.var;
    findWritableCourse(db, courseId);
    const deleted = db
      .update(applications)
      .set({ ...unlocked, deletedAt: new Date(), deletedBy: user.id })
      .where(heldBy(courseId, applicationId, user.id))
      .returning({ id: applications.id })
      .get();
    if (!deleted) throw lockRefusal(db, courseId, applicationId);
    return c.body(null, 204);
  })
  // Takes the lock, or renews it; answers with the grid as it is now, to edit from.
  .post("/:applicationId/lock", canEdit, validate("param", applicationParam), (c) => {
    const { courseId, applicationId } = c.req.valid("param");
    const { db, user } = c.var;
    findWritableCourse(db, courseId);
    const taken = db
      .update(applications)
      .set({ lockedBy: user.id, lockedAt: new Date() })
      .where(
        and(
          existingApplication(courseId, applicationId),
          or(
            isNull(applications.lockedBy),
            eq(applications.lockedBy, user.id),
            lt(applications.lockedAt, new Date(Date.now() - LOCK_TTL_MS)),
          ),
        ),
      )
      .returning({ id: applications.id })
      .get();
    if (!taken) throw lockRefusal(db, courseId, applicationId);
    return c.json(findApplication(db, courseId, applicationId));
  })
  // Releases the lock if the user holds it; works on an archived course too, to leave a grid.
  .delete("/:applicationId/lock", canEdit, validate("param", applicationParam), (c) => {
    const { courseId, applicationId } = c.req.valid("param");
    const { db, user } = c.var;
    findCourse(db, courseId);
    db.update(applications)
      .set(unlocked)
      .where(heldBy(courseId, applicationId, user.id))
      .run();
    return c.body(null, 204);
  });
