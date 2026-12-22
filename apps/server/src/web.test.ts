import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWeb } from "~server/web";

const distDir = mkdtempSync(join(tmpdir(), "web-"));
await Bun.write(join(distDir, "index.html"), "<!doctype html>app");
await Bun.write(join(distDir, "favicon.ico"), "icon");
await Bun.write(join(distDir, "assets", "index-abc123.js"), "console.log(1)");
const web = createWeb(distDir);

afterAll(() => rmSync(distDir, { recursive: true }));

describe("web", () => {
  test("serves the app on / and on any route of the app", async () => {
    for (const path of ["/", "/courses/12/applications"]) {
      const res = await web.request(path);

      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toStartWith("text/html");
      expect(await res.text()).toBe("<!doctype html>app");
    }
  });

  test("sends a CSP that allows no inline script and no framing", async () => {
    const res = await web.request("/");

    expect(res.headers.get("Content-Security-Policy")).toContain("script-src 'self';");
    expect(res.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  });

  test("serves a file of the build as is", async () => {
    const res = await web.request("/favicon.ico");

    expect(await res.text()).toBe("icon");
    expect(res.headers.get("Cache-Control")).toBeNull();
  });

  test("caches assets for a year", async () => {
    const res = await web.request("/assets/index-abc123.js");

    expect(await res.text()).toBe("console.log(1)");
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  });

  test("answers 404 for a missing asset instead of the app", async () => {
    const res = await web.request("/assets/index-old.js");

    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBeNull();
  });

  test("never serves a file outside the build", async () => {
    const res = await web.request("/..%2F..%2Fetc/passwd");

    expect(await res.text()).toBe("<!doctype html>app");
  });
});
