import { join } from "node:path";
import { createApp } from "~server/app";
import { config, uploadsDir } from "~server/config";
import { runDailyTasks } from "~server/daily-tasks";
import { createDb, migrateDb } from "~server/db";
import { logger } from "~server/logger";
import { createWeb } from "~server/web";

const db = createDb(config.DATABASE_PATH);
// On every start, so the database is never behind the code (after a pull, in Docker).
migrateDb(db);
const app = createApp(db, uploadsDir);
// In development Vite serves the web app; this serves its build, if there is one.
const web = createWeb(join(import.meta.dir, "../../web/dist"));
const server = Bun.serve({
  port: config.PORT,
  fetch: (req, server) =>
    (new URL(req.url).pathname.startsWith("/api/") ? app : web).fetch(req, server),
});

logger.info(`Server listening on ${server.url}`);

// Hourly, so a course is archived soon after midnight whenever the server started.
const dailyTasks = () => runDailyTasks(db, uploadsDir).catch((err) => logger.error(err));
dailyTasks();
setInterval(dailyTasks, 60 * 60 * 1000);
