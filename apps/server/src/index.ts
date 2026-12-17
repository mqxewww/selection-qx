import { createApp } from "~server/app";
import { config, uploadsDir } from "~server/config";
import { runDailyTasks } from "~server/daily-tasks";
import { createDb, migrateDb } from "~server/db";
import { logger } from "~server/logger";

const db = createDb(config.DATABASE_PATH);
// On every start, so the database is never behind the code (after a pull, in Docker).
migrateDb(db);
const app = createApp(db, uploadsDir);
const server = Bun.serve({ port: config.PORT, fetch: app.fetch });

logger.info(`Server listening on ${server.url}`);

// Hourly, so a course is archived soon after midnight whenever the server started.
const dailyTasks = () => runDailyTasks(db, uploadsDir).catch((err) => logger.error(err));
dailyTasks();
setInterval(dailyTasks, 60 * 60 * 1000);
