import { createApp } from "~server/app";
import { config } from "~server/config";
import { createDb } from "~server/db";
import { logger } from "~server/logger";

const app = createApp(createDb(config.DATABASE_PATH));
const server = Bun.serve({ port: config.PORT, fetch: app.fetch });

logger.info(`Server listening on ${server.url}`);
