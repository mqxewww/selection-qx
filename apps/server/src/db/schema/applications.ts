import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { courses } from "~server/db/schema/courses";
import { criteria, marks } from "~server/db/schema/criteria";
import { users } from "~server/db/schema/users";

export const applications = sqliteTable(
  "applications",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    number: integer().notNull(),
    lastName: text("last_name").notNull(),
    firstName: text("first_name").notNull(),
    comment: text().notNull().default(""),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    createdBy: integer("created_by")
      .notNull()
      .references(() => users.id),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
    updatedBy: integer("updated_by")
      .notNull()
      .references(() => users.id),
    // Grid lock: its holder and last renewal. Free again once not renewed for `LOCK_TTL_MS`.
    lockedBy: integer("locked_by").references(() => users.id),
    lockedAt: integer("locked_at", { mode: "timestamp" }),
    deletedAt: integer("deleted_at", { mode: "timestamp" }),
    deletedBy: integer("deleted_by").references(() => users.id),
  },
  // Not partial: numbers are never reused, trashed applications included, so a restore cannot collide.
  (table) => [uniqueIndex("applications_course_id_number_idx").on(table.courseId, table.number)],
);

/** The mark selected for each criterion of a grid; deleting a mark clears it from the grids. */
export const applicationMarks = sqliteTable(
  "application_marks",
  {
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    criterionId: integer("criterion_id")
      .notNull()
      .references(() => criteria.id, { onDelete: "cascade" }),
    markId: integer("mark_id")
      .notNull()
      .references(() => marks.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.applicationId, table.criterionId] }),
    index("application_marks_mark_id_idx").on(table.markId),
  ],
);
