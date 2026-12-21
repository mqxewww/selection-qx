import { rm } from "node:fs/promises";
import { join } from "node:path";
import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { Db } from "~server/db";
import { courses } from "~server/db/schema";

export const courseColumns = {
  id: courses.id,
  title: courses.title,
  description: courses.description,
  capacity: courses.capacity,
  periodStart: courses.periodStart,
  periodEnd: courses.periodEnd,
  image: courses.image,
  archivedAt: courses.archivedAt,
};

/** The date in the server's time zone, as `YYYY-MM-DD` like the course period. */
export function localDate(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const existing = (id: number) => and(eq(courses.id, id), isNull(courses.deletedAt));

/**
 * Archives the courses whose end date has passed, except those unarchived by hand after their end
 * date.
 */
export function archiveEndedCourses(db: Db, now = new Date()) {
  const ended = db
    .select({ id: courses.id, periodEnd: courses.periodEnd, unarchivedAt: courses.unarchivedAt })
    .from(courses)
    .where(
      and(
        isNull(courses.deletedAt),
        isNull(courses.archivedAt),
        lt(courses.periodEnd, localDate(now)),
      ),
    )
    .all()
    .filter((course) => !course.unarchivedAt || localDate(course.unarchivedAt) <= course.periodEnd);
  if (ended.length) {
    db.update(courses)
      .set({ archivedAt: now })
      .where(
        inArray(
          courses.id,
          ended.map((course) => course.id),
        ),
      )
      .run();
  }
}

/** The course, unless it is missing or in the trash. */
export function findCourse(db: Db, id: number) {
  const course = db.select(courseColumns).from(courses).where(existing(id)).get();
  if (!course) throw new HTTPException(404, { message: "Formation introuvable." });
  return course;
}

/** The course, refused when archived: an archived course and everything in it are read-only. */
export function findWritableCourse(db: Db, id: number) {
  const course = findCourse(db, id);
  if (course.archivedAt) {
    throw new HTTPException(409, {
      message: "Impossible de modifier cette formation car elle est archivée.",
    });
  }
  return course;
}

// The type the browser declares is not trusted: the format is read from the first bytes.
async function imageExtension(file: File) {
  const head = Buffer.from(await file.slice(0, 12).arrayBuffer()).toString("latin1");
  if (head.startsWith("\xff\xd8\xff")) return "jpg";
  if (head.startsWith("\x89PNG\r\n\x1a\n")) return "png";
  if (head.startsWith("RIFF") && head.slice(8) === "WEBP") return "webp";
  return null;
}

export async function removeImage(uploadsDir: string, name: string | null | undefined) {
  if (name) await rm(join(uploadsDir, name), { force: true });
}

/**
 * Saves the uploaded image under a new random name, then runs the database write with that name;
 * removes the file again if the write fails.
 */
export async function writeWithImage<T>(
  uploadsDir: string,
  file: File | undefined,
  write: (image: string | undefined) => T,
) {
  let image: string | undefined;
  if (file) {
    const extension = await imageExtension(file);
    if (!extension) {
      throw new HTTPException(400, { message: "L'image doit être au format JPEG, PNG ou WebP." });
    }
    image = `${crypto.randomUUID()}.${extension}`;
    await Bun.write(join(uploadsDir, image), file);
  }
  try {
    return write(image);
  } catch (err) {
    await removeImage(uploadsDir, image);
    throw err;
  }
}
