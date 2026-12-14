import { createApp } from "~server/app";
import { config } from "~server/config";
import { createDb, migrateDb } from "~server/db";
import { logger } from "~server/logger";

const db = createDb(config.DATABASE_PATH);
// On every start, so the database is never behind the code (after a pull, in Docker).
migrateDb(db);
const app = createApp(db);
const server = Bun.serve({ port: config.PORT, fetch: app.fetch });

logger.info(`Server listening on ${server.url}`);
