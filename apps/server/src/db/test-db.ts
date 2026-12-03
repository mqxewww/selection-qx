import { createDb, migrateDb } from "~server/db";

/** Fresh in-memory database with every migration applied. */
export function createTestDb() {
  const db = createDb(":memory:");
  migrateDb(db);
  return db;
}
