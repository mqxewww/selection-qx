import { lt } from "drizzle-orm";
import type { Db } from "~server/db";
import { sessions } from "~server/db/schema";
import { SESSION_IDLE_MS } from "~server/modules/auth/session";
import { archiveEndedCourses } from "~server/modules/courses/courses.service";
import { purgeTrash, TRASH_DAYS } from "~server/modules/trash/trash.service";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Archives ended courses, empties the trash of items older than `TRASH_DAYS` and deletes expired
 * sessions. Safe to run more than once a day: each task only touches what is due.
 */
export async function runDailyTasks(db: Db, uploadsDir: string, now = new Date()) {
  archiveEndedCourses(db, now);
  db.delete(sessions)
    .where(lt(sessions.lastSeenAt, new Date(now.getTime() - SESSION_IDLE_MS)))
    .run();
  await purgeTrash(db, uploadsDir, new Date(now.getTime() - TRASH_DAYS * DAY_MS));
}
