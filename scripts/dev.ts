// `bun run --parallel` does not stop its scripts on Ctrl+C under Windows. Here both share this console, so
// Ctrl+C reaches them directly, as when each one runs alone.
const scripts = ["apps/server", "apps/web"].map((cwd) =>
  Bun.spawn(["bun", "run", "dev"], { cwd, stdio: ["inherit", "inherit", "inherit"] }),
);

// Wait for both to stop, so the prompt does not come back in the middle of their output.
process.on("SIGINT", () => {});
await Promise.all(scripts.map((script) => script.exited));
