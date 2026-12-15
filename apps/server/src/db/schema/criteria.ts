import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { courses } from "~server/db/schema/courses";
import { users } from "~server/db/schema/users";

export const criteria = sqliteTable(
  "criteria",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text().notNull(),
    position: integer().notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
    deletedAt: integer("deleted_at", { mode: "timestamp" }),
    deletedBy: integer("deleted_by").references(() => users.id),
  },
  (table) => [index("criteria_course_id_idx").on(table.courseId)],
);

// Marks are deleted for good, never soft-deleted. Values are unique per criterion, checked by the
// API only: a unique index would refuse swapping two values within one update.
export const marks = sqliteTable(
  "marks",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    criterionId: integer("criterion_id")
      .notNull()
      .references(() => criteria.id, { onDelete: "cascade" }),
    label: text().notNull(),
    value: integer().notNull(),
    position: integer().notNull(),
  },
  (table) => [index("marks_criterion_id_idx").on(table.criterionId)],
);
