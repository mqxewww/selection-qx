import type { Db } from "~server/db";
import { type Role, users } from "~server/db/schema";
import { createSession, SESSION_COOKIE } from "~server/modules/auth/session";

let counter = 0;

/** Inserts a user with a session, and returns the headers that authenticate as them. */
export function signedInAs(db: Db, role: Role, values: Partial<typeof users.$inferInsert> = {}) {
  const user = db
    .insert(users)
    .values({
      firstName: "Test",
      lastName: role,
      login: `test${++counter}`,
      passwordHash: "unused",
      mustChangePassword: false,
      role,
      ...values,
    })
    .returning()
    .get();
  return { user, headers: { Cookie: `${SESSION_COOKIE}=${createSession(db, user.id)}` } };
}
