import { dirname, join } from "node:path";
import { z } from "zod";

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_PATH: z.string().min(1).default("./data/selectionqx.sqlite"),
});

const parsed = configSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const config = parsed.data;

/** Uploaded files, next to the database. */
export const uploadsDir = join(dirname(config.DATABASE_PATH), "uploads");
