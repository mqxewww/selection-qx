import { config } from "~server/config";
import { createDb, migrateDb } from "~server/db";
import { logger } from "~server/logger";

migrateDb(createDb(config.DATABASE_PATH));
logger.info("Migrations applied");
