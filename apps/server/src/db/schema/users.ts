import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const roles = ["admin", "secretariat", "evaluator"] as const;
export type Role = (typeof roles)[number];

// Accounts are deactivated, never deleted, so the login index needs no `deleted_at` condition.
export const users = sqliteTable("users", {
  id: integer().primaryKey({ autoIncrement: true }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  login: text().notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  // True while the password is a one-time code given by an admin.
  mustChangePassword: integer("must_change_password", { mode: "boolean" }).notNull().default(true),
  role: text({ enum: roles }).notNull(),
  active: integer({ mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`),
});

export const sessions = sqliteTable(
  "sessions",
  {
    // SHA-256 of the cookie token: a copy of the database gives no usable session.
    id: text().primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const signInFailures = sqliteTable(
  "sign_in_failures",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    /** `login:<login>` or `ip:<address>`. */
    key: text().notNull(),
    failedAt: integer("failed_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("sign_in_failures_key_idx").on(table.key, table.failedAt)],
);
