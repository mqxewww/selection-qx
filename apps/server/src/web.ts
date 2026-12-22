import { join } from "node:path";
import { Hono } from "hono";
import { serveStatic } from "hono/serve-static";
import { securityHeaders } from "~server/security-headers";

async function getContent(path: string) {
  const file = Bun.file(path);
  return (await file.exists()) ? file : null;
}

/**
 * Serves the web build (`vite build` output): assets with a long cache, and `index.html` for any other path
 * so the router of the single-page app handles it.
 */
export function createWeb(distDir: string) {
  const files = { root: distDir, join, getContent };
  return (
    new Hono()
      .use(securityHeaders)
      // Vite puts a content hash in every asset file name.
      .get(
        "/assets/*",
        serveStatic({
          ...files,
          onFound: (_path, c) => c.header("Cache-Control", "public, max-age=31536000, immutable"),
        }),
        (c) => c.notFound(),
      )
      .get("*", serveStatic(files), serveStatic({ ...files, path: "index.html" }))
  );
}
