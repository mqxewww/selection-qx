import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import * as schema from "~server/db/schema";

export type Db = ReturnType<typeof createDb>;

export function createDb(path: string) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });

  const sqlite = new Database(path, { strict: true });
  // SQLite leaves foreign keys off by default, and the setting is per connection.
  sqlite.run("PRAGMA foreign_keys = ON");

  return drizzle({ client: sqlite, schema });
}

export function migrateDb(db: Db) {
  migrate(db, { migrationsFolder: join(import.meta.dir, "../../drizzle") });
}
