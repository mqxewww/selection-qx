<div align="center">
  <img
    src="https://raw.githubusercontent.com/mqxewww/selection-qx/refs/heads/main/apps/web/public/favicon.svg"
    alt="SelectionQX Logo"
    width="256"
  />
  <br />
  <h1>SelectionQX</h1>
</div>

<h4 align="center">
  Web application intended for school staff, designed to make it easier to manage student
  applications.
</h4>

<div align="center">

[![Main Stack](https://skillicons.dev/icons?i=bun,sqlite,vuejs,tailwindcss,webstorm)](https://skillicons.dev)

</div>

## Architecture

A [Bun](https://bun.com) workspaces monorepo:

| Package | Path          | Stack                                                                   |
| ------- | ------------- | ----------------------------------------------------------------------- |
| Server  | `apps/server` | Hono, Drizzle ORM on `bun:sqlite`, Zod, pino                            |
| Web     | `apps/web`    | Vue 3, vue-router, Tailwind CSS 4, Hono RPC client (types from the API) |

The API lives under `/api`. The browser only talks to one origin: in development Vite forwards `/api` to the
server; in Docker the server also serves the web build. So there is no CORS and no API URL to configure in the
web app.

Tooling: Biome (lint and format), `tsc` / `vue-tsc` (types), `bun test`.

## Setup

Requires [Bun](https://bun.com/docs/installation) (version pinned in `package.json`, `packageManager`).

```bash
git clone https://github.com/mqxewww/selection-qx.git
cd selection-qx
bun install
bun run --cwd apps/server create-admin <first-name> <last-name>
bun run dev
```

The app is then served at <http://localhost:5173>, the API at <http://localhost:3000/api>. `create-admin`
prints the login and a one-time code: sign in with them and choose a password. Every other account is then
created from the "Comptes" page. The command also works later, to recover from a lost admin password.

## Environment variables

The server reads them from the environment, or from `apps/server/.env` in development (see
`apps/server/.env.template`). All have defaults; the server refuses to start if one is invalid.

| Variable        | Default                     | Description                                                |
| --------------- | --------------------------- | ---------------------------------------------------------- |
| `NODE_ENV`      | `development`               | `development`, `production` or `test`                      |
| `PORT`          | `3000`                      | Port the API listens on                                    |
| `DATABASE_PATH` | `./data/selectionqx.sqlite` | SQLite file, relative to `apps/server`; created if missing |

Uploaded images (course backgrounds) are stored in an `uploads` folder next to the database file.

The web app needs none. The development proxy expects the API on port 3000.

## Database migrations

Tables are defined with Drizzle in `apps/server/src/db/schema/`. After changing them:

```bash
bun run --cwd apps/server db:generate   # writes a new SQL migration in apps/server/drizzle/
bun run --cwd apps/server db:migrate    # applies pending migrations to DATABASE_PATH
```

Commit the generated files and never edit a migration once merged. The server applies pending migrations
every time it starts (`bun run dev` included, and in Docker), so `db:migrate` is rarely needed by hand.

## Scripts

Run from the repository root:

| Script              | Does                                                |
| ------------------- | --------------------------------------------------- |
| `bun run dev`       | Starts the API (watch mode) and the Vite dev server |
| `bun run check`     | Biome, then type-checks both packages               |
| `bun run check:fix` | Applies Biome's safe fixes and formatting           |
| `bun run test`      | Runs the server tests (in-memory SQLite)            |
| `bun run build`     | Builds the web app into `apps/web/dist`             |

## Docker

One image, built from the `Dockerfile` at the repository root: the server, with its production dependencies,
also serves the web build. It is based on [Docker Hardened Images](https://docs.docker.com/dhi/) (`dhi.io/bun`):
building it needs `docker login dhi.io` with a Docker Hub account. It runs as a non-root user and has no shell.
The database and the uploaded images live in the `/app/data` volume: back up that volume to back up the app.

```bash
docker compose up -d --build
```

`compose.yaml` serves the app at <http://localhost:8080>, in a read-only container (only the volume is
writable) with a health check on `/api/health`. Create the first admin with
`docker compose exec app bun src/create-admin.ts <first-name> <last-name>` (`bun run` needs a shell).

Each release also publishes the image to GHCR, `ghcr.io/mqxewww/selection-qx`, tagged `x.y.z`, `x.y` and
`latest` (`linux/amd64`).

The server also runs its daily tasks, at start and then every hour: it archives the courses whose end date
has passed, deletes for good what has been in the trash for 30 days (rows and images) and removes expired
sessions. "Today" is the server's date: UTC in the image unless `TZ` is set.

Put a TLS-terminating reverse proxy in front of it in production: the session cookie is `Secure` there.
Failed sign-ins are limited per IP, read from the connection: behind a reverse proxy, every client has the
proxy's address and shares that limit.

---

<div align="center">

Portfolio [mqxewww.dev](https://mqxewww.dev/) •
LinkedIn [@maxence-noizet-2a4a2526b](https://linkedin.com/in/maxence-noizet-2a4a2526b) •
GitHub [@mqxewww](https://github.com/mqxewww)

</div>
