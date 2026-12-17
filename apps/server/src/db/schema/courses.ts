import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { users } from "~server/db/schema/users";

export const courses = sqliteTable(
  "courses",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    title: text().notNull(),
    description: text().notNull(),
    capacity: integer().notNull(),
    // Calendar dates as `YYYY-MM-DD`, not timestamps: no time zone, sortable as text.
    periodStart: text("period_start").notNull(),
    periodEnd: text("period_end").notNull(),
    // File name in the uploads folder; null when the course has no background image.
    image: text(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
    archivedAt: integer("archived_at", { mode: "timestamp" }),
    // Last unarchiving by hand: a course unarchived after its end date is not archived again.
    unarchivedAt: integer("unarchived_at", { mode: "timestamp" }),
    deletedAt: integer("deleted_at", { mode: "timestamp" }),
    deletedBy: integer("deleted_by").references(() => users.id),
  },
  (table) => [index("courses_period_start_idx").on(table.periodStart)],
);
