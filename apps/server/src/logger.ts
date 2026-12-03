import pino from "pino";
import { config } from "~server/config";

export const logger = pino({
  level: config.NODE_ENV === "test" ? "silent" : "info",
  ...(config.NODE_ENV === "development" && {
    transport: {
      target: "pino-pretty",
      options: { translateTime: "SYS:yyyy-mm-dd HH:MM:ss", ignore: "pid,hostname" },
    },
  }),
});
