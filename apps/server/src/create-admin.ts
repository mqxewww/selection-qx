import { config } from "~server/config";
import { createDb, migrateDb } from "~server/db";
import { userInput } from "~server/modules/users/users.schema";
import { createUser } from "~server/modules/users/users.service";

const [firstName, lastName] = process.argv.slice(2);
const input = userInput.safeParse({ firstName, lastName, role: "admin" });

if (!input.success) {
  console.error(
    'Usage: bun run create-admin <first name> <last name>   (quote names with spaces: "Jean Marc")',
  );
  process.exit(1);
}

const db = createDb(config.DATABASE_PATH);
// Run at installation, possibly before the server ever started: the tables may not exist yet.
migrateDb(db);
const { user, code } = await createUser(db, input.data);
console.log(`Admin account created.\nLogin: ${user.login}\nOne-time code: ${code}`);
