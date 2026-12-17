import { like, sql } from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import type { Db } from "~server/db";
import { users } from "~server/db/schema";
import type { UserInput } from "~server/modules/users/users.schema";

/** Columns safe to send to the browser. */
export const publicUserColumns = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  login: users.login,
  role: users.role,
  active: users.active,
  mustChangePassword: users.mustChangePassword,
};
export type PublicUser = Pick<typeof users.$inferSelect, keyof typeof publicUserColumns>;

/** "First Last", in SQL, for a users table or one of its aliases. */
export const fullName = (table: { firstName: SQLiteColumn; lastName: SQLiteColumn }) =>
  sql<string>`${table.firstName} || ' ' || ${table.lastName}`;

const letters = (name: string) =>
  name
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z]/g, "");

/** First three letters of the first name + first letter of the last name, then 2, 3… on a duplicate. */
export function generateLogin(db: Db, firstName: string, lastName: string) {
  const base = letters(firstName).slice(0, 3) + letters(lastName).slice(0, 1) || "user";
  const taken = new Set(
    db
      .select({ login: users.login })
      .from(users)
      .where(like(users.login, `${base}%`))
      .all()
      .map((row) => row.login),
  );
  let login = base;
  for (let n = 2; taken.has(login); n++) login = `${base}${n}`;
  return login;
}

// No 0/O, 1/I/L: the code is read on screen and typed by hand.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** One-time code, as `XXXX-XXXX-XXXX` (about 59 bits). */
export function generateCode() {
  const chars = Array.from(
    crypto.getRandomValues(new Uint32Array(12)),
    (n) => CODE_ALPHABET[n % CODE_ALPHABET.length],
  ).join("");
  return chars.match(/.{4}/g)?.join("-") ?? chars;
}

export async function createUser(db: Db, input: UserInput) {
  const code = generateCode();
  const passwordHash = await Bun.password.hash(code);
  // No await between choosing the login and inserting it, so two requests cannot pick the same one.
  const user = db
    .insert(users)
    .values({ ...input, login: generateLogin(db, input.firstName, input.lastName), passwordHash })
    .returning(publicUserColumns)
    .get();
  return { user, code };
}
