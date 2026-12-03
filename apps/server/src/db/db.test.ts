import { expect, test } from "bun:test";
import { createTestDb } from "~server/db/test-db";

test("foreign keys are enforced", () => {
  const row = createTestDb().$client.query("PRAGMA foreign_keys").get();

  expect(row).toEqual({ foreign_keys: 1 });
});
