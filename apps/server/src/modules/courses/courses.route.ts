import { join } from "node:path";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "~server/app";
import { applications, courses } from "~server/db/schema";
import { msg } from "~server/i18n";
import { requireRole } from "~server/modules/auth/session";
import { courseInput, courseListQuery } from "~server/modules/courses/courses.schema";
import {
  courseColumns,
  existing,
  findCourse,
  findWritableCourse,
  removeImage,
  writeWithImage,
} from "~server/modules/courses/courses.service";
import { idParam, validate } from "~server/validate";

const PAGE_SIZE = 12;

const notFound = () => new HTTPException(404, { message: msg.courseNotFound });
const canManage = requireRole("admin", "secretariat");

export const coursesRoute = new Hono<AppEnv>()
  .get("/", validate("query", courseListQuery), async (c) => {
    const { page, archived } = c.req.valid("query");
    const current = and(
      isNull(courses.deletedAt),
      archived ? isNotNull(courses.archivedAt) : isNull(courses.archivedAt),
    );
    const items = c.var.db
      .select({
        ...courseColumns,
        applicationCount: c.var.db.$count(
          applications,
          and(eq(applications.courseId, courses.id), isNull(applications.deletedAt)),
        ),
      })
      .from(courses)
      .where(current)
      .orderBy(desc(courses.periodStart), desc(courses.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE)
      .all();
    const total = await c.var.db.$count(courses, current);
    return c.json({ items, pageCount: Math.ceil(total / PAGE_SIZE) });
  })
  .get("/:id", validate("param", idParam), (c) =>
    c.json(findCourse(c.var.db, c.req.valid("param").id)),
  )
  .get("/:id/image", validate("param", idParam), async (c) => {
    const { image } = findCourse(c.var.db, c.req.valid("param").id);
    const file = image ? Bun.file(join(c.var.uploadsDir, image)) : null;
    if (!file || !(await file.exists())) {
      throw new HTTPException(404, { message: msg.imageNotFound });
    }
    // The web app puts the file name in the URL: a replaced image gets a new URL.
    return new Response(file, {
      headers: { "Cache-Control": "private, max-age=31536000, immutable" },
    });
  })
  .post("/", canManage, validate("form", courseInput), async (c) => {
    const { image: file, ...fields } = c.req.valid("form");
    const course = await writeWithImage(c.var.uploadsDir, file, (image) =>
      c.var.db
        .insert(courses)
        .values({ ...fields, image })
        .returning(courseColumns)
        .get(),
    );
    return c.json(course, 201);
  })
  .put("/:id", canManage, validate("param", idParam), validate("form", courseInput), async (c) => {
    const { id } = c.req.valid("param");
    const { image: file, ...fields } = c.req.valid("form");
    const { db, uploadsDir } = c.var;

    const previous = findWritableCourse(db, id);
    const course = await writeWithImage(uploadsDir, file, (image) => {
      const updated = db
        .update(courses)
        // No new file keeps the current image.
        .set(image ? { ...fields, image } : fields)
        .where(and(existing(id), isNull(courses.archivedAt)))
        .returning(courseColumns)
        .get();
      if (!updated) throw notFound();
      return updated;
    });
    if (file) await removeImage(uploadsDir, previous.image);
    return c.json(course);
  })
  .post("/:id/archive", canManage, validate("param", idParam), (c) => {
    const course = c.var.db
      .update(courses)
      .set({ archivedAt: new Date() })
      .where(and(existing(c.req.valid("param").id), isNull(courses.archivedAt)))
      .returning(courseColumns)
      .get();
    return c.json(course ?? findCourse(c.var.db, c.req.valid("param").id));
  })
  .delete("/:id/archive", canManage, validate("param", idParam), (c) => {
    const course = c.var.db
      .update(courses)
      .set({ archivedAt: null, unarchivedAt: new Date() })
      .where(and(existing(c.req.valid("param").id), isNotNull(courses.archivedAt)))
      .returning(courseColumns)
      .get();
    return c.json(course ?? findCourse(c.var.db, c.req.valid("param").id));
  })
  // Moves the course to the trash: its image stays until the trash is purged.
  .delete("/:id", canManage, validate("param", idParam), (c) => {
    const deleted = c.var.db
      .update(courses)
      .set({ deletedAt: new Date(), deletedBy: c.var.user.id })
      .where(existing(c.req.valid("param").id))
      .returning({ id: courses.id })
      .get();
    if (!deleted) throw notFound();
    return c.body(null, 204);
  });
